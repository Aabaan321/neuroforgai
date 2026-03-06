'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { tokenManager } from '@/lib/token-manager';

const navItems = [
    { href: '/hub', label: 'Hub Home', icon: '🧠', exact: true },
    { href: '/hub/chat', label: 'Chat', icon: '💬' },
    { href: '/hub/image', label: 'Image Gen', icon: '🖼️' },
    { href: '/hub/analyze', label: 'Image Analysis', icon: '🔍' },
    { href: '/hub/speaking', label: 'Voice Agent', icon: '🎙️' },
    { href: '/hub/speech-to-text', label: 'Speech to Text', icon: '🎧' },
    { href: '/hub/text-to-speech', label: 'Text to Speech', icon: '📢' },
    { href: '/hub/pdf-studio', label: 'PDF Studio', icon: '📄' },
    { href: '/hub/studyforge', label: 'StudyForge', icon: '📚' },
    { href: '/hub/settings', label: 'Settings', icon: '⚙️' },
];

export default function HubLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);
    const [tokenType, setTokenType] = useState<string | null>(null);
    const [usageCount, setUsageCount] = useState(0);
    const [costUsed, setCostUsed] = useState(0);
    const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            if (!tokenManager.isSessionValid()) {
                router.push('/');
                return;
            }
            setTokenType(tokenManager.getActiveTokenType());
            refreshUsage();
        }
    }, [router]);

    // Refresh usage stats every 5s
    useEffect(() => {
        const interval = setInterval(() => {
            refreshUsage();
            if (tokenType === 'standard') {
                const remaining = tokenManager.getTimeRemaining();
                if (remaining !== null && remaining <= 0) { router.push('/'); return; }
                setTimeRemaining(remaining);
            }
        }, 5000);
        return () => clearInterval(interval);
    }, [tokenType, router]);

    const refreshUsage = () => {
        const key = tokenManager.getActiveTokenKey();
        if (!key) return;
        const tokens = tokenManager.getAllTokens();
        const t = tokens.find(tk => tk.key === key);
        if (t) { setUsageCount(t.usageCount); setCostUsed(t.costUsed); }
    };

    const formatTime = (ms: number) => {
        const m = Math.floor(ms / 60000);
        const s = Math.floor((ms % 60000) / 1000);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const handleLogout = () => {
        tokenManager.logout();
        router.push('/');
    };

    return (
        <div className="min-h-screen flex">
            {/* Sidebar */}
            <aside
                className={`${collapsed ? 'w-[72px]' : 'w-[260px]'} flex flex-col flex-shrink-0 transition-all duration-250 border-r`}
                style={{
                    background: 'linear-gradient(180deg, #0F0F1A 0%, #080810 100%)',
                    borderColor: 'rgba(108, 99, 255, 0.08)',
                }}
            >
                {/* Logo */}
                <div className="h-16 flex items-center gap-3 px-4 border-b border-white/[0.06]">
                    <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-lg cursor-pointer"
                        style={{ background: 'linear-gradient(135deg, #6C63FF, #00D4FF)', boxShadow: '0 4px 15px rgba(108, 99, 255, 0.25)' }}
                        onClick={() => setCollapsed(!collapsed)}
                    >
                        N
                    </div>
                    {!collapsed && (
                        <span className="font-display font-bold text-base bg-gradient-to-r from-neuro-400 to-neuro-accent bg-clip-text text-transparent">
                            NeuroforgAI
                        </span>
                    )}
                </div>

                {/* Nav */}
                <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto mt-1">
                    {navItems.map((item) => {
                        const isActive = item.exact
                            ? pathname === item.href
                            : pathname === item.href || pathname?.startsWith(item.href + '/');

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={isActive ? 'neuro-sidebar-link-active' : 'neuro-sidebar-link'}
                            >
                                <span className="text-base flex-shrink-0 w-6 text-center">{item.icon}</span>
                                {!collapsed && <span>{item.label}</span>}
                            </Link>
                        );
                    })}
                </nav>

                {/* Credits Usage Widget */}
                {!collapsed && (
                    <div className="mx-3 mb-2 p-3 rounded-xl bg-surface-2/60 border border-white/[0.04] space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] text-white/30 uppercase tracking-wider">Credits Used</span>
                            <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${tokenType === 'master' ? 'bg-purple-500/15 text-purple-400' :
                                    tokenType === 'limited' ? 'bg-amber-500/15 text-amber-400' :
                                        'bg-neuro-500/15 text-neuro-400'
                                }`}>
                                {tokenType === 'master' ? '👑' : tokenType === 'limited' ? '⏳' : '🔑'} {tokenType}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <div className="bg-surface-3/50 rounded-lg p-2 text-center">
                                <span className="text-sm font-bold text-white">{usageCount}</span>
                                <span className="text-[9px] text-white/30 block">API Calls</span>
                            </div>
                            <div className="bg-surface-3/50 rounded-lg p-2 text-center">
                                <span className="text-sm font-bold text-white">${costUsed.toFixed(2)}</span>
                                <span className="text-[9px] text-white/30 block">Cost</span>
                            </div>
                        </div>
                        {tokenType === 'standard' && timeRemaining !== null && (
                            <div className="flex items-center gap-1.5 text-[10px] text-white/40">
                                <span>⏱</span>
                                <span className="font-mono">{formatTime(timeRemaining)} remaining</span>
                            </div>
                        )}
                        {tokenType === 'limited' && (
                            <div className="w-full bg-surface-3/50 rounded-full h-1.5">
                                <div className="h-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all" style={{ width: `${Math.min(100, costUsed * 100)}%` }} />
                            </div>
                        )}
                    </div>
                )}

                {/* Bottom */}
                <div className="p-3 space-y-1 border-t border-white/[0.06]">
                    <Link href="/dashboard" className="neuro-sidebar-link text-voicex-400/70 hover:text-voicex-400">
                        <span className="text-base flex-shrink-0 w-6 text-center">↔️</span>
                        {!collapsed && <span>Switch to VoiceX</span>}
                    </Link>
                    <button onClick={handleLogout} className="neuro-sidebar-link w-full text-accent-red/60 hover:text-accent-red">
                        <span className="text-base flex-shrink-0 w-6 text-center">🔒</span>
                        {!collapsed && <span>Lock Platform</span>}
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto" style={{ background: '#080810' }}>
                <div className="max-w-7xl mx-auto p-6">
                    {children}
                </div>
            </main>
        </div>
    );
}
