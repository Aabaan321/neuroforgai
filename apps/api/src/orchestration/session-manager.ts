import { randomUUID } from 'crypto';
import { prisma } from '../config/database';
import type { CallSession, CallState, TranscriptEntry, ToolCallEntry } from '@voicex/shared';

/**
 * Session Manager — manages call sessions in memory (with DB persistence)
 * In production, this would use Redis. For dev, we use an in-memory Map.
 */
const sessions = new Map<string, CallSession>();

export class SessionManager {

    /**
     * Create a new session for a call
     */
    static create(callId: string, agentId: string, orgId: string): CallSession {
        const session: CallSession = {
            sessionId: randomUUID(),
            callId,
            agentId,
            orgId,
            state: 'initializing',
            transcript: [],
            memory: {},
            toolsCalled: [],
            metadata: {},
            startedAt: new Date().toISOString(),
            lastActive: new Date().toISOString(),
        };

        sessions.set(session.sessionId, session);
        return session;
    }

    /**
     * Get session by ID
     */
    static get(sessionId: string): CallSession | undefined {
        return sessions.get(sessionId);
    }

    /**
     * Get session by call ID
     */
    static getByCallId(callId: string): CallSession | undefined {
        for (const session of sessions.values()) {
            if (session.callId === callId) return session;
        }
        return undefined;
    }

    /**
     * Update session state
     */
    static updateState(sessionId: string, state: CallState): CallSession | undefined {
        const session = sessions.get(sessionId);
        if (!session) return undefined;

        session.state = state;
        session.lastActive = new Date().toISOString();
        sessions.set(sessionId, session);
        return session;
    }

    /**
     * Add transcript entry
     */
    static addTranscript(sessionId: string, entry: TranscriptEntry): void {
        const session = sessions.get(sessionId);
        if (!session) return;

        session.transcript.push(entry);
        session.lastActive = new Date().toISOString();
        sessions.set(sessionId, session);
    }

    /**
     * Add tool call entry
     */
    static addToolCall(sessionId: string, entry: ToolCallEntry): void {
        const session = sessions.get(sessionId);
        if (!session) return;

        session.toolsCalled.push(entry);
        session.lastActive = new Date().toISOString();
        sessions.set(sessionId, session);
    }

    /**
     * Update memory
     */
    static updateMemory(sessionId: string, key: string, value: unknown): void {
        const session = sessions.get(sessionId);
        if (!session) return;

        session.memory[key] = value;
        sessions.set(sessionId, session);
    }

    /**
     * Persist session to database when call ends
     */
    static async persist(sessionId: string): Promise<void> {
        const session = sessions.get(sessionId);
        if (!session) return;

        // Save transcript segments
        for (const entry of session.transcript) {
            await prisma.transcriptSegment.create({
                data: {
                    callId: session.callId,
                    role: entry.role,
                    content: entry.content,
                    confidence: entry.confidence,
                    isFinal: entry.isFinal,
                },
            });
        }

        // Save tool calls
        for (const tool of session.toolsCalled) {
            await prisma.toolCall.create({
                data: {
                    callId: session.callId,
                    toolName: tool.toolName,
                    input: JSON.stringify(tool.input),
                    output: JSON.stringify(tool.output),
                    latencyMs: tool.latencyMs,
                    status: tool.status,
                    calledAt: new Date(tool.calledAt),
                },
            });
        }

        // Update call record
        const callStart = new Date(session.startedAt);
        const callEnd = new Date();
        const durationSeconds = Math.round((callEnd.getTime() - callStart.getTime()) / 1000);

        await prisma.call.update({
            where: { id: session.callId },
            data: {
                status: 'completed',
                endedAt: callEnd,
                durationSeconds,
                endReason: 'completed',
            },
        });

        // Clean up
        sessions.delete(sessionId);
    }

    /**
     * Get all active sessions
     */
    static getActiveSessions(): CallSession[] {
        return Array.from(sessions.values()).filter(s => s.state !== 'ended');
    }

    /**
     * Get active session count
     */
    static getActiveCount(): number {
        return this.getActiveSessions().length;
    }

    /**
     * Destroy session (without persisting)
     */
    static destroy(sessionId: string): void {
        sessions.delete(sessionId);
    }
}
