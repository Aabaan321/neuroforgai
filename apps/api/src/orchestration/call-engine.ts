import { EventEmitter } from 'events';
import { SessionManager } from './session-manager';
import { CallStateMachine } from './state-machine';
import { InterruptHandler } from './interrupt-handler';
import { ToolCaller } from './tool-caller';
import { MemoryManager } from './memory-manager';
import { prisma } from '../config/database';

interface AgentConfig {
    systemPrompt: string;
    behaviorConfig: {
        interruptEnabled: boolean;
        interruptSensitivity: number;
        silenceTimeoutMs: number;
        maxDurationSeconds: number;
        fallbackMessage: string;
    };
    memoryConfig: {
        type: 'none' | 'session' | 'persistent';
    };
    toolsConfig: Array<{
        name: string;
        type: string;
        config: Record<string, unknown>;
    }>;
}

/**
 * Call Engine — the main orchestrator for each live call
 * Coordinates: session, state machine, streaming pipeline, interrupt handler
 */
export class CallEngine extends EventEmitter {
    private sessionId: string;
    private stateMachine: CallStateMachine;
    private interruptHandler: InterruptHandler;
    private toolCaller: ToolCaller;
    private memoryManager: MemoryManager;
    private agentConfig: AgentConfig | null = null;
    private maxDurationTimer: NodeJS.Timeout | null = null;
    private silenceTimer: NodeJS.Timeout | null = null;

    constructor(callId: string, agentId: string, orgId: string) {
        super();

        // Create session
        const session = SessionManager.create(callId, agentId, orgId);
        this.sessionId = session.sessionId;

        // Initialize components
        this.stateMachine = new CallStateMachine(session.sessionId);
        this.interruptHandler = new InterruptHandler();
        this.toolCaller = new ToolCaller();
        this.memoryManager = new MemoryManager();

        // Wire up events
        this.setupEventHandlers();
    }

    /**
     * Initialize the call — load agent config and start greeting
     */
    async initialize(): Promise<void> {
        const session = SessionManager.get(this.sessionId);
        if (!session) return;

        // Load agent config from DB
        const agent = await prisma.agent.findUnique({ where: { id: session.agentId } });
        if (!agent) {
            console.error(`[CallEngine] Agent ${session.agentId} not found`);
            this.end('error');
            return;
        }

        this.agentConfig = {
            systemPrompt: agent.systemPrompt,
            behaviorConfig: JSON.parse(agent.behaviorConfig),
            memoryConfig: JSON.parse(agent.memoryConfig),
            toolsConfig: JSON.parse(agent.toolsConfig),
        };

        // Configure interrupt handler
        this.interruptHandler.setEnabled(this.agentConfig.behaviorConfig.interruptEnabled);
        this.interruptHandler.setSensitivity(this.agentConfig.behaviorConfig.interruptSensitivity);

        // Configure memory
        this.memoryManager = new MemoryManager(this.agentConfig.memoryConfig.type);

        // Set max duration timer
        const maxDuration = this.agentConfig.behaviorConfig.maxDurationSeconds * 1000;
        this.maxDurationTimer = setTimeout(() => {
            console.log(`[CallEngine] Max duration reached for ${this.sessionId}`);
            this.end('timeout');
        }, maxDuration);

        // Transition to greeting
        this.stateMachine.transition('greeting');
        this.emit('ready', { sessionId: this.sessionId });
    }

    /**
     * Called when the telephony WebSocket stream is fully ready
     * Used to trigger the AI greeting for outbound calls once the user picks up
     */
    async onStreamReady(): Promise<void> {
        const session = SessionManager.get(this.sessionId);
        if (!session || session.state === 'ended') return;

        console.log(`[CallEngine] Stream ready. Triggering auto-greeting for session ${this.sessionId}`);

        // Trigger the initial greeting from the AI (essential for outbound calls)
        const memoryContext = await this.memoryManager.getContext(this.sessionId, '');
        this.emit('processWithLLM', {
            sessionId: this.sessionId,
            userText: "(System Context: The call has just connected. Please give a brief, friendly greeting to start the conversation.)",
            systemPrompt: this.agentConfig?.systemPrompt || '',
            memoryContext,
            transcript: session.transcript,
        });
    }

    /**
     * Handle incoming audio from caller
     * This would receive raw audio bytes from telephony/WebRTC
     */
    onAudioReceived(audioData: Buffer): void {
        const session = SessionManager.get(this.sessionId);
        if (!session || session.state === 'ended') return;

        // Check for interrupt
        if (session.state === 'speaking') {
            const interrupted = this.interruptHandler.onUserSpeech(0.8);
            if (interrupted) {
                this.emit('interrupt', { sessionId: this.sessionId });
                this.stateMachine.transition('listening');
                this.emit('stopTTS', { sessionId: this.sessionId });
            }
        }

        // Forward audio to STT pipeline
        this.emit('audioForSTT', { sessionId: this.sessionId, audio: audioData });

        // Reset silence timer
        this.resetSilenceTimer();
    }

    /**
     * Handle transcribed text from STT
     */
    async onTranscriptReceived(text: string, isFinal: boolean, confidence: number): Promise<void> {
        const session = SessionManager.get(this.sessionId);
        if (!session) return;

        // Add to transcript
        SessionManager.addTranscript(this.sessionId, {
            role: 'user',
            content: text,
            timestamp: new Date().toISOString(),
            isFinal,
            confidence,
        });

        // Extract entities
        if (isFinal) {
            this.memoryManager.extractEntities(this.sessionId, text);
        }

        // If final, process with LLM
        if (isFinal && text.trim().length > 0) {
            this.stateMachine.transition('processing');

            // Get memory context
            const memoryContext = await this.memoryManager.getContext(this.sessionId, text);

            this.emit('processWithLLM', {
                sessionId: this.sessionId,
                userText: text,
                systemPrompt: this.agentConfig?.systemPrompt || '',
                memoryContext,
                transcript: session.transcript,
            });
        }
    }

    /**
     * Handle LLM response tokens
     */
    onLLMToken(token: string): void {
        if (this.stateMachine.currentState !== 'speaking') {
            this.stateMachine.transition('speaking');
            this.interruptHandler.agentStartedSpeaking();
        }

        // Forward to TTS
        this.emit('tokenForTTS', { sessionId: this.sessionId, token });
    }

    /**
     * Handle complete LLM response
     */
    onLLMComplete(fullResponse: string): void {
        SessionManager.addTranscript(this.sessionId, {
            role: 'assistant',
            content: fullResponse,
            timestamp: new Date().toISOString(),
            isFinal: true,
        });

        this.emit('llmComplete', { sessionId: this.sessionId, response: fullResponse });
    }

    /**
     * Handle TTS completion
     */
    onTTSComplete(): void {
        this.interruptHandler.agentStoppedSpeaking();

        if (this.stateMachine.canTransition('listening')) {
            this.stateMachine.transition('listening');
        }
    }

    /**
     * End the call
     */
    async end(reason: string = 'completed'): Promise<void> {
        // Clean up timers
        if (this.maxDurationTimer) clearTimeout(this.maxDurationTimer);
        if (this.silenceTimer) clearTimeout(this.silenceTimer);

        // Transition to ended
        this.stateMachine.transition('ending');
        this.stateMachine.transition('ended');

        // Persist session to DB
        await SessionManager.persist(this.sessionId);

        this.emit('callEnded', { sessionId: this.sessionId, reason });
        this.removeAllListeners();
    }

    /**
     * Get session info
     */
    getSession() {
        return SessionManager.get(this.sessionId);
    }

    // ---------- Private ----------

    private setupEventHandlers(): void {
        this.interruptHandler.on('interrupt', (data) => {
            console.log(`[CallEngine] Interrupt event:`, data);
        });

        this.stateMachine.on('transition', (data) => {
            this.emit('stateChange', data);
        });
    }

    private resetSilenceTimer(): void {
        if (this.silenceTimer) clearTimeout(this.silenceTimer);

        const timeout = this.agentConfig?.behaviorConfig.silenceTimeoutMs || 5000;
        this.silenceTimer = setTimeout(() => {
            const session = SessionManager.get(this.sessionId);
            if (session && session.state === 'listening') {
                this.emit('silenceTimeout', { sessionId: this.sessionId });
                // Could trigger fallback prompt or end call
            }
        }, timeout);
    }
}
