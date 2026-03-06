'use client';
import { useState, useRef } from 'react';

const OPENAI_KEY = '';

const voices = [
    { id: 'alloy', label: 'Alloy', desc: 'Neutral & balanced', emoji: '🎭' },
    { id: 'echo', label: 'Echo', desc: 'Warm & clear', emoji: '🌊' },
    { id: 'fable', label: 'Fable', desc: 'Expressive & dynamic', emoji: '📖' },
    { id: 'onyx', label: 'Onyx', desc: 'Deep & authoritative', emoji: '💎' },
    { id: 'nova', label: 'Nova', desc: 'Friendly & young', emoji: '⭐' },
    { id: 'shimmer', label: 'Shimmer', desc: 'Soft & gentle', emoji: '✨' },
];

const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

interface GeneratedAudio {
    id: string;
    text: string;
    voice: string;
    speed: number;
    audioUrl: string;
    createdAt: string;
}

export default function TTSPage() {
    const [text, setText] = useState('');
    const [voice, setVoice] = useState('nova');
    const [speed, setSpeed] = useState(1.0);
    const [model, setModel] = useState('tts-1-hd');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [history, setHistory] = useState<GeneratedAudio[]>([]);
    const [playing, setPlaying] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const generateSpeech = async () => {
        if (!text.trim() || loading) return;
        setLoading(true);
        setError(null);

        try {
            const res = await fetch('https://api.openai.com/v1/audio/speech', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENAI_KEY}`,
                },
                body: JSON.stringify({
                    model,
                    input: text,
                    voice,
                    speed,
                    response_format: 'mp3',
                }),
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.error?.message || `HTTP ${res.status}`);
            }

            const blob = await res.blob();
            const audioUrl = URL.createObjectURL(blob);

            const entry: GeneratedAudio = {
                id: Date.now().toString(),
                text: text.slice(0, 100),
                voice,
                speed,
                audioUrl,
                createdAt: new Date().toISOString(),
            };
            setHistory(prev => [entry, ...prev]);

            // Auto-play
            playAudio(entry.id, audioUrl);
        } catch (err: any) {
            setError(err.message || 'Speech generation failed');
        } finally {
            setLoading(false);
        }
    };

    const playAudio = (id: string, url: string) => {
        if (audioRef.current) {
            audioRef.current.pause();
        }
        const audio = new Audio(url);
        audioRef.current = audio;
        setPlaying(id);
        audio.play();
        audio.onended = () => setPlaying(null);
    };

    const downloadAudio = (url: string, name: string) => {
        const a = document.createElement('a');
        a.href = url;
        a.download = `${name}.mp3`;
        a.click();
    };

    return (
        <div className="animate-fade-in">
            <div className="mb-6">
                <h1 className="text-2xl font-heading font-bold">📢 Text to Speech</h1>
                <p className="text-white/40 text-sm mt-1">Convert text to natural speech with OpenAI TTS</p>
            </div>

            {error && (
                <div className="bg-accent-red/10 border border-accent-red/20 rounded-lg p-3 mb-6 text-sm text-accent-red animate-fade-in">
                    ❌ {error}
                </div>
            )}

            <div className="flex gap-6">
                {/* Left — Controls */}
                <div className="w-96 flex-shrink-0 space-y-4">
                    <div className="neuro-glass-card p-4 space-y-4">
                        {/* Text Input */}
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-1.5 block">📝 Text to speak</label>
                            <textarea
                                value={text}
                                onChange={e => setText(e.target.value)}
                                placeholder="Type or paste text here to convert to speech..."
                                className="input-neuro text-sm min-h-[120px] resize-none"
                                id="tts-input"
                            />
                            <p className="text-[10px] text-white/20 mt-1 text-right">{text.length} / 4096 chars</p>
                        </div>

                        {/* Voice Grid */}
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">🎵 Voice</label>
                            <div className="grid grid-cols-2 gap-2">
                                {voices.map(v => (
                                    <button
                                        key={v.id}
                                        onClick={() => setVoice(v.id)}
                                        className={`p-2.5 rounded-lg text-left transition-all ${voice === v.id
                                            ? 'bg-neuro-500/15 border border-neuro-500/30'
                                            : 'bg-surface-2 border border-white/[0.06] hover:border-white/[0.12]'
                                            }`}
                                    >
                                        <div className="flex items-center gap-2 mb-0.5">
                                            <span className="text-sm">{v.emoji}</span>
                                            <span className={`text-xs font-semibold ${voice === v.id ? 'text-neuro-400' : 'text-white/70'}`}>
                                                {v.label}
                                            </span>
                                        </div>
                                        <p className="text-[10px] text-white/30">{v.desc}</p>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Speed */}
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">⚡ Speed</label>
                            <div className="flex gap-1.5">
                                {speeds.map(s => (
                                    <button
                                        key={s}
                                        onClick={() => setSpeed(s)}
                                        className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${speed === s
                                            ? 'bg-neuro-500/15 border border-neuro-500/30 text-neuro-400'
                                            : 'bg-surface-2 border border-white/[0.06] text-white/50'
                                            }`}
                                    >
                                        {s}x
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Model */}
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">🎯 Quality</label>
                            <div className="flex gap-2">
                                {[{ id: 'tts-1', label: 'Standard', desc: 'Fast' }, { id: 'tts-1-hd', label: 'HD', desc: 'High quality' }].map(m => (
                                    <button
                                        key={m.id}
                                        onClick={() => setModel(m.id)}
                                        className={`flex-1 py-2 rounded-lg text-center transition-all ${model === m.id
                                            ? 'bg-neuro-500/15 border border-neuro-500/30 text-neuro-400'
                                            : 'bg-surface-2 border border-white/[0.06] text-white/50'
                                            }`}
                                    >
                                        <p className="text-xs font-semibold">{m.label}</p>
                                        <p className="text-[10px] text-white/30">{m.desc}</p>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            onClick={generateSpeech}
                            disabled={!text.trim() || loading}
                            className="btn-neuro w-full justify-center py-3"
                            id="tts-generate-btn"
                        >
                            {loading ? '⟳ Generating...' : '🔊 Generate Speech'}
                        </button>
                    </div>
                </div>

                {/* Right — History */}
                <div className="flex-1">
                    {history.length === 0 ? (
                        <div className="neuro-glass-card p-12 text-center">
                            <div className="text-5xl mb-4">📢</div>
                            <h3 className="text-lg font-heading font-semibold text-white/50 mb-2">No audio yet</h3>
                            <p className="text-white/30 text-sm">Enter text and generate speech to hear it</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <h3 className="text-sm font-heading font-semibold text-white/60 mb-2">Generated Audio</h3>
                            {history.map(entry => (
                                <div key={entry.id} className="neuro-glass-card p-4">
                                    <div className="flex items-start gap-3">
                                        <button
                                            onClick={() => {
                                                if (playing === entry.id) {
                                                    audioRef.current?.pause();
                                                    setPlaying(null);
                                                } else {
                                                    playAudio(entry.id, entry.audioUrl);
                                                }
                                            }}
                                            className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${playing === entry.id
                                                ? 'bg-neuro-500/20 border border-neuro-500/40 animate-pulse-glow'
                                                : 'bg-surface-2 border border-white/[0.06]'
                                                }`}
                                        >
                                            {playing === entry.id ? '⏸' : '▶️'}
                                        </button>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm text-white/80 line-clamp-2">{entry.text}</p>
                                            <div className="flex items-center gap-3 mt-1.5">
                                                <span className="text-[10px] text-white/30 capitalize">🎵 {entry.voice}</span>
                                                <span className="text-[10px] text-white/30">⚡ {entry.speed}x</span>
                                                <span className="text-[10px] text-white/20">
                                                    {new Date(entry.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => downloadAudio(entry.audioUrl, `tts-${entry.voice}-${entry.id}`)}
                                            className="btn-ghost text-xs flex-shrink-0"
                                            title="Download MP3"
                                        >
                                            ⬇️
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
