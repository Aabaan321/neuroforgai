'use client';
import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { tokenManager } from '@/lib/token-manager';

export default function UnlockPage() {
    const router = useRouter();
    const [key, setKey] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [tokenType, setTokenType] = useState<string | null>(null);
    const [lockoutTime, setLockoutTime] = useState(0);
    const [taglineIndex, setTaglineIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const lockoutInterval = useRef<NodeJS.Timeout | null>(null);

    const taglines = [
        'Unified AI Super-Platform',
        'Chat · Image · Voice · Study · PDF',
        'Powered by NeuroforgAI × VoiceX',
    ];

    useEffect(() => {
        if (typeof window !== 'undefined' && tokenManager.isSessionValid()) {
            router.push('/select-platform');
        }
        inputRef.current?.focus();
        // Tagline rotation
        const interval = setInterval(() => setTaglineIndex(prev => (prev + 1) % taglines.length), 3000);
        return () => clearInterval(interval);
    }, [router]);

    // Lockout timer
    useEffect(() => {
        const checkLockout = () => {
            const { limited, remainingMs } = tokenManager.isRateLimited();
            if (limited) {
                setLockoutTime(Math.ceil(remainingMs / 1000));
            } else {
                setLockoutTime(0);
            }
        };
        checkLockout();
        lockoutInterval.current = setInterval(checkLockout, 1000);
        return () => { if (lockoutInterval.current) clearInterval(lockoutInterval.current); };
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setKey(e.target.value);
        setError('');
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (lockoutTime > 0) return;

        const result = tokenManager.validateKey(key.trim());
        if (result.valid) {
            setSuccess(true);
            setTokenType(result.type);
            setTimeout(() => router.push('/select-platform'), 1000);
        } else {
            setError(result.error || 'Invalid key');
            // Re-check lockout
            const { limited, remainingMs } = tokenManager.isRateLimited();
            if (limited) setLockoutTime(Math.ceil(remainingMs / 1000));
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center px-4 particle-grid"
            style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(108, 99, 255, 0.08) 0%, #080810 70%)' }}>

            {/* Floating shapes */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[20%] left-[15%] w-16 h-16 rounded-2xl border border-neuro-500/10 animate-float opacity-30" style={{ animationDelay: '0s' }} />
                <div className="absolute top-[60%] right-[20%] w-12 h-12 rounded-full border border-cyan-500/10 animate-float opacity-20" style={{ animationDelay: '2s' }} />
                <div className="absolute top-[30%] right-[10%] w-20 h-20 rounded-3xl border border-purple-500/10 animate-float opacity-15" style={{ animationDelay: '4s' }} />
                <div className="absolute bottom-[20%] left-[10%] w-10 h-10 rounded-xl border border-neuro-accent/10 animate-float opacity-20" style={{ animationDelay: '1s' }} />
            </div>

            <div className="w-full max-w-md animate-blur-in relative z-10">
                {/* Logo */}
                <div className="text-center mb-10">
                    <div className="inline-flex items-center gap-3 mb-4">
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-xl shadow-lg animate-glow-pulse"
                            style={{ background: 'linear-gradient(135deg, #6C63FF, #00D4FF)' }}>
                            N
                        </div>
                        <div>
                            <span className="text-2xl font-display font-bold bg-gradient-to-r from-white to-white/60 bg-clip-text text-transparent">
                                NeuroforgAI
                            </span>
                            <span className="text-lg font-display text-white/30 ml-2">× VoiceX</span>
                        </div>
                    </div>
                    <p className="text-white/40 text-sm h-5 transition-all duration-500" key={taglineIndex}>
                        <span className="animate-fade-in inline-block">{taglines[taglineIndex]}</span>
                    </p>
                </div>

                {/* Unlock Card */}
                <div className={`glass-card-deep p-8 ${success ? 'animate-success-glow' : ''} ${error && !lockoutTime ? 'animate-shake' : ''}`}>
                    <div className="text-center mb-6">
                        <div className="text-4xl mb-3">{lockoutTime > 0 ? '🔒' : success ? '✅' : '🔐'}</div>
                        <h2 className="text-xl font-heading font-semibold mb-1">
                            {lockoutTime > 0 ? 'Rate Limited' : success ? 'Access Granted!' : 'Enter Access Key'}
                        </h2>
                        <p className="text-white/40 text-sm">
                            {lockoutTime > 0
                                ? `Too many attempts. Wait ${lockoutTime}s`
                                : success
                                    ? `${tokenType === 'master' ? 'Master' : tokenType === 'limited' ? 'Limited' : 'Standard'} key activated`
                                    : 'Standard, Master, or Limited key'}
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="relative">
                            <input
                                ref={inputRef}
                                type="text"
                                value={key}
                                onChange={handleChange}
                                placeholder="Enter your access key..."
                                disabled={lockoutTime > 0 || success}
                                className={`w-full text-center text-lg font-mono tracking-wider py-4 px-4 rounded-xl bg-surface-0 transition-all duration-300 outline-none focus-ring ${success
                                    ? 'border-2 border-accent-green/50 shadow-[0_0_20px_rgba(0,229,160,0.15)]'
                                    : error
                                        ? 'border-2 border-accent-red/50 shadow-[0_0_20px_rgba(255,75,75,0.15)]'
                                        : lockoutTime > 0
                                            ? 'border border-accent-amber/30 opacity-50'
                                            : 'border border-white/[0.08] focus:border-neuro-500/50 focus:shadow-[0_0_20px_rgba(108,99,255,0.15)]'
                                    }`}
                                style={{ color: success ? '#00E5A0' : '#F0F0FF' }}
                                autoComplete="off"
                                id="unlock-key-input"
                            />
                            {lockoutTime > 0 && (
                                <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-surface-0/80">
                                    <span className="text-2xl font-mono text-accent-amber font-bold">{lockoutTime}s</span>
                                </div>
                            )}
                        </div>

                        {error && <p className="text-center text-accent-red text-sm animate-fade-in">{error}</p>}

                        {success && tokenType && (
                            <div className="text-center animate-scale-in">
                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${tokenType === 'master' ? 'bg-purple-500/15 text-purple-400 border border-purple-500/20' :
                                        tokenType === 'limited' ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20' :
                                            'bg-neuro-500/15 text-neuro-400 border border-neuro-500/20'
                                    }`}>
                                    {tokenType === 'master' ? '👑 Master Access' : tokenType === 'limited' ? '⏳ Limited Access ($1)' : '🔑 Standard Access (1 hour)'}
                                </span>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={!key.trim() || success || lockoutTime > 0}
                            className={`w-full py-3.5 rounded-xl font-heading font-semibold text-sm transition-all duration-300 ${key.trim() && !success && lockoutTime === 0
                                ? 'text-white cursor-pointer hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(108,99,255,0.3)]'
                                : 'text-white/30 cursor-not-allowed'
                                }`}
                            style={{
                                background: key.trim() && !success && lockoutTime === 0
                                    ? 'linear-gradient(135deg, #6C63FF, #8B5CF6)'
                                    : 'rgba(255,255,255,0.04)',
                            }}
                            id="unlock-submit-btn"
                        >
                            {success ? '✓ Redirecting...' : lockoutTime > 0 ? `🔒 Locked (${lockoutTime}s)` : '🔓 Unlock Platform'}
                        </button>
                    </form>
                </div>

                {/* Key Types Info */}
                <div className="mt-6 grid grid-cols-3 gap-2 stagger-children">
                    <div className="text-center p-3 rounded-xl bg-surface-2/40 border border-white/[0.04] animate-scale-in">
                        <span className="text-base block mb-1">🔑</span>
                        <span className="text-[9px] text-white/40 font-medium block">Standard</span>
                        <span className="text-[8px] text-white/20">1 hour access</span>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-surface-2/40 border border-white/[0.04] animate-scale-in">
                        <span className="text-base block mb-1">👑</span>
                        <span className="text-[9px] text-white/40 font-medium block">Master</span>
                        <span className="text-[8px] text-white/20">Unlimited</span>
                    </div>
                    <div className="text-center p-3 rounded-xl bg-surface-2/40 border border-white/[0.04] animate-scale-in">
                        <span className="text-base block mb-1">⏳</span>
                        <span className="text-[9px] text-white/40 font-medium block">Limited</span>
                        <span className="text-[8px] text-white/20">$1 cap</span>
                    </div>
                </div>

                <p className="text-center text-white/15 text-xs mt-6">
                    NeuroforgAI × VoiceX — Programmable AI Platform
                </p>
            </div>
        </div>
    );
}
