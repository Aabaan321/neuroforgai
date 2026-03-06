import { SessionManager } from './session-manager';

/**
 * Tool Caller — executes external tools during conversations
 * Supports: webhooks, knowledge base queries, CRM lookups, transfers
 */
export class ToolCaller {
    private defaultTimeoutMs: number;

    constructor(timeoutMs: number = 2000) {
        this.defaultTimeoutMs = timeoutMs;
    }

    /**
     * Execute a tool and return the result
     */
    async execute(
        sessionId: string,
        toolName: string,
        toolType: string,
        toolConfig: Record<string, unknown>,
        input: Record<string, unknown>
    ): Promise<{ success: boolean; output: Record<string, unknown>; latencyMs: number }> {
        const startTime = Date.now();

        try {
            let output: Record<string, unknown>;

            switch (toolType) {
                case 'webhook':
                    output = await this.executeWebhook(toolConfig, input);
                    break;
                case 'knowledge_base':
                    output = await this.executeKnowledgeBase(toolConfig, input);
                    break;
                case 'transfer':
                    output = await this.executeTransfer(toolConfig, input);
                    break;
                case 'crm':
                    output = await this.executeCRM(toolConfig, input);
                    break;
                default:
                    output = { error: `Unknown tool type: ${toolType}` };
            }

            const latencyMs = Date.now() - startTime;

            // Log tool call to session
            SessionManager.addToolCall(sessionId, {
                toolName,
                input,
                output,
                latencyMs,
                status: 'success',
                calledAt: new Date().toISOString(),
            });

            return { success: true, output, latencyMs };
        } catch (error) {
            const latencyMs = Date.now() - startTime;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';

            SessionManager.addToolCall(sessionId, {
                toolName,
                input,
                output: { error: errorMessage },
                latencyMs,
                status: latencyMs > this.defaultTimeoutMs ? 'timeout' : 'failed',
                calledAt: new Date().toISOString(),
            });

            return { success: false, output: { error: errorMessage }, latencyMs };
        }
    }

    /**
     * Execute a webhook tool
     */
    private async executeWebhook(
        config: Record<string, unknown>,
        input: Record<string, unknown>
    ): Promise<Record<string, unknown>> {
        const url = config.url as string;
        const method = (config.method as string) || 'POST';
        const headers = (config.headers as Record<string, string>) || {};

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.defaultTimeoutMs);

        try {
            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    ...headers,
                },
                body: method !== 'GET' ? JSON.stringify(input) : undefined,
                signal: controller.signal,
            });

            const data = await response.json();
            return { statusCode: response.status, data };
        } finally {
            clearTimeout(timeout);
        }
    }

    /**
     * Execute knowledge base query (mock for now)
     */
    private async executeKnowledgeBase(
        _config: Record<string, unknown>,
        input: Record<string, unknown>
    ): Promise<Record<string, unknown>> {
        // TODO: Integrate with vector DB (Pinecone/Qdrant)
        const query = input.query as string || '';
        return {
            results: [
                { content: `Relevant information for: "${query}"`, score: 0.95 },
            ],
            source: 'knowledge_base',
        };
    }

    /**
     * Execute call transfer
     */
    private async executeTransfer(
        config: Record<string, unknown>,
        _input: Record<string, unknown>
    ): Promise<Record<string, unknown>> {
        const targetNumber = config.targetNumber as string;
        const targetAgentId = config.targetAgentId as string;

        // TODO: Implement actual transfer via Twilio
        return {
            transferred: true,
            target: targetNumber || targetAgentId || 'unknown',
        };
    }

    /**
     * Execute CRM lookup (mock)
     */
    private async executeCRM(
        _config: Record<string, unknown>,
        input: Record<string, unknown>
    ): Promise<Record<string, unknown>> {
        // TODO: Integrate with HubSpot/Salesforce
        return {
            contact: {
                name: 'Demo Contact',
                email: 'demo@example.com',
                phone: input.phone || 'N/A',
            },
            source: 'crm_mock',
        };
    }
}
