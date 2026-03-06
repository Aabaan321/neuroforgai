import { forgeModelManager, AIModel } from './forge-models';

/**
 * Parses generic markdown codeblocks to extract files.
 * Example:
 * ```typescript:src/App.tsx
 * console.log("hi");
 * ```
 */
export function extractFilesFromResponse(text: string): Record<string, string> {
    const files: Record<string, string> = {};
    const regex = /```[a-zA-Z0-9_-]+:?([a-zA-Z0-9_\-\.\/]+)?\n([\s\S]*?)```/g;

    let match;
    let fileCount = 0;
    while ((match = regex.exec(text)) !== null) {
        const filePath = match[1]?.trim() || `file${++fileCount}.ts`;
        const content = match[2];
        files[filePath] = content;
    }
    return files;
}

export type StreamingCallback = (chunk: string, isDone: boolean) => void;

export interface AIMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

export class ForgeAIService {

    // Core generate method (No streaming yet, for Phase 3 scaffolding)
    static async generate(chatMessages: AIMessage[], contextFiles: Record<string, any> = {}): Promise<string> {
        const model = forgeModelManager.getActiveModel();
        const provider = forgeModelManager.getActiveProvider();
        const apiKey = forgeModelManager.getApiKey(provider.id);

        if (!apiKey) {
            throw new Error(`No API key configured for ${provider.name}. Please set it in Studio Settings.`);
        }

        const systemPrompt = `You are ForgeAI, an expert full-stack developer inside ForgeStudio.
You generate production-ready code.
Respond with code files wrapped in markdown code blocks like this:
\`\`\`typescript:src/App.tsx
export default function App() { return <div />; }
\`\`\`
Do not apologize, do not explain unless asked. Just output the code.`;

        // Filter out system messages from chatMessages just in case, and format for the API
        const apiMessages = chatMessages.map(m => ({ role: m.role, content: m.content }));

        // Anthropic Implementation
        if (provider.id === 'anthropic') {
            const response = await fetch(provider.apiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01',
                    'anthropic-dangerously-allow-browser': 'true' // Since we're client-side
                },
                body: JSON.stringify({
                    model: model.name,
                    max_tokens: 4096,
                    messages: apiMessages, // Anthropic system prompt goes top-level
                    system: systemPrompt
                })
            });

            if (!response.ok) throw new Error(`Anthropic Error: ${response.statusText}`);
            const data = await response.json();
            return data.content[0].text;
        }

        // Google Gemini Implementation
        if (provider.id === 'google') {
            const url = `${provider.apiEndpoint}/${model.name}:generateContent?key=${apiKey}`;

            // Format for Gemini
            const geminiContents = apiMessages.map(m => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.content }]
            }));

            // Prepend system prompt to the first user message for Gemini v1 API compatibility
            if (geminiContents.length > 0 && geminiContents[0].role === 'user') {
                geminiContents[0].parts[0].text = `${systemPrompt}\n\nTask:\n${geminiContents[0].parts[0].text}`;
            } else {
                geminiContents.unshift({ role: 'user', parts: [{ text: systemPrompt }] });
            }

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ contents: geminiContents })
            });

            if (!response.ok) throw new Error(`Google Error: ${response.statusText}`);
            const data = await response.json();
            return data.candidates[0].content.parts[0].text;
        }

        // OpenAI-Compatible (OpenAI, Groq, Mistral, DeepSeek, Together)
        const response = await fetch(provider.apiEndpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                [provider.authHeader]: `${provider.authPrefix}${apiKey}`
            },
            body: JSON.stringify({
                model: model.name,
                messages: [{ role: 'system', content: systemPrompt }, ...apiMessages],
                max_tokens: 4096,
                temperature: forgeModelManager.getConfig().temperature
            })
        });

        if (!response.ok) throw new Error(`${provider.name} Error: ${response.statusText}`);
        const data = await response.json();
        return data.choices[0].message.content;
    }
}
