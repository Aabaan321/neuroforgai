const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

interface FetchOptions {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
}

class ApiClient {
    private getUnlockKey(): string | null {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('unlock_key');
        }
        return null;
    }

    async fetch<T = any>(path: string, options: FetchOptions = {}): Promise<T> {
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        const key = this.getUnlockKey();
        if (key) {
            headers['x-access-key'] = key;
        }

        const res = await fetch(`${API_BASE}${path}`, {
            method: options.method || 'GET',
            headers,
            body: options.body ? JSON.stringify(options.body) : undefined,
        });

        const data = await res.json();

        if (!res.ok) {
            throw new Error(data.error?.message || 'API request failed');
        }

        return data;
    }

    // Agents
    async getAgents() { return this.fetch('/v1/agents'); }
    async getAgent(id: string) { return this.fetch(`/v1/agents/${id}`); }
    async createAgent(data: any) { return this.fetch('/v1/agents', { method: 'POST', body: data }); }
    async updateAgent(id: string, data: any) { return this.fetch(`/v1/agents/${id}`, { method: 'PATCH', body: data }); }
    async deleteAgent(id: string) { return this.fetch(`/v1/agents/${id}`, { method: 'DELETE' }); }

    // Calls
    async getCalls(params?: Record<string, string>) {
        const query = params ? '?' + new URLSearchParams(params).toString() : '';
        return this.fetch(`/v1/calls${query}`);
    }
    async getCall(id: string) { return this.fetch(`/v1/calls/${id}`); }

    // Phone Numbers
    async getPhoneNumbers() { return this.fetch('/v1/phone-numbers'); }
    async provisionNumber(data: any) { return this.fetch('/v1/phone-numbers/provision', { method: 'POST', body: data }); }
    async connectNumber(data: any) { return this.fetch('/v1/phone-numbers/connect', { method: 'POST', body: data }); }
    async updateNumber(id: string, data: any) { return this.fetch(`/v1/phone-numbers/${id}`, { method: 'PATCH', body: data }); }
    async releaseNumber(id: string) { return this.fetch(`/v1/phone-numbers/${id}`, { method: 'DELETE' }); }
    async outboundCall(data: { toNumber: string; agentId: string }) { return this.fetch('/v1/telephony/outbound', { method: 'POST', body: data }); }

    // Analytics
    async getCallAnalytics(params?: Record<string, string>) {
        const query = params ? '?' + new URLSearchParams(params).toString() : '';
        return this.fetch(`/v1/analytics/calls${query}`);
    }
    async getCostAnalytics(params?: Record<string, string>) {
        const query = params ? '?' + new URLSearchParams(params).toString() : '';
        return this.fetch(`/v1/analytics/costs${query}`);
    }
    async getAgentAnalytics() { return this.fetch('/v1/analytics/agents'); }

    // API Keys
    async getApiKeys() { return this.fetch('/v1/api-keys'); }
    async createApiKey(data: any) { return this.fetch('/v1/api-keys', { method: 'POST', body: data }); }
    async revokeApiKey(id: string) { return this.fetch(`/v1/api-keys/${id}`, { method: 'DELETE' }); }

    // Webhooks
    async getWebhooks() { return this.fetch('/v1/webhooks'); }
    async createWebhook(data: any) { return this.fetch('/v1/webhooks', { method: 'POST', body: data }); }
    async deleteWebhook(id: string) { return this.fetch(`/v1/webhooks/${id}`, { method: 'DELETE' }); }

    // ==========================================
    // NeuroforgAI Hub API Methods
    // ==========================================

    // Chat
    async sendChatMessage(data: { backend: string; message: string; sessionId?: string; memory?: any; config?: any }) {
        return this.fetch('/v1/hub/chat', { method: 'POST', body: data });
    }
    async getChatSessions() { return this.fetch('/v1/hub/chat/sessions'); }
    async getChatSession(id: string) { return this.fetch(`/v1/hub/chat/sessions/${id}`); }
    async deleteChatSession(id: string) { return this.fetch(`/v1/hub/chat/sessions/${id}`, { method: 'DELETE' }); }

    // Image Gen
    async generateImage(data: { backend: string; prompt: string; settings?: any; config?: any }) {
        return this.fetch('/v1/hub/image-gen', { method: 'POST', body: data });
    }

    // Image Analysis
    async analyzeImage(data: { backend: string; imageUrl?: string; imageBase64?: string; analysisType: string; question?: string; config?: any }) {
        return this.fetch('/v1/hub/image-analysis', { method: 'POST', body: data });
    }

    // Backend Config
    async getBackendConfig() { return this.fetch('/v1/hub/config'); }
    async updateBackendConfig(data: any) { return this.fetch('/v1/hub/config', { method: 'PATCH', body: data }); }
}

export const api = new ApiClient();
