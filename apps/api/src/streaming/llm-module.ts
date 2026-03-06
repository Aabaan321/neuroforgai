import { EventEmitter } from 'events';
import { services } from '../config';
import OpenAI from 'openai';

interface LLMMessage {
    role: 'system' | 'user' | 'assistant' | 'function';
    content: string;
    name?: string;
}

/**
 * LLM Module — streaming completions with OpenAI GPT-4o
 * Pluggable interface for swapping providers (Groq, Anthropic, Together)
 */
export class LLMModule extends EventEmitter {
    private provider: string;
    private model: string;
    private temperature: number;
    private maxTokens: number;

    constructor(
        provider = 'openai',
        model = 'gpt-4o',
        temperature = 0.7,
        maxTokens = 1000
    ) {
        super();
        this.provider = provider;
        this.model = model;
        this.temperature = temperature;
        this.maxTokens = maxTokens;
    }

    /**
     * Generate streaming completion
     */
    async generateStream(
        systemPrompt: string,
        messages: LLMMessage[],
        memoryContext: string,
        userText: string,
        onToken: (token: string) => void
    ): Promise<string> {
        const startTime = Date.now();

        // Build full messages array
        const fullMessages: LLMMessage[] = [
            { role: 'system', content: systemPrompt },
        ];

        if (memoryContext) {
            fullMessages.push({
                role: 'system',
                content: `[Context from memory]\n${memoryContext}`,
            });
        }

        // Add conversation history (last 20 messages to stay within context window)
        const recentMessages = messages.slice(-20);
        fullMessages.push(...recentMessages);
        fullMessages.push({ role: 'user', content: userText });

        let fullResponse = '';

        if (services.openai && this.provider === 'openai') {
            fullResponse = await this.streamOpenAI(fullMessages, onToken);
        } else {
            fullResponse = await this.streamMock(fullMessages, onToken);
        }

        const latencyMs = Date.now() - startTime;
        this.emit('complete', {
            response: fullResponse,
            latencyMs,
            promptTokens: this.estimateTokens(fullMessages.map(m => m.content).join(' ')),
            completionTokens: this.estimateTokens(fullResponse),
        });

        return fullResponse;
    }

    // ---------- Provider Implementations ----------

    private async streamOpenAI(
        messages: LLMMessage[],
        onToken: (token: string) => void
    ): Promise<string> {
        console.log(`[LLM] Streaming from OpenAI ${this.model}`);

        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

        const stream = await openai.chat.completions.create({
            model: this.model,
            messages: messages as OpenAI.Chat.ChatCompletionMessageParam[],
            temperature: this.temperature,
            max_tokens: this.maxTokens,
            stream: true,
        });

        let fullResponse = '';
        for await (const chunk of stream) {
            const token = chunk.choices[0]?.delta?.content || '';
            if (token) {
                fullResponse += token;
                onToken(token);
            }
        }

        return fullResponse;
    }

    private async streamMock(
        messages: LLMMessage[],
        onToken: (token: string) => void
    ): Promise<string> {
        const responses = [
            "I'd be happy to help you with that! Let me look into this for you.",
            "Thank you for calling. I understand your concern and I'm here to assist.",
        ];

        const response = responses[Math.floor(Math.random() * responses.length)];
        const tokens = response.split(' ');

        let fullResponse = '';
        for (const token of tokens) {
            const t = (fullResponse.length > 0 ? ' ' : '') + token;
            fullResponse += t;
            onToken(t);
            await new Promise(resolve => setTimeout(resolve, 30));
        }

        return fullResponse;
    }

    private estimateTokens(text: string): number {
        return Math.ceil(text.length / 4);
    }
}
