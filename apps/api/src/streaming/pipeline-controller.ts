import { EventEmitter } from 'events';
import { STTModule } from './stt-module';
import { LLMModule } from './llm-module';
import { TTSModule } from './tts-module';
import { CallEngine } from '../orchestration/call-engine';

/**
 * Pipeline Controller — manages the full audio processing chain
 * Telephony → STT → LLM → TTS → Telephony
 */
export class PipelineController extends EventEmitter {
    private stt: STTModule;
    private llm: LLMModule;
    private tts: TTSModule;
    private callEngine: CallEngine;
    private isActive: boolean = false;
    private latencyMetrics: { step: string; ms: number }[] = [];

    constructor(callEngine: CallEngine, sttConfig?: any, llmConfig?: any, ttsConfig?: any) {
        super();
        this.callEngine = callEngine;

        // Initialize modules with config
        this.stt = new STTModule(
            sttConfig?.provider || 'deepgram',
            sttConfig?.model || 'nova-2',
            sttConfig?.language || 'en-US'
        );

        this.llm = new LLMModule(
            llmConfig?.provider || 'openai',
            llmConfig?.model || 'gpt-4o',
            llmConfig?.temperature || 0.7,
            llmConfig?.maxTokens || 1000
        );

        this.tts = new TTSModule(
            ttsConfig?.provider || 'openai',
            ttsConfig?.voiceId || 'alloy'
        );

        this.wireUp();
    }

    /**
     * Start the pipeline
     */
    async start(): Promise<void> {
        this.isActive = true;

        // Connect STT
        await this.stt.connect();

        // Initialize call engine
        await this.callEngine.initialize();

        console.log(`[Pipeline] Started for session ${this.callEngine.getSession()?.sessionId}`);
    }

    /**
     * Called when the telephony stream is fully established
     */
    onStreamReady(): void {
        this.callEngine.onStreamReady();
    }

    /**
     * Feed raw audio into the pipeline
     */
    feedAudio(audioData: Buffer): void {
        if (!this.isActive) return;

        const t0 = Date.now();
        this.stt.sendAudio(audioData);
        this.callEngine.onAudioReceived(audioData);
        this.trackLatency('audio_ingestion', Date.now() - t0);
    }

    /**
     * Stop the pipeline
     */
    async stop(reason: string = 'completed'): Promise<void> {
        this.isActive = false;
        this.stt.disconnect();
        this.tts.stop();
        await this.callEngine.end(reason);
        this.emit('stopped', { reason });
    }

    /**
     * Get audio output stream for telephony
     */
    onAudioOutput(callback: (audioChunk: Buffer) => void): void {
        this.tts.on('audioChunk', (data: { audio: Buffer }) => {
            callback(data.audio);
        });
    }

    /**
     * Get latency metrics
     */
    getMetrics() {
        return {
            latency: this.latencyMetrics,
            session: this.callEngine.getSession(),
        };
    }

    // ---------- Internal Wiring ----------

    private wireUp(): void {
        // STT result → Call Engine → LLM
        this.stt.on('result', (result) => {
            const t0 = Date.now();
            this.callEngine.onTranscriptReceived(result.text, result.isFinal, result.confidence);
            this.trackLatency('stt_to_engine', Date.now() - t0);
        });

        // Call Engine requests LLM processing
        this.callEngine.on('processWithLLM', async (data) => {
            const t0 = Date.now();
            const messages = data.transcript
                .filter((t: any) => t.isFinal)
                .map((t: any) => ({ role: t.role, content: t.content }));

            await this.llm.generateStream(
                data.systemPrompt,
                messages,
                data.memoryContext,
                data.userText,
                (token) => {
                    if (!this.isActive) return;
                    this.callEngine.onLLMToken(token);
                    this.tts.feedToken(token);
                }
            );

            this.trackLatency('llm_generation', Date.now() - t0);
            this.tts.finalize();
            this.callEngine.onLLMComplete(''); // Full response tracked in LLM module
        });

        // TTS complete → Call Engine
        this.tts.on('complete', () => {
            this.callEngine.onTTSComplete();
        });

        // Interrupt → Stop TTS
        this.callEngine.on('stopTTS', () => {
            this.tts.stop();
        });

        // Forward audio chunks to output
        this.tts.on('audioChunk', (data) => {
            this.emit('audioOutput', data.audio);
        });

        // Call ended
        this.callEngine.on('callEnded', (data) => {
            this.isActive = false;
            this.emit('callEnded', data);
        });
    }

    private trackLatency(step: string, ms: number): void {
        this.latencyMetrics.push({ step, ms });
        // Keep only last 100 metrics
        if (this.latencyMetrics.length > 100) {
            this.latencyMetrics = this.latencyMetrics.slice(-100);
        }
    }
}
