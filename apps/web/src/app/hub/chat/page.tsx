'use client';
import { useState, useRef, useEffect } from 'react';
import BackendSelector from '@/components/BackendSelector';
import { tokenManager } from '@/lib/token-manager';

interface Message {
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: string;
    backend?: string;
}

interface Conversation {
    id: string;
    title: string;
    messages: Message[];
    backend: string;
    updatedAt: string;
}

const chatBackends = [
    { id: 'n8n', label: 'Workflow (Beta)', icon: '🔗', color: 'n8n' as const, configured: false },
    { id: 'openai', label: 'Primary (Recommended)', icon: '🤖', color: 'openai' as const, configured: true },
];

export default function ChatPage() {
    const [backend, setBackend] = useState('openai');
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [activeConvId, setActiveConvId] = useState<string | null>(null);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [sidebarSearch, setSidebarSearch] = useState('');
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    // n8n config state
    const [n8nUrl, setN8nUrl] = useState('');
    const [showN8nConfig, setShowN8nConfig] = useState(false);

    const [openaiKey, setOpenaiKey] = useState('');
    const [openaiModel, setOpenaiModel] = useState('gpt-4o');
    const [showOpenaiConfig, setShowOpenaiConfig] = useState(false);

    const activeConv = conversations.find(c => c.id === activeConvId);
    const messages = activeConv?.messages || [];

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length]);

    const createConversation = () => {
        const conv: Conversation = {
            id: Date.now().toString(),
            title: 'New Chat',
            messages: [],
            backend,
            updatedAt: new Date().toISOString(),
        };
        setConversations(prev => [conv, ...prev]);
        setActiveConvId(conv.id);
    };

    const sendMessage = async () => {
        if (!input.trim() || loading) return;

        let convId = activeConvId;
        if (!convId) {
            const conv: Conversation = {
                id: Date.now().toString(),
                title: input.slice(0, 40),
                messages: [],
                backend,
                updatedAt: new Date().toISOString(),
            };
            setConversations(prev => [conv, ...prev]);
            convId = conv.id;
            setActiveConvId(conv.id);
        }

        const userMsg: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: input.trim(),
            timestamp: new Date().toISOString(),
            backend,
        };

        setConversations(prev => prev.map(c =>
            c.id === convId
                ? { ...c, messages: [...c.messages, userMsg], title: c.messages.length === 0 ? input.slice(0, 40) : c.title, updatedAt: new Date().toISOString() }
                : c
        ));
        setInput('');
        setLoading(true);

        try {
            let response = '';

            if (backend === 'n8n' && n8nUrl) {
                const currentConv = conversations.find(c => c.id === convId);
                const allMsgs = [...(currentConv?.messages || []), userMsg];
                const res = await fetch(n8nUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        sessionId: convId,
                        message: userMsg.content,
                        memory: {
                            messages: allMsgs.map(m => ({ role: m.role, content: m.content, timestamp: m.timestamp })),
                            entities: extractEntities(allMsgs),
                            summary: '',
                            turnCount: allMsgs.length,
                        },
                        metadata: { timestamp: new Date().toISOString(), source: 'neuroforgai_chat', version: '1.0' },
                    }),
                });
                const data = await res.json();
                // Handle multiple n8n response formats
                if (Array.isArray(data)) {
                    response = data[0]?.output || data[0]?.response || JSON.stringify(data[0]);
                } else {
                    response = data.output || data.response || data.text || JSON.stringify(data);
                }
            } else if (backend === 'openai' && openaiKey) {
                const currentConv = conversations.find(c => c.id === convId);
                const history = [...(currentConv?.messages || []), userMsg].map(m => ({ role: m.role, content: m.content }));

                const res = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${openaiKey}`,
                    },
                    body: JSON.stringify({
                        model: openaiModel,
                        messages: history,
                        stream: false,
                    }),
                });
                const data = await res.json();
                response = data.choices?.[0]?.message?.content || 'No response received.';
            } else {
                response = backend === 'n8n'
                    ? '⚠️ Please configure your Workflow webhook URL first. Click the ⚙️ icon above.'
                    : '⚠️ Please configure your Primary API key first. Click the ⚙️ icon above.';
            }

            const assistantMsg: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: response,
                timestamp: new Date().toISOString(),
                backend,
            };

            setConversations(prev => prev.map(c =>
                c.id === convId
                    ? { ...c, messages: [...c.messages, assistantMsg], updatedAt: new Date().toISOString() }
                    : c
            ));
            // Track usage
            tokenManager.recordUsage('chat', 0.02);
        } catch (err: any) {
            const errorMsg: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: `❌ Error: ${err.message || 'Failed to get response'}`,
                timestamp: new Date().toISOString(),
                backend,
            };
            setConversations(prev => prev.map(c =>
                c.id === convId ? { ...c, messages: [...c.messages, errorMsg] } : c
            ));
        } finally {
            setLoading(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const filteredConversations = conversations.filter(c =>
        c.title.toLowerCase().includes(sidebarSearch.toLowerCase())
    );

    return (
        <div className="animate-fade-in h-[calc(100vh-48px)] flex flex-col -m-6">
            <div className="flex flex-1 overflow-hidden">
                {/* Left Sidebar — Conversations */}
                <div className="w-72 border-r border-white/[0.06] flex flex-col flex-shrink-0 bg-surface-0/50">
                    <div className="p-3 border-b border-white/[0.06]">
                        <button onClick={createConversation} className="btn-neuro w-full justify-center text-sm py-2">
                            + New Chat
                        </button>
                    </div>
                    <div className="p-3 pb-0">
                        <input
                            type="text"
                            placeholder="Search chats..."
                            value={sidebarSearch}
                            onChange={e => setSidebarSearch(e.target.value)}
                            className="input-neuro text-xs py-1.5"
                        />
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                        {filteredConversations.length === 0 ? (
                            <div className="text-center text-white/20 text-xs py-8">
                                No conversations yet
                            </div>
                        ) : (
                            filteredConversations.map(conv => (
                                <button
                                    key={conv.id}
                                    onClick={() => setActiveConvId(conv.id)}
                                    className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all duration-150 ${conv.id === activeConvId
                                        ? 'bg-neuro-500/10 border border-neuro-500/20 text-white'
                                        : 'text-white/50 hover:text-white/80 hover:bg-surface-3'
                                        }`}
                                >
                                    <div className="truncate font-medium text-xs">{conv.title}</div>
                                    <div className="flex items-center gap-1.5 mt-1">
                                        <span className={`w-1.5 h-1.5 rounded-full ${conv.backend === 'n8n' ? 'bg-mode-n8n' : 'bg-mode-openai'}`} />
                                        <span className="text-[10px] text-white/30">{conv.messages.length} msgs</span>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>
                </div>

                {/* Main Chat Area */}
                <div className="flex-1 flex flex-col">
                    {/* Header */}
                    <div className="h-14 px-4 flex items-center justify-between border-b border-white/[0.06] flex-shrink-0">
                        <div className="flex items-center gap-3">
                            <h2 className="text-sm font-heading font-semibold text-white/80">
                                {activeConv ? activeConv.title : 'AI Chat'}
                            </h2>
                        </div>
                        <div className="flex items-center gap-2">
                            <BackendSelector backends={chatBackends} active={backend} onChange={setBackend} />
                            <button
                                onClick={() => backend === 'n8n' ? setShowN8nConfig(!showN8nConfig) : setShowOpenaiConfig(!showOpenaiConfig)}
                                className="btn-ghost p-2 text-white/40 hover:text-white/80"
                                title="Configure backend"
                            >
                                ⚙️
                            </button>
                        </div>
                    </div>

                    {/* Config Panel (n8n) */}
                    {showN8nConfig && backend === 'n8n' && (
                        <div className="px-4 py-3 border-b border-white/[0.06] bg-surface-1/50 animate-slide-up">
                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-xs font-semibold text-mode-n8n">🔗 Workflow Configuration</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="url"
                                    placeholder="https://your-webhook-url.com/..."
                                    value={n8nUrl}
                                    onChange={e => setN8nUrl(e.target.value)}
                                    className="input-neuro flex-1 text-xs"
                                />
                                <button onClick={() => { setShowN8nConfig(false); chatBackends[0].configured = !!n8nUrl; }} className="btn-secondary text-xs py-1.5 px-3">
                                    Save
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Config Panel (OpenAI) */}
                    {showOpenaiConfig && backend === 'openai' && (
                        <div className="px-4 py-3 border-b border-white/[0.06] bg-surface-1/50 animate-slide-up">
                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-xs font-semibold text-mode-openai">🤖 Primary Configuration</span>
                            </div>
                            <div className="flex items-center gap-2 mb-2">
                                <input
                                    type="password"
                                    placeholder="Primary API Key (sk-...)"
                                    value={openaiKey}
                                    onChange={e => setOpenaiKey(e.target.value)}
                                    className="input-neuro flex-1 text-xs"
                                />
                                <select
                                    value={openaiModel}
                                    onChange={e => setOpenaiModel(e.target.value)}
                                    className="input-neuro text-xs w-40"
                                >
                                    <option value="gpt-4o">GPT-4o</option>
                                    <option value="gpt-4o-mini">GPT-4o Mini</option>
                                    <option value="gpt-4-turbo">GPT-4 Turbo</option>
                                    <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                                </select>
                            </div>
                            <button onClick={() => { setShowOpenaiConfig(false); chatBackends[1].configured = !!openaiKey; }} className="btn-secondary text-xs py-1.5 px-3">
                                Save
                            </button>
                        </div>
                    )}

                    {/* Message Thread */}
                    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
                        {messages.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <div className="text-5xl mb-4">💬</div>
                                <h3 className="text-lg font-heading font-semibold text-white/50 mb-2">Start a conversation</h3>
                                <p className="text-white/30 text-sm max-w-sm">
                                    {backend === 'n8n'
                                        ? 'Messages are sent to your workflow with full conversation memory'
                                        : 'Direct connection to Primary Model with streaming responses'
                                    }
                                </p>
                            </div>
                        ) : (
                            messages.map(msg => (
                                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[70%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${msg.role === 'user'
                                        ? 'bg-neuro-500/15 border border-neuro-500/20 text-white/90'
                                        : 'bg-surface-2 border border-white/[0.06] text-white/80'
                                        }`}>
                                        <div className="whitespace-pre-wrap">{msg.content}</div>
                                        <div className="flex items-center gap-1.5 mt-2">
                                            <span className={`w-1.5 h-1.5 rounded-full ${msg.backend === 'n8n' ? 'bg-mode-n8n' : 'bg-mode-openai'}`} />
                                            <span className="text-[10px] text-white/20">
                                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                        {loading && (
                            <div className="flex justify-start">
                                <div className="bg-surface-2 border border-white/[0.06] rounded-2xl px-4 py-3 text-sm">
                                    <span className="typing-cursor text-white/40">Thinking</span>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input Area */}
                    <div className="px-4 py-3 border-t border-white/[0.06] flex-shrink-0">
                        <div className="flex items-end gap-2">
                            <textarea
                                ref={inputRef}
                                value={input}
                                onChange={e => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Type your message... (Enter to send, Shift+Enter for newline)"
                                className="input-neuro flex-1 resize-none text-sm py-3 min-h-[44px] max-h-32"
                                rows={1}
                                style={{ height: 'auto' }}
                                onInput={e => {
                                    const t = e.currentTarget;
                                    t.style.height = 'auto';
                                    t.style.height = Math.min(t.scrollHeight, 128) + 'px';
                                }}
                                id="chat-input"
                            />
                            <button
                                onClick={sendMessage}
                                disabled={!input.trim() || loading}
                                className={`px-4 py-3 rounded-xl font-semibold text-sm transition-all duration-200 flex-shrink-0 ${input.trim() && !loading
                                    ? 'text-white hover:scale-105'
                                    : 'text-white/30 cursor-not-allowed'
                                    }`}
                                style={{
                                    background: input.trim() && !loading
                                        ? 'linear-gradient(135deg, #6C63FF, #8B5CF6)'
                                        : 'rgba(255,255,255,0.04)',
                                }}
                                id="chat-send-btn"
                            >
                                ▶
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function extractEntities(messages: Message[]) {
    const entities: Record<string, string | null | string[]> = {
        userName: null,
        userEmail: null,
        userPhone: null,
        userLocation: null,
        customFacts: [],
    };

    for (const msg of messages) {
        if (msg.role !== 'user') continue;
        const text = msg.content;

        const nameMatch = text.match(/(?:my name is|i(?:'m| am) called|call me)\s+([A-Z][a-z]+)/i);
        if (nameMatch) entities.userName = nameMatch[1];

        const emailMatch = text.match(/[\w.-]+@[\w.-]+\.\w+/);
        if (emailMatch) entities.userEmail = emailMatch[0];

        const locationMatch = text.match(/(?:i(?:'m| am) (?:in|from|based in))\s+([A-Za-z\s,]+)/i);
        if (locationMatch) entities.userLocation = locationMatch[1].trim();
    }

    return entities;
}
