import { EventEmitter } from 'events';

/**
 * Interrupt Handler — detects barge-in (caller speaks while agent is speaking)
 * and manages the interruption flow
 */
export class InterruptHandler extends EventEmitter {
    private sensitivity: number; // 0-100
    private enabled: boolean;
    private isAgentSpeaking: boolean = false;
    private agentStartTime: number = 0;
    private lastInterruptTime: number = 0;
    private interruptCooldownMs: number = 500; // minimum time between interrupts
    private gracePeriodMs: number = 2000; // time after starting where interrupts are ignored

    constructor(enabled: boolean = true, sensitivity: number = 50) {
        super();
        this.enabled = enabled;
        this.sensitivity = Math.max(0, Math.min(100, sensitivity));
    }

    /**
     * Mark that the agent has started speaking
     */
    agentStartedSpeaking(): void {
        this.isAgentSpeaking = true;
        this.agentStartTime = Date.now();
        this.emit('agent:speaking');
    }

    /**
     * Mark that the agent has finished speaking
     */
    agentStoppedSpeaking(): void {
        this.isAgentSpeaking = false;
        this.emit('agent:silent');
    }

    /**
     * Called when user speech is detected
     * Returns true if this should be treated as an interrupt
     */
    onUserSpeech(confidence: number = 1.0): boolean {
        if (!this.enabled || !this.isAgentSpeaking) {
            return false;
        }

        const now = Date.now();

        // Grace period: ignore interrupts right after the agent starts speaking
        if (now - this.agentStartTime < this.gracePeriodMs) {
            return false;
        }

        if (now - this.lastInterruptTime < this.interruptCooldownMs) {
            return false; // Too soon after last interrupt
        }

        // Threshold: higher sensitivity = easier to interrupt
        // sensitivity 0 = threshold 1.0 (almost impossible to interrupt)
        // sensitivity 100 = threshold 0.0 (any speech interrupts)
        const threshold = 1.0 - (this.sensitivity / 100);

        if (confidence >= threshold) {
            this.lastInterruptTime = now;
            this.isAgentSpeaking = false;

            this.emit('interrupt', {
                timestamp: new Date().toISOString(),
                confidence,
                sensitivity: this.sensitivity,
                threshold,
            });

            console.log(
                `[Interrupt] Barge-in detected. Confidence: ${confidence}, ` +
                `Threshold: ${threshold}, Sensitivity: ${this.sensitivity}`
            );

            return true;
        }

        return false;
    }

    /**
     * Update sensitivity at runtime
     */
    setSensitivity(value: number): void {
        this.sensitivity = Math.max(0, Math.min(100, value));
    }

    /**
     * Enable/disable interrupt handling
     */
    setEnabled(enabled: boolean): void {
        this.enabled = enabled;
    }

    /**
     * Get current state
     */
    getState() {
        return {
            enabled: this.enabled,
            sensitivity: this.sensitivity,
            isAgentSpeaking: this.isAgentSpeaking,
        };
    }
}
