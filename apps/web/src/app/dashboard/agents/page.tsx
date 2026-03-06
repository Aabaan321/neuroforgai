'use client';
import { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '@/lib/api';

// ─── 10-digit Feature Lock ──────────────────────────────────────────
const FEATURE_LOCK_KEY = 'voicex_feature_lock';
const VALID_FEATURE_CODE = '7291038456'; // 10-digit code

function FeatureLockGate({ children, label }: { children: React.ReactNode; label: string }) {
    const [unlocked, setUnlocked] = useState(false);
    const [code, setCode] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setUnlocked(localStorage.getItem(FEATURE_LOCK_KEY) === VALID_FEATURE_CODE);
        }
    }, []);

    const handleUnlock = () => {
        if (code === VALID_FEATURE_CODE) {
            localStorage.setItem(FEATURE_LOCK_KEY, code);
            setUnlocked(true);
            setError('');
        } else {
            setError('Invalid access code');
            setCode('');
        }
    };

    if (unlocked) return <>{children}</>;

    return (
        <div className="glass-card p-8 text-center max-w-md mx-auto mt-12 animate-fade-in">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-600/20 border border-amber-500/20 flex items-center justify-center text-3xl mx-auto mb-4">
                🔐
            </div>
            <h3 className="text-lg font-bold mb-1">Premium Feature</h3>
            <p className="text-white/40 text-sm mb-6">{label} requires a 10-digit access code to unlock.</p>
            <div className="space-y-3">
                <input
                    type="password"
                    maxLength={10}
                    value={code}
                    onChange={e => { setCode(e.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }}
                    onKeyDown={e => e.key === 'Enter' && handleUnlock()}
                    className="input-field text-center text-lg font-mono tracking-[0.3em] w-full"
                    placeholder="••••••••••"
                    autoFocus
                />
                {error && <p className="text-accent-red text-xs animate-shake">{error}</p>}
                <button onClick={handleUnlock} disabled={code.length !== 10}
                    className="btn-primary w-full">
                    🔓 Unlock Feature
                </button>
            </div>
        </div>
    );
}

// ─── VAPI Test Agent (Primary) ──────────────────────────────────────
function VapiTestAgent() {
    const [status, setStatus] = useState<'idle' | 'connecting' | 'active' | 'ending'>('idle');
    const [volume, setVolume] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [transcript, setTranscript] = useState<{ role: string; text: string }[]>([]);
    const [callDuration, setCallDuration] = useState(0);
    const [sdkLoaded, setSdkLoaded] = useState(false);
    const [error, setError] = useState('');
    const vapiRef = useRef<any>(null);
    const timerRef = useRef<any>(null);
    const transcriptEndRef = useRef<HTMLDivElement>(null);

    const VAPI_PUBLIC_KEY = '8db77855-af67-49b8-bd45-228452e30099';
    const ASSISTANT_ID = 'e1f53acf-d08d-47e9-9cfd-f6ad068b4fd9';

    useEffect(() => {
        import('@vapi-ai/web').then(mod => {
            const Vapi = mod.default;
            vapiRef.current = new Vapi(VAPI_PUBLIC_KEY);
            setSdkLoaded(true);
        }).catch(() => setError('Failed to load voice SDK'));
    }, []);

    useEffect(() => {
        transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript.length]);

    const startCall = useCallback(async () => {
        if (!sdkLoaded || !vapiRef.current) return;
        setError('');
        setStatus('connecting');
        setTranscript([]);
        setCallDuration(0);
        setIsMuted(false);

        try {
            const vapi = vapiRef.current;
            vapi.on('call-start', () => {
                setStatus('active');
                timerRef.current = setInterval(() => setCallDuration(prev => prev + 1), 1000);
            });
            vapi.on('volume-level', (v: number) => setVolume(v));
            vapi.on('message', (msg: any) => {
                if (msg.type === 'transcript' && msg.transcriptType === 'final') {
                    setTranscript(prev => [...prev, { role: msg.role, text: msg.transcript }]);
                }
            });
            vapi.on('call-end', () => {
                setStatus('idle');
                setVolume(0);
                if (timerRef.current) clearInterval(timerRef.current);
            });
            vapi.on('error', (e: any) => {
                setError(e?.message || 'Call error');
                setStatus('idle');
                if (timerRef.current) clearInterval(timerRef.current);
            });

            await vapi.start(ASSISTANT_ID);
        } catch (err: any) {
            setError(err.message || 'Failed to start call');
            setStatus('idle');
        }
    }, [sdkLoaded]);

    const endCall = useCallback(() => {
        setStatus('ending');
        vapiRef.current?.stop();
        if (timerRef.current) clearInterval(timerRef.current);
        setTimeout(() => setStatus('idle'), 500);
    }, []);

    const toggleMute = () => {
        if (vapiRef.current) {
            vapiRef.current.setMuted(!isMuted);
            setIsMuted(!isMuted);
        }
    };

    const formatDuration = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    const orbScale = 1 + volume * 0.35;
    const orbGlow = Math.round(volume * 40);

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-3">
                        <h2 className="text-xl font-bold">VoiceX Agent</h2>
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-voicex-500/10 text-voicex-400 border border-voicex-500/20 font-semibold">
                            Test Mode
                        </span>
                    </div>
                    <p className="text-white/40 text-sm mt-1">Test your voice agent in real-time — powered by VoiceX v1 engine</p>
                </div>
            </div>

            {error && (
                <div className="bg-accent-red/10 border border-accent-red/20 rounded-lg p-3 text-sm text-accent-red">
                    ❌ {error}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Orb + Controls */}
                <div className="glass-card p-8 flex flex-col items-center justify-center min-h-[380px]">
                    {/* Animated Orb */}
                    <div className="relative mb-6">
                        <div
                            className="w-36 h-36 rounded-full transition-transform duration-150 ease-out relative"
                            style={{
                                transform: `scale(${orbScale})`,
                                background: status === 'active'
                                    ? 'radial-gradient(circle, rgba(0, 180, 255, 0.9), rgba(0, 100, 200, 0.6), rgba(20, 60, 120, 0.3))'
                                    : status === 'connecting'
                                        ? 'radial-gradient(circle, rgba(255, 179, 64, 0.8), rgba(255, 107, 43, 0.5))'
                                        : 'radial-gradient(circle, rgba(0, 150, 255, 0.25), rgba(20, 30, 48, 0.5))',
                                boxShadow: status === 'active'
                                    ? `0 0 ${20 + orbGlow}px ${10 + orbGlow / 2}px rgba(0, 150, 255, ${0.2 + volume * 0.3})`
                                    : status === 'connecting'
                                        ? '0 0 30px 15px rgba(255, 179, 64, 0.15)'
                                        : '0 0 20px 10px rgba(0, 150, 255, 0.05)',
                            }}
                        >
                            {status === 'active' && (
                                <div className="absolute inset-2 rounded-full animate-pulse-glow"
                                    style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.1), transparent)' }} />
                            )}
                            {status === 'connecting' && (
                                <div className="absolute inset-0 rounded-full animate-ping opacity-20"
                                    style={{ background: 'rgba(255, 179, 64, 0.3)' }} />
                            )}
                            <div className="absolute inset-0 flex items-center justify-center text-3xl">
                                {status === 'idle' ? '🎙️' : status === 'connecting' ? '⏳' : status === 'ending' ? '👋' : '🗣️'}
                            </div>
                        </div>
                    </div>

                    {/* Status */}
                    <div className="text-center mb-4">
                        <p className="text-base font-semibold mb-1">
                            {status === 'idle' && 'Ready to Test'}
                            {status === 'connecting' && 'Connecting...'}
                            {status === 'active' && 'Call Active'}
                            {status === 'ending' && 'Ending Call...'}
                        </p>
                        {status === 'active' && (
                            <p className="text-xl font-mono text-voicex-400 font-bold">{formatDuration(callDuration)}</p>
                        )}
                        {status === 'idle' && (
                            <p className="text-white/30 text-xs">Click below to start a test conversation</p>
                        )}
                    </div>

                    {/* Controls */}
                    <div className="flex items-center gap-3">
                        {status === 'idle' ? (
                            <button
                                onClick={startCall}
                                disabled={!sdkLoaded}
                                className="px-6 py-2.5 rounded-full font-semibold text-sm text-white transition-all duration-300 hover:scale-105"
                                style={{ background: 'linear-gradient(135deg, #0099FF, #0066CC)' }}
                            >
                                🎙️ Start Test Call
                            </button>
                        ) : (
                            <>
                                <button
                                    onClick={toggleMute}
                                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isMuted
                                        ? 'bg-accent-red/20 border border-accent-red/40 text-accent-red'
                                        : 'bg-surface-3 border border-white/[0.1] text-white/60 hover:text-white'
                                        }`}
                                    title={isMuted ? 'Unmute' : 'Mute'}
                                >
                                    {isMuted ? '🔇' : '🎤'}
                                </button>
                                <button
                                    onClick={endCall}
                                    className="px-5 py-2.5 rounded-full font-semibold text-sm text-white bg-accent-red hover:bg-accent-red/80 transition-all"
                                >
                                    ✕ End Call
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {/* Live Transcript */}
                <div className="glass-card flex flex-col min-h-[380px]">
                    <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Live Transcript</h3>
                        {status === 'active' && (
                            <div className="flex items-center gap-1.5">
                                <div className="w-2 h-2 rounded-full bg-accent-green animate-pulse-glow" />
                                <span className="text-[10px] text-accent-green">LIVE</span>
                            </div>
                        )}
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[300px]">
                        {transcript.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center text-white/15 text-sm h-full pt-12 text-center">
                                {status === 'active' ? 'Listening...' : 'Transcript will appear here during a call'}
                            </div>
                        ) : (
                            transcript.map((t, i) => (
                                <div key={i} className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                    <div className={`max-w-[80%] p-2.5 rounded-xl text-sm ${t.role === 'user'
                                        ? 'bg-voicex-500/15 border border-voicex-500/20 text-white/90 rounded-tr-sm'
                                        : 'bg-surface-3 text-white/80 rounded-tl-sm'
                                        }`}>
                                        <span className="text-[10px] text-white/30 block mb-0.5">{t.role === 'user' ? '👤 You' : '🤖 Agent'}</span>
                                        {t.text}
                                    </div>
                                </div>
                            ))
                        )}
                        <div ref={transcriptEndRef} />
                    </div>
                </div>
            </div>
        </div>
    );
}

// ─── Custom Agent Builder (Locked) ──────────────────────────────────
function CustomAgentBuilder() {
    const [agents, setAgents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [form, setForm] = useState({
        name: '', description: '', systemPrompt: 'You are a helpful voice assistant.',
        language: 'en-US', temperature: 0.7, model: 'gpt-4o-mini',
        voiceProvider: 'openai', voiceId: 'alloy',
        interruptEnabled: true, interruptSensitivity: 50,
        silenceTimeoutMs: 5000, maxDurationSeconds: 1800,
    });

    const load = () => {
        api.getAgents().then(res => setAgents(res.data || [])).catch(console.error).finally(() => setLoading(false));
    };
    useEffect(load, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        setCreating(true);
        try {
            await api.createAgent({
                name: form.name,
                description: form.description,
                systemPrompt: form.systemPrompt,
                language: form.language,
                llmConfig: { model: form.model, temperature: form.temperature },
                voiceConfig: { provider: form.voiceProvider, voiceId: form.voiceId },
                behaviorConfig: {
                    interruptEnabled: form.interruptEnabled,
                    interruptSensitivity: form.interruptSensitivity,
                    silenceTimeoutMs: form.silenceTimeoutMs,
                    maxDurationSeconds: form.maxDurationSeconds,
                },
            });
            setShowCreate(false);
            setForm({ ...form, name: '', description: '', systemPrompt: 'You are a helpful voice assistant.' });
            load();
        } catch (err) {
            console.error(err);
        } finally {
            setCreating(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this agent?')) return;
        await api.deleteAgent(id);
        load();
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold">Custom Agents</h2>
                    <p className="text-white/40 text-sm mt-1">Build and deploy your own custom voice agents</p>
                </div>
                <button onClick={() => setShowCreate(true)} className="btn-primary">
                    <span>+</span> Create Agent
                </button>
            </div>

            {/* Create Agent Modal */}
            {showCreate && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
                    <div className="glass-card w-full max-w-2xl max-h-[85vh] overflow-y-auto p-6 animate-slide-up" onClick={e => e.stopPropagation()}>
                        <h2 className="text-xl font-bold mb-4">Create Custom Agent</h2>
                        <form onSubmit={handleCreate} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm text-white/50 mb-1">Agent Name *</label>
                                    <input className="input-field" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Customer Support Agent" />
                                </div>
                                <div>
                                    <label className="block text-sm text-white/50 mb-1">Language</label>
                                    <select className="input-field" value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>
                                        <option value="en-US">English (US)</option>
                                        <option value="en-GB">English (UK)</option>
                                        <option value="es-ES">Spanish</option>
                                        <option value="fr-FR">French</option>
                                        <option value="de-DE">German</option>
                                        <option value="ja-JP">Japanese</option>
                                        <option value="zh-CN">Chinese</option>
                                        <option value="ar-SA">Arabic</option>
                                        <option value="hi-IN">Hindi</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm text-white/50 mb-1">Description</label>
                                <input className="input-field" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Handles customer inquiries..." />
                            </div>
                            <div>
                                <label className="block text-sm text-white/50 mb-1">System Prompt *</label>
                                <textarea className="input-field h-32 resize-none" required value={form.systemPrompt} onChange={e => setForm({ ...form, systemPrompt: e.target.value })}
                                    placeholder="You are a friendly customer support agent..." />
                            </div>

                            <div className="border-t border-white/[0.06] pt-4 mt-4">
                                <h3 className="text-sm font-semibold text-white/60 mb-3">Voice & Model</h3>
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-sm text-white/50 mb-1">LLM Model</label>
                                        <select className="input-field" value={form.model} onChange={e => setForm({ ...form, model: e.target.value })}>
                                            <option value="gpt-4o-mini">GPT-4o Mini</option>
                                            <option value="gpt-4o">GPT-4o</option>
                                            <option value="gpt-3.5-turbo">GPT-3.5 Turbo</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm text-white/50 mb-1">Voice</label>
                                        <select className="input-field" value={form.voiceId} onChange={e => setForm({ ...form, voiceId: e.target.value })}>
                                            <option value="alloy">Alloy</option>
                                            <option value="echo">Echo</option>
                                            <option value="fable">Fable</option>
                                            <option value="onyx">Onyx</option>
                                            <option value="nova">Nova</option>
                                            <option value="shimmer">Shimmer</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm text-white/50 mb-1">Temperature: {form.temperature}</label>
                                        <input type="range" min="0" max="2" step="0.1" className="w-full mt-2 accent-brand-500" value={form.temperature} onChange={e => setForm({ ...form, temperature: parseFloat(e.target.value) })} />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-6">
                                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="btn-primary" disabled={creating}>
                                    {creating ? '⟳ Creating...' : '✨ Create Agent'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Agent Cards */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(3)].map((_, i) => <div key={i} className="h-52 bg-surface-2 rounded-xl animate-pulse" />)}
                </div>
            ) : agents.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <span className="text-4xl mb-4 block">🤖</span>
                    <h3 className="text-lg font-semibold mb-2">No custom agents yet</h3>
                    <p className="text-white/40 text-sm mb-4">Create your first custom AI voice agent</p>
                    <button onClick={() => setShowCreate(true)} className="btn-primary mx-auto">Create Agent</button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {agents.map((agent: any) => (
                        <div key={agent.id} className="glass-card-hover p-5 group">
                            <div className="flex items-start justify-between mb-3">
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500/20 to-purple-500/20 border border-brand-500/10 flex items-center justify-center text-lg">
                                    🤖
                                </div>
                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button onClick={() => handleDelete(agent.id)} className="btn-ghost text-accent-red/60 hover:text-accent-red text-xs px-2 py-1">
                                        Delete
                                    </button>
                                </div>
                            </div>
                            <h3 className="font-semibold text-base mb-1">{agent.name}</h3>
                            <p className="text-white/30 text-xs mb-3 line-clamp-2">{agent.description || 'No description'}</p>
                            <div className="flex flex-wrap gap-1.5 mb-3">
                                <span className="badge bg-surface-4 text-white/50">{agent.language}</span>
                                <span className="badge bg-surface-4 text-white/50">{agent.llmConfig?.model || 'gpt-4o'}</span>
                                <span className="badge bg-surface-4 text-white/50">{agent.voiceConfig?.voiceId || 'alloy'}</span>
                            </div>
                            <div className="flex items-center justify-between text-xs text-white/30 pt-3 border-t border-white/[0.04]">
                                <span>{agent.totalCalls || 0} calls</span>
                                <span>{new Date(agent.createdAt).toLocaleDateString()}</span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// ─── Main Agents Page ───────────────────────────────────────────────
export default function AgentsPage() {
    const [activeTab, setActiveTab] = useState<'vapi' | 'custom'>('vapi');

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold">Agents</h1>
                <p className="text-white/40 text-sm mt-1">Create and manage your AI voice agents</p>
            </div>

            {/* Tab Switcher */}
            <div className="flex items-center gap-1 p-1 rounded-full bg-surface-1 border border-white/[0.06] w-fit">
                <button
                    onClick={() => setActiveTab('vapi')}
                    className={`px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 flex items-center gap-2 ${activeTab === 'vapi'
                        ? 'bg-voicex-500/15 text-voicex-400 border border-voicex-500/20'
                        : 'text-white/50 hover:text-white/70'
                        }`}
                >
                    <span>🎙️</span>
                    VoiceX Agent
                    <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-voicex-500/10 text-voicex-400 font-semibold">
                        Test
                    </span>
                </button>
                <button
                    onClick={() => setActiveTab('custom')}
                    className={`px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 flex items-center gap-2 ${activeTab === 'custom'
                        ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20'
                        : 'text-white/50 hover:text-white/70'
                        }`}
                >
                    <span>🔧</span>
                    Custom Agents
                    <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 font-semibold">
                        🔐
                    </span>
                </button>
            </div>

            {/* Tab Content */}
            {activeTab === 'vapi' ? (
                <VapiTestAgent />
            ) : (
                <FeatureLockGate label="Custom Agent Builder">
                    <CustomAgentBuilder />
                </FeatureLockGate>
            )}
        </div>
    );
}
