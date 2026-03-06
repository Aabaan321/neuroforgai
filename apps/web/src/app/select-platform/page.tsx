'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { tokenManager } from '@/lib/token-manager';

export default function SelectPlatformPage() {
    const router = useRouter();
    const [tokenType, setTokenType] = useState<string | null>(null);
    const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            if (!tokenManager.isSessionValid()) {
                router.push('/');
                return;
            }
            setTokenType(tokenManager.getActiveTokenType());
        }
    }, [router]);

    // Timer for standard keys
    useEffect(() => {
        if (tokenType !== 'standard') return;
        const interval = setInterval(() => {
            const remaining = tokenManager.getTimeRemaining();
            if (remaining !== null && remaining <= 0) {
                router.push('/');
                return;
            }
            setTimeRemaining(remaining);
        }, 1000);
        return () => clearInterval(interval);
    }, [tokenType, router]);

    const formatTime = (ms: number) => {
        const m = Math.floor(ms / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <div className="min-h-screen flex items-center justify-center px-4 particle-grid" style={{
            background: 'radial-gradient(ellipse at 30% 40%, rgba(108, 99, 255, 0.06) 0%, transparent 50%), radial-gradient(ellipse at 70% 60%, rgba(59, 130, 246, 0.06) 0%, transparent 50%), #080810'
        }}>
            <div className="w-full max-w-3xl animate-blur-in relative z-10">
                <div className="text-center mb-10">
                    <h1 className="text-3xl font-heading font-bold mb-2 animate-text-reveal">Choose Your Platform</h1>
                    <p className="text-white/40 text-sm animate-fade-in">Select where you want to go</p>

                    {/* Session Info Bar */}
                    <div className="mt-4 flex items-center justify-center gap-2 animate-scale-in">
                        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-surface-2/60 border border-white/[0.06]">
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${tokenType === 'master' ? 'bg-purple-500/15 text-purple-400' :
                                tokenType === 'limited' ? 'bg-amber-500/15 text-amber-400' :
                                    'bg-neuro-500/15 text-neuro-400'
                                }`}>
                                {tokenType === 'master' ? '👑 Master' : tokenType === 'limited' ? '⏳ Limited' : '🔑 Standard'}
                            </span>
                            {tokenType === 'standard' && timeRemaining !== null && (
                                <span className="text-xs text-white/40 font-mono">⏱ {formatTime(timeRemaining)} remaining</span>
                            )}
                            {tokenType === 'master' && <span className="text-xs text-white/30">Unlimited access</span>}
                            {tokenType === 'limited' && <span className="text-xs text-white/30">$1 usage cap</span>}
                        </div>

                        {/* Lock / Logout Button */}
                        <button
                            onClick={() => { tokenManager.logout(); router.push('/'); }}
                            className="p-2 rounded-full bg-surface-2/60 border border-white/[0.06] text-white/40 hover:text-white hover:bg-surface-3 transition-all flex items-center justify-center"
                            title="Lock Platform (Change Key)"
                        >
                            🔒
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 stagger-children">
                    {/* NeuroforgAI Hub */}
                    <button
                        onClick={() => router.push('/hub')}
                        className="glass-card-deep p-8 text-left group cursor-pointer animate-scale-in"
                        id="select-neuroforgai"
                    >
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-5 transition-all duration-300 group-hover:shadow-[0_0_25px_rgba(108,99,255,0.3)] group-hover:scale-110"
                            style={{ background: 'linear-gradient(135deg, #6C63FF, #8B5CF6)' }}>
                            🧠
                        </div>
                        <h2 className="text-xl font-heading font-bold mb-2 text-white group-hover:text-neuro-400 transition-colors">
                            NeuroforgAI Hub
                        </h2>
                        <p className="text-white/40 text-sm leading-relaxed">
                            AI Chat, Image Gen, Voice Agent, PDF Studio, StudyForge, STT, TTS
                        </p>
                        <div className="flex flex-wrap gap-2 mt-4">
                            {['💬 Chat', '🖼️ Image', '🎙️ Voice', '📄 PDF', '📚 Study'].map(tag => (
                                <span key={tag} className="text-xs px-2 py-1 rounded-full bg-neuro-500/10 text-neuro-400 border border-neuro-500/20 transition-all group-hover:bg-neuro-500/20">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </button>

                    {/* VoiceX Dashboard */}
                    <button
                        onClick={() => router.push('/dashboard')}
                        className="glass-card-deep p-8 text-left group cursor-pointer animate-scale-in"
                        id="select-voicex"
                    >
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-5 transition-all duration-300 group-hover:shadow-[0_0_25px_rgba(59,130,246,0.3)] group-hover:scale-110"
                            style={{ background: 'linear-gradient(135deg, #3B82F6, #2563EB)' }}>
                            ⚡
                        </div>
                        <h2 className="text-xl font-heading font-bold mb-2 text-white group-hover:text-voicex-400 transition-colors">
                            VoiceX Dashboard
                        </h2>
                        <p className="text-white/40 text-sm leading-relaxed">
                            AI Agents, Call Analytics, Phone Numbers, Webhooks, API Keys
                        </p>
                        <div className="flex flex-wrap gap-2 mt-4">
                            {['🤖 Agents', '📞 Calls', '📊 Analytics', '📱 Numbers', '🔗 API'].map(tag => (
                                <span key={tag} className="text-xs px-2 py-1 rounded-full bg-voicex-500/10 text-voicex-400 border border-voicex-500/20 transition-all group-hover:bg-voicex-500/20">
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </button>

                    {/* ForgeStudio Dashboard */}
                    <button
                        onClick={() => router.push('/studio')}
                        className="glass-card-deep p-8 text-left group cursor-pointer animate-scale-in"
                        id="select-forgestudio"
                    >
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-5 transition-all duration-300 group-hover:shadow-[0_0_25px_rgba(255,107,43,0.3)] group-hover:scale-110"
                            style={{ background: 'linear-gradient(135deg, #FF6B2B, #FF8E53)' }}>
                            🔥
                        </div>
                        <h2 className="text-xl font-heading font-bold mb-2 text-white group-hover:text-accent-orange transition-colors" style={{ '--tw-text-opacity': 1, color: 'var(--tw-text-opacity) #FF6B2B' } as any}>
                            ForgeStudio
                        </h2>
                        <p className="text-white/40 text-sm leading-relaxed">
                            AI-Powered App Builder, Live Preview, Canvas Editor, Git History
                        </p>
                        <div className="flex flex-wrap gap-2 mt-4">
                            {['💻 Code', '🎨 Canvas', '🚀 Deploy', '🤖 Models'].map(tag => (
                                <span key={tag} className="text-xs px-2 py-1 rounded-full border transition-all" style={{ backgroundColor: 'rgba(255,107,43,0.1)', color: '#FF8E53', borderColor: 'rgba(255,107,43,0.2)' }}>
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </button>
                </div>

                {/* Admin Panel Link (master only) */}
                {tokenType === 'master' && (
                    <div className="text-center mt-6 animate-fade-in">
                        <button onClick={() => router.push('/admin')} className="text-xs text-purple-400/60 hover:text-purple-400 transition-colors underline underline-offset-4">
                            🛡️ Admin Panel
                        </button>
                    </div>
                )}

                <p className="text-center text-white/15 text-xs mt-8">
                    You can switch between platforms anytime from the sidebar
                </p>
            </div>
        </div>
    );
}
