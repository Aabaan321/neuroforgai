// ============================================================
// VoiceX Shared Types
// ============================================================

// ---------- Call States ----------
export type CallState =
    | 'initializing'
    | 'greeting'
    | 'listening'
    | 'processing'
    | 'speaking'
    | 'transferring'
    | 'ending'
    | 'ended';

export type CallStatus = 'initiated' | 'ringing' | 'in-progress' | 'completed' | 'failed';
export type CallDirection = 'inbound' | 'outbound' | 'web';
export type EndReason = 'completed' | 'caller-hangup' | 'agent-hangup' | 'error' | 'timeout' | 'transferred';

// ---------- Session ----------
export interface CallSession {
    sessionId: string;
    callId: string;
    agentId: string;
    orgId: string;
    state: CallState;
    transcript: TranscriptEntry[];
    memory: Record<string, unknown>;
    toolsCalled: ToolCallEntry[];
    metadata: Record<string, unknown>;
    startedAt: string;
    lastActive: string;
}

export interface TranscriptEntry {
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    isFinal: boolean;
    confidence?: number;
}

export interface ToolCallEntry {
    toolName: string;
    input: Record<string, unknown>;
    output: Record<string, unknown>;
    latencyMs: number;
    status: 'pending' | 'success' | 'failed' | 'timeout';
    calledAt: string;
}

// ---------- Agent Configuration ----------
export interface AgentConfig {
    id: string;
    orgId: string;
    name: string;
    description: string;
    systemPrompt: string;
    language: string;
    voice: VoiceConfig;
    behavior: BehaviorConfig;
    llm: LLMConfig;
    stt: STTConfig;
    tts: TTSConfig;
    tools: ToolDefinition[];
    memory: MemoryConfig;
}

export interface VoiceConfig {
    provider: 'elevenlabs' | 'openai' | 'cartesia';
    voiceId: string;
    speed?: number;
    pitch?: number;
}

export interface BehaviorConfig {
    interruptEnabled: boolean;
    interruptSensitivity: number; // 0–100
    silenceTimeoutMs: number;
    maxDurationSeconds: number;
    fallbackMessage: string;
    endConditions: EndCondition[];
}

export interface EndCondition {
    type: 'keyword' | 'intent' | 'tool_result' | 'duration';
    value: string;
}

export interface LLMConfig {
    provider: 'openai' | 'groq' | 'anthropic' | 'together';
    model: string;
    temperature: number;
    maxTokens: number;
}

export interface STTConfig {
    provider: 'deepgram' | 'assemblyai' | 'whisper';
    model: string;
    language: string;
}

export interface TTSConfig {
    provider: 'elevenlabs' | 'openai' | 'cartesia';
    voiceId: string;
}

export interface ToolDefinition {
    name: string;
    type: 'webhook' | 'knowledge_base' | 'crm' | 'transfer' | 'database';
    description: string;
    config: Record<string, unknown>;
}

export interface MemoryConfig {
    type: 'none' | 'session' | 'persistent';
    retentionDays: number;
}

// ---------- API Responses ----------
export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: ApiError;
    meta?: {
        page?: number;
        limit?: number;
        total?: number;
    };
}

export interface ApiError {
    code: string;
    message: string;
    details?: Record<string, unknown>;
}

// ---------- Webhook Events ----------
export type WebhookEventType =
    | 'call.started'
    | 'call.ended'
    | 'call.transferred'
    | 'tool.called'
    | 'transcript.updated'
    | 'agent.updated';

export interface WebhookPayload {
    event: WebhookEventType;
    timestamp: string;
    data: Record<string, unknown>;
}

// ---------- Tier Limits ----------
export interface TierLimits {
    maxConcurrentCalls: number;
    maxApiRequestsPerMin: number;
    maxCallMinutes: number;
    maxPhoneNumbers: number;
}

export const TIER_LIMITS: Record<string, TierLimits> = {
    free: {
        maxConcurrentCalls: 10,
        maxApiRequestsPerMin: 100,
        maxCallMinutes: 100,
        maxPhoneNumbers: 0,
    },
    starter: {
        maxConcurrentCalls: 20,
        maxApiRequestsPerMin: 500,
        maxCallMinutes: 1000,
        maxPhoneNumbers: 1,
    },
    pro: {
        maxConcurrentCalls: 50,
        maxApiRequestsPerMin: 1000,
        maxCallMinutes: 5000,
        maxPhoneNumbers: 5,
    },
    business: {
        maxConcurrentCalls: 200,
        maxApiRequestsPerMin: 5000,
        maxCallMinutes: 20000,
        maxPhoneNumbers: 20,
    },
    enterprise: {
        maxConcurrentCalls: 999999,
        maxApiRequestsPerMin: 999999,
        maxCallMinutes: 999999,
        maxPhoneNumbers: 999999,
    },
};

// ---------- Constants ----------
export const API_VERSION = 'v1';
export const API_KEY_PREFIX_LIVE = 'vx_live_';
export const API_KEY_PREFIX_TEST = 'vx_test_';

export const CALL_STATES: CallState[] = [
    'initializing',
    'greeting',
    'listening',
    'processing',
    'speaking',
    'transferring',
    'ending',
    'ended',
];

export const STATE_TRANSITIONS: Record<CallState, CallState[]> = {
    initializing: ['greeting', 'ending'],
    greeting: ['speaking', 'listening', 'ending'],
    listening: ['processing', 'ending', 'transferring'],
    processing: ['speaking', 'ending', 'transferring'],
    speaking: ['listening', 'ending', 'transferring'],
    transferring: ['ended'],
    ending: ['ended'],
    ended: [],
};

// ============================================================
// NeuroforgAI Hub Types
// ============================================================

// ---------- Backend Selectors ----------
export type ChatBackendType = 'n8n' | 'openai';
export type ImageBackendType = 'n8n' | 'dalle' | 'gemini';
export type AnalysisBackendType = 'n8n' | 'gpt4o' | 'gemini';

// ---------- Chat Memory ----------
export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
}

export interface ChatEntities {
    userName: string | null;
    userEmail: string | null;
    userPhone: string | null;
    userLocation: string | null;
    customFacts: string[];
}

export interface ChatMemory {
    sessionId: string;
    messages: ChatMessage[];
    entities: ChatEntities;
    summary: string;
    turnCount: number;
    lastActiveAt: string;
}

// ---------- n8n Webhook ----------
export interface N8nChatPayload {
    sessionId: string;
    message: string;
    memory: ChatMemory;
    metadata: {
        timestamp: string;
        source: string;
        version: string;
    };
}

export interface N8nChatResponse {
    output: string;
    model?: string;
    tokensUsed?: number;
    additionalData?: Record<string, unknown>;
}

// ---------- Backend Configs ----------
export interface N8nConfig {
    webhookUrl: string;
    maxMessages: number;
    autoSummarizeAfter: number;
    persistMemory: boolean;
    timeout: number;
    retries: number;
}

export interface OpenAIChatConfig {
    apiKey: string;
    model: string;
    systemPrompt: string;
    temperature: number;
    maxTokens: number;
    streaming: boolean;
}

export interface DalleConfig {
    apiKey: string;
    model: string;
    quality: string;
    style: string;
}

export interface GeminiConfig {
    apiKey: string;
    model: string;
    vertexProjectId?: string;
    vertexLocation?: string;
}

export interface GPT4oVisionConfig {
    apiKey: string;
    model: string;
    detail: string;
    maxTokens: number;
}

export interface GeminiVisionConfig {
    apiKey: string;
    model: string;
    safetyLevel: string;
    temperature: number;
}

// ---------- Image Analysis Types ----------
export type AnalysisType =
    | 'describe'
    | 'objects'
    | 'ocr'
    | 'emotions'
    | 'colors'
    | 'nsfw'
    | 'landmarks'
    | 'products'
    | 'custom';

// ---------- Hub Modules ----------
export type HubModule =
    | 'chat'
    | 'image'
    | 'video'
    | 'gaming'
    | 'analyze'
    | 'speaking'
    | 'speech-to-text'
    | 'text-to-speech'
    | 'automation'
    | 'settings';

// ---------- NeuroforgAI Constants ----------
export const NF_API_KEY_PREFIX_LIVE = 'nf_live_';
export const NF_API_KEY_PREFIX_TEST = 'nf_test_';

export const ANALYSIS_TYPES: AnalysisType[] = [
    'describe', 'objects', 'ocr', 'emotions',
    'colors', 'nsfw', 'landmarks', 'products', 'custom',
];

export const STYLE_PRESETS: Record<string, string> = {
    cyberpunk: 'In cyberpunk style with neon lights and futuristic urban aesthetic:',
    anime: 'In anime art style, highly detailed manga illustration:',
    photorealistic: 'Ultra photorealistic, 8K resolution, professional photography:',
    oilPainting: 'In the style of a classical oil painting, rich textures and colors:',
    watercolor: 'Soft watercolor painting, delicate washes and flowing colors:',
    pixelArt: '16-bit pixel art style, retro game aesthetic:',
    fantasy: 'Epic fantasy digital art, dramatic lighting, detailed:',
    minimalist: 'Minimalist design, clean lines, simple shapes, flat colors:',
};
