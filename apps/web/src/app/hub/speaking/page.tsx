'use client';
import { useState, useEffect, useRef, useCallback } from 'react';

// VAPI web SDK
let Vapi: any = null;

const VAPI_PUBLIC_KEY = '8db77855-af67-49b8-bd45-228452e30099';

interface TranscriptEntry {
    role: 'user' | 'assistant';
    text: string;
    timestamp: string;
}

export default function VoiceAgentPage() {
    const [status, setStatus] = useState<'idle' | 'connecting' | 'active' | 'ending'>('idle');
    const [isMuted, setIsMuted] = useState(false);
    const [volume, setVolume] = useState(0);
    const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
    const [callDuration, setCallDuration] = useState(0);
    const [sdkLoaded, setSdkLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Agent config
    const [assistantId, setAssistantId] = useState('e1f53acf-d08d-47e9-9cfd-f6ad068b4fd9');
    const [showConfig, setShowConfig] = useState(false);

    const vapiRef = useRef<any>(null);
    const timerRef = useRef<any>(null);
    const transcriptEndRef = useRef<HTMLDivElement>(null);

    // Load VAPI SDK dynamically
    useEffect(() => {
        import('@vapi-ai/web').then((mod) => {
            Vapi = mod.default;
            setSdkLoaded(true);
        }).catch((err) => {
            setError('Failed to load VAPI SDK: ' + err.message);
        });
    }, []);

    useEffect(() => {
        transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [transcript.length]);

    const startCall = useCallback(async () => {
        if (!sdkLoaded || !Vapi) {
            setError('VAPI SDK not loaded yet');
            return;
        }

        setStatus('connecting');
        setError(null);
        setTranscript([]);
        setCallDuration(0);

        try {
            const vapi = new Vapi(VAPI_PUBLIC_KEY);
            vapiRef.current = vapi;

            vapi.on('call-start', () => {
                setStatus('active');
                timerRef.current = setInterval(() => {
                    setCallDuration(d => d + 1);
                }, 1000);
            });

            vapi.on('call-end', () => {
                setStatus('idle');
                if (timerRef.current) clearInterval(timerRef.current);
            });

            vapi.on('speech-start', () => {
                setVolume(0.7);
            });

            vapi.on('speech-end', () => {
                setVolume(0);
            });

            vapi.on('volume-level', (level: number) => {
                setVolume(level);
            });

            vapi.on('message', (msg: any) => {
                if (msg.type === 'transcript') {
                    if (msg.transcriptType === 'final') {
                        setTranscript(prev => [...prev, {
                            role: msg.role,
                            text: msg.transcript,
                            timestamp: new Date().toISOString(),
                        }]);
                    }
                }
            });

            vapi.on('error', (err: any) => {
                setError(err.message || 'VAPI error occurred');
                setStatus('idle');
                if (timerRef.current) clearInterval(timerRef.current);
            });

            await vapi.start(assistantId);
        } catch (err: any) {
            setError(err.message || 'Failed to start call');
            setStatus('idle');
        }
    }, [sdkLoaded, assistantId]);

    const endCall = useCallback(() => {
        setStatus('ending');
        vapiRef.current?.stop();
        if (timerRef.current) clearInterval(timerRef.current);
        setTimeout(() => setStatus('idle'), 500);
    }, []);

    const toggleMute = () => {
        if (vapiRef.current) {
            const newMuted = !isMuted;
            vapiRef.current.setMuted(newMuted);
            setIsMuted(newMuted);
        }
    };

    const formatDuration = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    // Animated orb scale based on volume
    const orbScale = 1 + volume * 0.4;
    const orbGlow = Math.round(volume * 40);

    return (
        <div className="animate-fade-in">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-heading font-bold">🎙️ Voice Agent</h1>
                    <p className="text-white/40 text-sm mt-1">Real-time voice conversations powered by VoiceX v1</p>
                </div>
                <button onClick={() => setShowConfig(!showConfig)} className="btn-ghost p-2">⚙️</button>
            </div>

            {/* Config Panel */}
            {showConfig && (
                <div className="neuro-glass-card p-4 mb-6 animate-slide-up space-y-3">
                    <h3 className="text-sm font-semibold text-neuro-400">🤖 Agent Configuration</h3>
                    <div>
                        <label className="text-xs font-medium text-white/50 mb-1 block">Assistant ID</label>
                        <input
                            type="text"
                            value={assistantId}
                            onChange={e => setAssistantId(e.target.value)}
                            className="input-neuro text-sm w-full"
                            placeholder="e.g. e1f53acf..."
                        />
                        <p className="text-[10px] text-white/30 mt-1">
                            Configure prompt, voice, and model directly in your VoiceX dashboard.
                        </p>
                    </div>
                </div>
            )}

            {error && (
                <div className="bg-accent-red/10 border border-accent-red/20 rounded-lg p-3 mb-6 text-sm text-accent-red animate-fade-in">
                    ❌ {error}
                </div>
            )}

            <div className="flex gap-6">
                {/* Left — Orb + Controls */}
                <div className="flex-1 flex flex-col items-center justify-center">
                    <div className="neuro-glass-card p-12 w-full flex flex-col items-center justify-center min-h-[420px]">
                        {/* Animated Orb */}
                        <div className="relative mb-8">
                            <div
                                className="w-40 h-40 rounded-full transition-transform duration-150 ease-out relative"
                                style={{
                                    transform: `scale(${orbScale})`,
                                    background: status === 'active'
                                        ? `radial-gradient(circle, rgba(108, 99, 255, 0.9), rgba(0, 212, 255, 0.6), rgba(139, 92, 246, 0.3))`
                                        : status === 'connecting'
                                            ? `radial-gradient(circle, rgba(255, 179, 64, 0.8), rgba(255, 107, 43, 0.5))`
                                            : `radial-gradient(circle, rgba(108, 99, 255, 0.3), rgba(30, 30, 48, 0.5))`,
                                    boxShadow: status === 'active'
                                        ? `0 0 ${20 + orbGlow}px ${10 + orbGlow / 2}px rgba(108, 99, 255, ${0.2 + volume * 0.3})`
                                        : status === 'connecting'
                                            ? `0 0 30px 15px rgba(255, 179, 64, 0.15)`
                                            : `0 0 20px 10px rgba(108, 99, 255, 0.05)`,
                                }}
                            >
                                {/* Inner pulse ring */}
                                {status === 'active' && (
                                    <div className="absolute inset-2 rounded-full animate-pulse-glow"
                                        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.1), transparent)' }}
                                    />
                                )}
                                {status === 'connecting' && (
                                    <div className="absolute inset-0 rounded-full animate-ping opacity-20"
                                        style={{ background: 'rgba(255, 179, 64, 0.3)' }}
                                    />
                                )}
                                {/* Center icon */}
                                <div className="absolute inset-0 flex items-center justify-center text-4xl">
                                    {status === 'idle' ? '🎙️' : status === 'connecting' ? '⏳' : status === 'ending' ? '👋' : '🗣️'}
                                </div>
                            </div>
                        </div>

                        {/* Status Text */}
                        <div className="text-center mb-6">
                            <p className="text-lg font-heading font-semibold mb-1">
                                {status === 'idle' && 'Ready to Talk'}
                                {status === 'connecting' && 'Connecting...'}
                                {status === 'active' && 'Call Active'}
                                {status === 'ending' && 'Ending Call...'}
                            </p>
                            {status === 'active' && (
                                <p className="text-2xl font-mono text-neuro-400 font-bold">
                                    {formatDuration(callDuration)}
                                </p>
                            )}
                            {status === 'idle' && (
                                <p className="text-white/30 text-sm">Click the button below to start a voice conversation</p>
                            )}
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-4">
                            {status === 'idle' ? (
                                <button
                                    onClick={startCall}
                                    disabled={!sdkLoaded}
                                    className="px-8 py-3 rounded-full font-heading font-semibold text-sm text-white transition-all duration-300 hover:scale-105"
                                    style={{ background: 'linear-gradient(135deg, #6C63FF, #00D4FF)' }}
                                    id="start-call-btn"
                                >
                                    🎙️ Start Conversation
                                </button>
                            ) : (
                                <>
                                    <button
                                        onClick={toggleMute}
                                        className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${isMuted
                                            ? 'bg-accent-red/20 border border-accent-red/40 text-accent-red'
                                            : 'bg-surface-3 border border-white/[0.1] text-white/60 hover:text-white'
                                            }`}
                                        title={isMuted ? 'Unmute' : 'Mute'}
                                    >
                                        {isMuted ? '🔇' : '🎤'}
                                    </button>
                                    <button
                                        onClick={endCall}
                                        className="w-14 h-14 rounded-full flex items-center justify-center transition-all hover:scale-110"
                                        style={{ background: 'linear-gradient(135deg, #FF4B4B, #EF4444)' }}
                                        id="end-call-btn"
                                    >
                                        📞
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right — Transcript */}
                <div className="w-96 flex-shrink-0">
                    <div className="neuro-glass-card flex flex-col h-[520px]">
                        <div className="px-4 py-3 border-b border-white/[0.06]">
                            <h3 className="text-sm font-heading font-semibold">📝 Live Transcript</h3>
                        </div>
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                            {transcript.length === 0 ? (
                                <div className="text-center text-white/20 text-sm py-8">
                                    {status === 'active' ? 'Listening...' : 'Transcript will appear here during the call'}
                                </div>
                            ) : (
                                transcript.map((entry, i) => (
                                    <div key={i} className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${entry.role === 'user'
                                            ? 'bg-neuro-500/15 border border-neuro-500/20 text-white/90'
                                            : 'bg-surface-2 border border-white/[0.06] text-white/80'
                                            }`}>
                                            <p className="text-[10px] text-white/30 mb-0.5">
                                                {entry.role === 'user' ? 'You' : 'Agent'}
                                            </p>
                                            {entry.text}
                                        </div>
                                    </div>
                                ))
                            )}
                            <div ref={transcriptEndRef} />
                        </div>
                        {transcript.length > 0 && (
                            <div className="px-4 py-2 border-t border-white/[0.06]">
                                <button
                                    onClick={() => {
                                        const text = transcript.map(e => `${e.role}: ${e.text}`).join('\n');
                                        navigator.clipboard.writeText(text);
                                    }}
                                    className="btn-ghost text-xs w-full"
                                >
                                    📋 Copy Transcript
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
