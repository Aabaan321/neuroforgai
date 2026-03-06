'use client';
import { useState, KeyboardEvent } from 'react';
import { useForgeStore } from '@/lib/forge-store';
import { ForgeAIService, extractFilesFromResponse } from '@/lib/forge-ai';
import { vfs } from '@/lib/forge-vfs';
import { forgeModelManager, MODELS, PROVIDERS } from '@/lib/forge-models';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export default function ForgeChat() {
    const { isGenerating, setGenerationState, activeProject, setFiles, files } = useForgeStore();
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [activeModel, setActiveModel] = useState(forgeModelManager.getActiveModel());
    const [showModels, setShowModels] = useState(false);

    const handleModelSelect = (modelId: string, providerId: string) => {
        forgeModelManager.saveConfig({ defaultModel: modelId, defaultProvider: providerId });
        setActiveModel(MODELS.find(m => m.id === modelId) || MODELS[0]);
        setShowModels(false);
    };

    const handleSend = async () => {
        if (!input.trim() || isGenerating || !activeProject) return;

        const prompt = input;
        setInput('');
        setGenerationState(true, 'Thinking...');
        setMessages(prev => {
            const updatedMessages = [...prev, { role: 'user', content: prompt } as ChatMessage];

            // Send the full conversational array (up to last 10 messages for context size safety)
            const recentMessages = updatedMessages.slice(-10);

            // Execute AI request
            ForgeAIService.generate(recentMessages).then(async (responseText) => {
                setMessages(current => [...current, { role: 'assistant', content: responseText }]);

                // Extract files from markdown
                const extractedFiles = extractFilesFromResponse(responseText);

                if (Object.keys(extractedFiles).length > 0) {
                    const newVfsFiles: Record<string, any> = {};
                    for (const [path, content] of Object.entries(extractedFiles)) {
                        newVfsFiles[path] = {
                            path,
                            content,
                            language: vfs.detectLanguage(path),
                            lastModified: Date.now(),
                            isGenerated: true
                        };
                    }

                    // Write to DB
                    await vfs.writeFiles(activeProject.id, newVfsFiles);
                    await vfs.createSnapshot(activeProject.id, `AI Edit: ${prompt.substring(0, 30)}`);

                    // Update Store
                    const updatedFiles = await vfs.getFiles(activeProject.id);
                    setFiles(updatedFiles);
                } else {
                    console.warn("The AI didn't return any valid code blocks in its response.");
                }
            }).catch((err: any) => {
                console.error(err);
                alert(`AI Generation Failed: ${err.message}`);
            }).finally(() => {
                setGenerationState(false);
            });

            return updatedMessages;
        });
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="h-full flex flex-col bg-surface-1/90 border-l border-white/[0.06] overflow-hidden">
            {/* Header with Token Tracker */}
            <div className="h-12 border-b border-white/[0.06] flex items-center px-4 justify-between bg-surface-2/30 shrink-0">
                <div className="flex items-center gap-2">
                    <span className="text-forge-500">🔥</span>
                    <span className="text-sm font-bold text-white/90">ForgeAI</span>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 px-2 py-1 bg-[#050508] border border-white/[0.04] rounded-md" title="Tokens Processed">
                        <span className="text-[10px] text-white/40">Tokens</span>
                        <span className="text-xs font-mono text-white/80">{(3450).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-1.5 px-2 py-1 bg-forge-500/10 border border-forge-500/20 rounded-md text-forge-400" title="Session Cost">
                        <span className="text-xs font-mono">$0.01</span>
                    </div>
                    <div className="w-[1px] h-4 bg-white/[0.06]"></div>
                    <div className="relative">
                        <button
                            onClick={() => setShowModels(!showModels)}
                            className="text-[10px] px-2 py-1 rounded-md bg-surface-3 text-white/80 hover:text-white transition-colors border border-white/[0.04] flex items-center gap-1"
                        >
                            <span>{activeModel.displayName}</span>
                            <span className="text-white/40 text-[8px]">▼</span>
                        </button>

                        {showModels && (
                            <div className="absolute top-full right-0 mt-2 w-64 max-h-96 overflow-y-auto bg-[#050508] border border-white/[0.1] rounded-xl shadow-2xl z-50 p-2 divide-y divide-white/[0.06]">
                                {PROVIDERS.map(provider => {
                                    const providerModels = MODELS.filter(m => m.providerId === provider.id);
                                    if (providerModels.length === 0) return null;
                                    return (
                                        <div key={provider.id} className="py-2 first:pt-0 last:pb-0">
                                            <div className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-1 px-2">{provider.name}</div>
                                            {providerModels.map(m => (
                                                <button
                                                    key={m.id}
                                                    onClick={() => handleModelSelect(m.id, m.providerId)}
                                                    className={`w-full text-left px-2 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between ${activeModel.id === m.id ? 'bg-forge-500/20 text-forge-400' : 'text-white/70 hover:bg-surface-2 hover:text-white'}`}
                                                >
                                                    <span>{m.displayName}</span>
                                                    {m.recommended && <span className="text-[8px] bg-forge-500/10 text-forge-500 px-1 rounded border border-forge-500/20">Rec</span>}
                                                </button>
                                            ))}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Chat Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6 flex flex-col">
                <div className="flex gap-3 max-w-[90%]">
                    <div className="w-8 h-8 rounded-full bg-forge-500/20 text-forge-400 flex items-center justify-center shrink-0 border border-forge-500/30">
                        🤖
                    </div>
                    <div className="bg-surface-2/50 border border-white/[0.04] p-3 rounded-2xl rounded-tl-sm text-sm text-white/80">
                        <p>Welcome to ForgeStudio! Describe the app you want to build, or paste a screenshot, and I'll generate the code for you.</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button className="text-[10px] px-2 py-1 rounded bg-surface-3 hover:bg-surface-4 transition-colors">Build a SaaS dashboard</button>
                            <button className="text-[10px] px-2 py-1 rounded bg-surface-3 hover:bg-surface-4 transition-colors">Create a landing page</button>
                        </div>
                    </div>
                </div>

                {messages.map((msg, i) => {
                    // Extract just the conversational text by removing markdown code blocks
                    const textOnly = msg.role === 'assistant'
                        ? msg.content.replace(/```[\s\S]*?```/g, '').trim() || 'I have generated the code. Check the editor!'
                        : msg.content;

                    return (
                        <div key={i} className={`flex gap-3 max-w-[90%] ${msg.role === 'user' ? 'self-end flex-row-reverse' : ''}`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border ${msg.role === 'user' ? 'bg-surface-3 text-white/60 border-white/[0.06]' : 'bg-forge-500/20 text-forge-400 border-forge-500/30'}`}>
                                {msg.role === 'user' ? '👤' : '🤖'}
                            </div>
                            <div className={`border p-3 rounded-2xl text-sm whitespace-pre-wrap ${msg.role === 'user' ? 'bg-surface-2 border-white/[0.06] rounded-tr-sm text-white' : 'bg-surface-2/50 border-white/[0.04] rounded-tl-sm text-white/80'}`}>
                                {textOnly}
                            </div>
                        </div>
                    );
                })}

                {isGenerating && (
                    <div className="flex gap-3 max-w-[90%]">
                        <div className="w-8 h-8 rounded-full bg-forge-500/20 text-forge-400 flex items-center justify-center shrink-0 border border-forge-500/30 animate-pulse">
                            🤖
                        </div>
                        <div className="bg-surface-2/50 border border-white/[0.04] p-3 rounded-2xl rounded-tl-sm text-sm text-white/80 flex items-center gap-2">
                            <span className="w-1.5 h-1.5 bg-forge-400 rounded-full animate-bounce"></span>
                            <span className="w-1.5 h-1.5 bg-forge-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                            <span className="w-1.5 h-1.5 bg-forge-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
                            <span className="text-xs text-white/40 ml-2 font-mono">Thinking...</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Input Area */}
            <div className="p-3 border-t border-white/[0.06] bg-surface-1 shrink-0 relative">
                <div className="absolute -top-6 left-4 right-4 flex gap-2">
                    {/* Context indicators */}
                    <span className="text-[9px] px-2 py-0.5 rounded-t-lg bg-surface-2 text-white/40 border border-b-0 border-white/[0.06]">
                        📎 0 files attached
                    </span>
                    <span className="text-[9px] px-2 py-0.5 rounded-t-lg bg-surface-2 text-white/40 border border-b-0 border-white/[0.06]">
                        Context: 409 tokens
                    </span>
                </div>
                <div className="bg-[#050508] border border-white/[0.1] rounded-xl p-2 focus-within:border-forge-500/50 focus-within:ring-1 focus-within:ring-forge-500/20 transition-all">
                    <textarea
                        className="w-full bg-transparent text-sm text-white resize-none outline-none max-h-32 min-h-[40px] px-2 py-1 placeholder:text-white/20"
                        placeholder="Type a message (Ctrl+Enter to send)..."
                        rows={2}
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        disabled={isGenerating}
                    />
                    <div className="flex items-center justify-between mt-2 px-1">
                        <div className="flex items-center gap-1">
                            <button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-2 text-white/40 hover:text-white transition-colors">
                                📎
                            </button>
                            <button className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-surface-2 text-white/40 hover:text-white transition-colors" title="Voice Input (VAPI)">
                                🎙️
                            </button>
                        </div>
                        <button
                            onClick={handleSend}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-white transition-transform ${isGenerating ? 'bg-surface-3 cursor-not-allowed opacity-50' : 'bg-gradient-to-br from-forge-500 to-forge-400 shadow-[0_0_10px_rgba(255,107,43,0.3)] hover:scale-105'}`}
                            disabled={isGenerating || !input.trim()}
                        >
                            ▶
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
