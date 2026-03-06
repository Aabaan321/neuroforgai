import { SessionManager } from './session-manager';

/**
 * Memory Manager — handles short-term and long-term memory for AI agents
 * 
 * Short-term: Full transcript in session (session lifetime)
 * Long-term: Entity storage & key facts in DB (across calls)
 */
export class MemoryManager {
    private memoryType: 'none' | 'session' | 'persistent';

    constructor(memoryType: 'none' | 'session' | 'persistent' = 'session') {
        this.memoryType = memoryType;
    }

    /**
     * Get relevant context for the current LLM call
     * Returns combined short-term + long-term memory as context string
     */
    async getContext(sessionId: string, currentUtterance: string): Promise<string> {
        if (this.memoryType === 'none') return '';

        const parts: string[] = [];

        // Short-term: recent transcript
        const session = SessionManager.get(sessionId);
        if (session && session.transcript.length > 0) {
            const recentTranscript = session.transcript
                .slice(-20) // Last 20 exchanges
                .map((t) => `${t.role}: ${t.content}`)
                .join('\n');
            parts.push(`[Recent Conversation]\n${recentTranscript}`);
        }

        // Short-term: session memory (extracted entities)
        if (session && Object.keys(session.memory).length > 0) {
            const memoryStr = Object.entries(session.memory)
                .map(([k, v]) => `- ${k}: ${JSON.stringify(v)}`)
                .join('\n');
            parts.push(`[Known Information]\n${memoryStr}`);
        }

        // Long-term memory: TODO use vector DB for semantic search
        if (this.memoryType === 'persistent') {
            // Placeholder for RAG retrieval
            parts.push('[Long-term Memory]\nNo previous interactions found.');
        }

        return parts.join('\n\n');
    }

    /**
     * Extract and store entities from conversation
     */
    extractEntities(sessionId: string, text: string): void {
        if (this.memoryType === 'none') return;

        // Simple entity extraction (production would use NLP/LLM)
        const nameMatch = text.match(/(?:my name is|i'm|i am)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i);
        if (nameMatch) {
            SessionManager.updateMemory(sessionId, 'caller_name', nameMatch[1]);
        }

        const emailMatch = text.match(/[\w.-]+@[\w.-]+\.\w+/);
        if (emailMatch) {
            SessionManager.updateMemory(sessionId, 'caller_email', emailMatch[0]);
        }

        const phoneMatch = text.match(/\+?\d{10,}/);
        if (phoneMatch) {
            SessionManager.updateMemory(sessionId, 'caller_phone', phoneMatch[0]);
        }
    }
}
