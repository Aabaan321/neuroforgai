import { CallState, STATE_TRANSITIONS } from '@voicex/shared';
import { SessionManager } from './session-manager';
import { EventEmitter } from 'events';

/**
 * Call State Machine — enforces atomic state transitions and emits events
 * 
 * State flow:
 *   INITIALIZING → GREETING → LISTENING → PROCESSING → SPEAKING → LISTENING (loop)
 *                                                                 ↓
 *                                                            TRANSFERRING / ENDING → ENDED
 */
export class CallStateMachine extends EventEmitter {
    private sessionId: string;

    constructor(sessionId: string) {
        super();
        this.sessionId = sessionId;
    }

    /**
     * Get current state
     */
    get currentState(): CallState | undefined {
        return SessionManager.get(this.sessionId)?.state;
    }

    /**
     * Attempt a state transition — returns true if successful
     */
    transition(targetState: CallState): boolean {
        const session = SessionManager.get(this.sessionId);
        if (!session) {
            console.error(`[StateMachine] Session ${this.sessionId} not found`);
            return false;
        }

        const currentState = session.state;
        const allowedTransitions = STATE_TRANSITIONS[currentState];

        if (!allowedTransitions || !allowedTransitions.includes(targetState)) {
            console.warn(
                `[StateMachine] Invalid transition: ${currentState} → ${targetState}. ` +
                `Allowed: ${allowedTransitions?.join(', ') || 'none'}`
            );
            return false;
        }

        // Atomic update
        SessionManager.updateState(this.sessionId, targetState);

        // Emit transition event
        this.emit('transition', {
            sessionId: this.sessionId,
            from: currentState,
            to: targetState,
            timestamp: new Date().toISOString(),
        });

        // Emit specific state events
        this.emit(`state:${targetState}`, {
            sessionId: this.sessionId,
            previousState: currentState,
        });

        console.log(`[StateMachine] ${this.sessionId}: ${currentState} → ${targetState}`);
        return true;
    }

    /**
     * Check if a transition is valid
     */
    canTransition(targetState: CallState): boolean {
        const session = SessionManager.get(this.sessionId);
        if (!session) return false;

        const allowed = STATE_TRANSITIONS[session.state];
        return allowed?.includes(targetState) ?? false;
    }

    /**
     * Force end the call (emergency)
     */
    forceEnd(): void {
        const session = SessionManager.get(this.sessionId);
        if (!session) return;

        if (session.state !== 'ended') {
            SessionManager.updateState(this.sessionId, 'ended');
            this.emit('transition', {
                sessionId: this.sessionId,
                from: session.state,
                to: 'ended',
                timestamp: new Date().toISOString(),
                forced: true,
            });
        }
    }
}
