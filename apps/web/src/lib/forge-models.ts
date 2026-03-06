// ─── ForgeStudio Model Configuration ─────────────────────────────────────────
// Multi-provider AI model system supporting 7+ providers and 15+ models

export interface ModelProvider {
    id: string;
    name: string;
    icon: string;
    apiEndpoint: string;
    authHeader: string; // 'x-api-key' for Anthropic, 'Authorization' for others
    authPrefix: string; // '' for Anthropic, 'Bearer ' for others
}

export interface AIModel {
    id: string;
    providerId: string;
    name: string;
    displayName: string;
    speedRating: 1 | 2 | 3;      // 1=slow, 3=fastest
    qualityRating: 1 | 2 | 3 | 4 | 5;
    priceInput: number;            // $ per 1M tokens input
    priceOutput: number;           // $ per 1M tokens output
    contextWindow: number;         // max tokens
    tags: string[];                // ['Code','Reasoning','Fast','Cheap','Vision']
    recommended?: boolean;
    thinkingSupport?: boolean;     // extended thinking (Claude 3.7, o1)
}

// ─── Providers ───────────────────────────────────────────────────────────────

export const PROVIDERS: ModelProvider[] = [
    {
        id: 'anthropic', name: 'Anthropic', icon: '🟣',
        apiEndpoint: 'https://api.anthropic.com/v1/messages',
        authHeader: 'x-api-key', authPrefix: '',
    },
    {
        id: 'openai', name: 'OpenAI', icon: '🟢',
        apiEndpoint: 'https://api.openai.com/v1/chat/completions',
        authHeader: 'Authorization', authPrefix: 'Bearer ',
    },
    {
        id: 'google', name: 'Google', icon: '🔵',
        apiEndpoint: 'https://generativelanguage.googleapis.com/v1beta/models',
        authHeader: '', authPrefix: '',
    },
    {
        id: 'groq', name: 'Groq', icon: '⚡',
        apiEndpoint: 'https://api.groq.com/openai/v1/chat/completions',
        authHeader: 'Authorization', authPrefix: 'Bearer ',
    },
    {
        id: 'mistral', name: 'Mistral', icon: '🔷',
        apiEndpoint: 'https://api.mistral.ai/v1/chat/completions',
        authHeader: 'Authorization', authPrefix: 'Bearer ',
    },
    {
        id: 'deepseek', name: 'DeepSeek', icon: '🐋',
        apiEndpoint: 'https://api.deepseek.com/v1/chat/completions',
        authHeader: 'Authorization', authPrefix: 'Bearer ',
    },
    {
        id: 'together', name: 'Together.AI', icon: '🤝',
        apiEndpoint: 'https://api.together.xyz/v1/chat/completions',
        authHeader: 'Authorization', authPrefix: 'Bearer ',
    },
];

// ─── Models ──────────────────────────────────────────────────────────────────

export const MODELS: AIModel[] = [
    // Anthropic
    { id: 'claude-3-5-sonnet-20241022', providerId: 'anthropic', name: 'claude-3-5-sonnet-20241022', displayName: 'Claude 3.5 Sonnet', speedRating: 2, qualityRating: 5, priceInput: 3, priceOutput: 15, contextWindow: 200000, tags: ['Code', 'Vision'], recommended: true },
    { id: 'claude-3-5-haiku-20241022', providerId: 'anthropic', name: 'claude-3-5-haiku-20241022', displayName: 'Claude 3.5 Haiku', speedRating: 3, qualityRating: 3, priceInput: 0.8, priceOutput: 4, contextWindow: 200000, tags: ['Fast', 'Cheap'] },
    { id: 'claude-3-opus-20240229', providerId: 'anthropic', name: 'claude-3-opus-20240229', displayName: 'Claude 3 Opus', speedRating: 1, qualityRating: 5, priceInput: 15, priceOutput: 75, contextWindow: 200000, tags: ['Code', 'Reasoning'] },
    { id: 'claude-3-7-sonnet-20250219', providerId: 'anthropic', name: 'claude-3-7-sonnet-20250219', displayName: 'Claude 3.7 Sonnet', speedRating: 2, qualityRating: 5, priceInput: 3, priceOutput: 15, contextWindow: 200000, tags: ['Code', 'Reasoning'], thinkingSupport: true },

    // OpenAI
    { id: 'gpt-4o', providerId: 'openai', name: 'gpt-4o', displayName: 'GPT-4o', speedRating: 2, qualityRating: 5, priceInput: 2.5, priceOutput: 10, contextWindow: 128000, tags: ['Code', 'Vision'], recommended: true },
    { id: 'gpt-4o-mini', providerId: 'openai', name: 'gpt-4o-mini', displayName: 'GPT-4o Mini', speedRating: 3, qualityRating: 3, priceInput: 0.15, priceOutput: 0.6, contextWindow: 128000, tags: ['Fast', 'Cheap'] },
    { id: 'gpt-4-turbo', providerId: 'openai', name: 'gpt-4-turbo', displayName: 'GPT-4 Turbo', speedRating: 1, qualityRating: 4, priceInput: 10, priceOutput: 30, contextWindow: 128000, tags: ['Code', 'Vision'] },
    { id: 'o1-preview', providerId: 'openai', name: 'o1-preview', displayName: 'o1-preview', speedRating: 1, qualityRating: 5, priceInput: 15, priceOutput: 60, contextWindow: 128000, tags: ['Reasoning'], thinkingSupport: true },
    { id: 'o1-mini', providerId: 'openai', name: 'o1-mini', displayName: 'o1-mini', speedRating: 2, qualityRating: 4, priceInput: 3, priceOutput: 12, contextWindow: 128000, tags: ['Reasoning', 'Cheap'] },

    // Google
    { id: 'gemini-2.0-flash', providerId: 'google', name: 'gemini-2.0-flash', displayName: 'Gemini 2.0 Flash', speedRating: 3, qualityRating: 4, priceInput: 0.075, priceOutput: 0.3, contextWindow: 1048576, tags: ['Fast', 'Cheap', 'Vision'], recommended: true },
    { id: 'gemini-1.5-pro', providerId: 'google', name: 'gemini-1.5-pro', displayName: 'Gemini 1.5 Pro', speedRating: 2, qualityRating: 4, priceInput: 1.25, priceOutput: 5, contextWindow: 2097152, tags: ['Code', 'Vision'] },
    { id: 'gemini-2.0-pro', providerId: 'google', name: 'gemini-2.0-pro', displayName: 'Gemini 2.0 Pro', speedRating: 2, qualityRating: 5, priceInput: 1.25, priceOutput: 10, contextWindow: 1048576, tags: ['Code', 'Reasoning'] },

    // Groq
    { id: 'llama-3.3-70b-versatile', providerId: 'groq', name: 'llama-3.3-70b-versatile', displayName: 'Llama 3.3 70B', speedRating: 3, qualityRating: 4, priceInput: 0.59, priceOutput: 0.79, contextWindow: 131072, tags: ['Fast', 'Cheap'], recommended: true },
    { id: 'mixtral-8x7b-32768', providerId: 'groq', name: 'mixtral-8x7b-32768', displayName: 'Mixtral 8x7B', speedRating: 3, qualityRating: 3, priceInput: 0.24, priceOutput: 0.24, contextWindow: 32768, tags: ['Fast', 'Cheap'] },
    { id: 'deepseek-r1-distill-llama-70b', providerId: 'groq', name: 'deepseek-r1-distill-llama-70b', displayName: 'DeepSeek R1 (Groq)', speedRating: 3, qualityRating: 4, priceInput: 0.75, priceOutput: 0.99, contextWindow: 131072, tags: ['Reasoning', 'Fast'] },

    // Mistral
    { id: 'mistral-large-latest', providerId: 'mistral', name: 'mistral-large-latest', displayName: 'Mistral Large 2', speedRating: 2, qualityRating: 4, priceInput: 2, priceOutput: 6, contextWindow: 128000, tags: ['Code'] },
    { id: 'codestral-latest', providerId: 'mistral', name: 'codestral-latest', displayName: 'Codestral', speedRating: 3, qualityRating: 4, priceInput: 0.3, priceOutput: 0.9, contextWindow: 256000, tags: ['Code', 'Fast'], recommended: true },
    { id: 'mistral-small-latest', providerId: 'mistral', name: 'mistral-small-latest', displayName: 'Mistral Small 3', speedRating: 3, qualityRating: 3, priceInput: 0.1, priceOutput: 0.3, contextWindow: 128000, tags: ['Fast', 'Cheap'] },

    // DeepSeek
    { id: 'deepseek-chat', providerId: 'deepseek', name: 'deepseek-chat', displayName: 'DeepSeek-V3', speedRating: 2, qualityRating: 5, priceInput: 0.14, priceOutput: 0.28, contextWindow: 64000, tags: ['Code', 'Cheap'], recommended: true },
    { id: 'deepseek-reasoner', providerId: 'deepseek', name: 'deepseek-reasoner', displayName: 'DeepSeek-R1', speedRating: 1, qualityRating: 5, priceInput: 0.55, priceOutput: 2.19, contextWindow: 64000, tags: ['Reasoning'], thinkingSupport: true },
];

// ─── Model Config Manager ────────────────────────────────────────────────────

const STORAGE_KEY = 'forge_model_config';

export interface ForgeModelConfig {
    defaultProvider: string;
    defaultModel: string;
    apiKeys: Record<string, string>;  // providerId → key
    temperature: number;
    maxTokens: number;
    multiModel: boolean;
    multiModelConfig: Record<string, string>; // taskType → modelId
}

const defaultConfig: ForgeModelConfig = {
    defaultProvider: 'anthropic',
    defaultModel: 'claude-3-5-sonnet-20241022',
    apiKeys: {},
    temperature: 0.3,
    maxTokens: 8192,
    multiModel: false,
    multiModelConfig: {},
};

export const forgeModelManager = {
    getConfig(): ForgeModelConfig {
        if (typeof window === 'undefined') return defaultConfig;
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return defaultConfig;
        try { return { ...defaultConfig, ...JSON.parse(stored) }; }
        catch { return defaultConfig; }
    },

    saveConfig(config: Partial<ForgeModelConfig>): void {
        const current = this.getConfig();
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...config }));
    },

    getApiKey(providerId: string): string {
        return this.getConfig().apiKeys[providerId] || '';
    },

    setApiKey(providerId: string, key: string): void {
        const config = this.getConfig();
        config.apiKeys[providerId] = key;
        this.saveConfig(config);
    },

    getActiveModel(): AIModel {
        const config = this.getConfig();
        return MODELS.find(m => m.id === config.defaultModel) || MODELS[0];
    },

    getActiveProvider(): ModelProvider {
        const model = this.getActiveModel();
        return PROVIDERS.find(p => p.id === model.providerId) || PROVIDERS[0];
    },

    getModelsForProvider(providerId: string): AIModel[] {
        return MODELS.filter(m => m.providerId === providerId);
    },

    async testConnection(providerId: string, apiKey: string): Promise<{ success: boolean; error?: string }> {
        const provider = PROVIDERS.find(p => p.id === providerId);
        if (!provider) return { success: false, error: 'Unknown provider' };

        try {
            if (providerId === 'anthropic') {
                const res = await fetch(provider.apiEndpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
                    body: JSON.stringify({ model: 'claude-3-5-haiku-20241022', max_tokens: 10, messages: [{ role: 'user', content: 'Hi' }] }),
                });
                if (res.ok || res.status === 200) return { success: true };
                return { success: false, error: `HTTP ${res.status}` };
            } else if (providerId === 'google') {
                const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ contents: [{ parts: [{ text: 'Hi' }] }], generationConfig: { maxOutputTokens: 10 } }),
                });
                return res.ok ? { success: true } : { success: false, error: `HTTP ${res.status}` };
            } else {
                // OpenAI-compatible (OpenAI, Groq, Mistral, DeepSeek, Together)
                const models = this.getModelsForProvider(providerId);
                const model = models[0];
                const res = await fetch(provider.apiEndpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', [provider.authHeader]: `${provider.authPrefix}${apiKey}` },
                    body: JSON.stringify({ model: model.name, max_tokens: 10, messages: [{ role: 'user', content: 'Hi' }] }),
                });
                return res.ok ? { success: true } : { success: false, error: `HTTP ${res.status}` };
            }
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    },
};
