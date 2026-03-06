'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { tokenManager } from '@/lib/token-manager';

const FEATURE_LOCK_KEY = 'voicex_feature_lock';
const VALID_FEATURE_CODE = '7291038456';

// Pages that do NOT require the 10-digit feature lock
const UNLOCKED_PAGES = ['/dashboard', '/dashboard/agents'];

const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: '📊', locked: false },
    { href: '/dashboard/agents', label: 'Agents', icon: '🤖', locked: false },
    { href: '/dashboard/calls', label: 'Call Logs', icon: '📞', locked: true },
    { href: '/dashboard/analytics', label: 'Analytics', icon: '📈', locked: true },
    { href: '/dashboard/phone-numbers', label: 'Phone Numbers', icon: '📱', locked: true },
    { href: '/dashboard/api-keys', label: 'API Keys', icon: '🔑', locked: true },
    { href: '/dashboard/webhooks', label: 'Webhooks', icon: '🔗', locked: true },
    { href: '/dashboard/billing', label: 'Billing', icon: '💳', locked: true },
    { href: '/dashboard/settings', label: 'Settings', icon: '⚙️', locked: true },
];

function FeatureLockOverlay() {
    const [code, setCode] = useState('');
    const [error, setError] = useState('');

    const handleUnlock = () => {
        if (code === VALID_FEATURE_CODE) {
            localStorage.setItem(FEATURE_LOCK_KEY, code);
            window.location.reload();
        } else {
            setError('Invalid access code');
            setCode('');
        }
    };

    return (
        <div className="flex items-center justify-center h-[calc(100vh-120px)]">
            <div className="glass-card p-8 text-center max-w-md animate-fade-in">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-600/20 border border-amber-500/20 flex items-center justify-center text-3xl mx-auto mb-4">
                    🔐
                </div>
                <h3 className="text-lg font-bold mb-1">Premium Feature</h3>
                <p className="text-white/40 text-sm mb-6">This section requires a 10-digit access code.</p>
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
                        🔓 Unlock
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const router = useRouter();
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);
    const [activeCalls, setActiveCalls] = useState(0);
    const [featureUnlocked, setFeatureUnlocked] = useState(false);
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
            setFeatureUnlocked(localStorage.getItem(FEATURE_LOCK_KEY) === VALID_FEATURE_CODE);
            setTokenType(tokenManager.getActiveTokenType());
            refreshUsage();
        }
    }, [router]);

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

    // Determine if current page is locked
    const isPageLocked = !featureUnlocked && !UNLOCKED_PAGES.some(p =>
        pathname === p || (p === '/dashboard/agents' && pathname?.startsWith('/dashboard/agents'))
    );

    return (
        <div className="min-h-screen flex">
            {/* Sidebar */}
            <aside className={`${collapsed ? 'w-16' : 'w-60'} bg-surface-1 border-r border-white/[0.06] flex flex-col transition-all duration-300 flex-shrink-0`}>
                {/* Logo */}
                <div className="h-16 flex items-center gap-3 px-4 border-b border-white/[0.06]">
                    <div
                        className="w-8 h-8 rounded-lg bg-gradient-to-br from-voicex-500 to-voicex-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-lg shadow-voicex-500/20 cursor-pointer"
                        onClick={() => setCollapsed(!collapsed)}
                    >
                        V
                    </div>
                    {!collapsed && <span className="font-bold text-base">VoiceX</span>}
                </div>

                {/* Live Calls Badge */}
                {!collapsed && (
                    <div className="mx-3 mt-3 p-3 bg-gradient-to-r from-accent-green/5 to-transparent border border-accent-green/10 rounded-lg">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-accent-green animate-pulse-glow" />
                            <span className="text-xs font-medium text-accent-green">{activeCalls} Active Calls</span>
                        </div>
                    </div>
                )}

                {/* Nav */}
                <nav className="flex-1 p-3 space-y-1 overflow-y-auto mt-2">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname?.startsWith(item.href));
                        return (
                            <Link key={item.href} href={item.href}
                                className={isActive ? 'sidebar-link-active' : 'sidebar-link'}>
                                <span className="text-base flex-shrink-0">{item.icon}</span>
                                {!collapsed && (
                                    <span className="flex items-center gap-2">
                                        {item.label}
                                        {item.locked && !featureUnlocked && (
                                            <span className="text-[9px] opacity-40">🔒</span>
                                        )}
                                    </span>
                                )}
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
                <div className="p-3 border-t border-white/[0.06] space-y-1">
                    <Link href="/hub" className="sidebar-link text-neuro-400/70 hover:text-neuro-400">
                        <span>↔️</span>
                        {!collapsed && <span>Switch to NeuroforgAI</span>}
                    </Link>
                    <button onClick={handleLogout} className="sidebar-link w-full text-accent-red/70 hover:text-accent-red">
                        <span>🔒</span>
                        {!collapsed && <span>Lock Platform</span>}
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto">
                <div className="max-w-7xl mx-auto p-6">
                    {isPageLocked ? <FeatureLockOverlay /> : children}
                </div>
            </main>
        </div>
    );
}
