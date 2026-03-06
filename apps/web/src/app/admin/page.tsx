'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { tokenManager, TokenRecord } from '@/lib/token-manager';

export default function AdminPage() {
    const router = useRouter();
    const [tab, setTab] = useState<'dashboard' | 'keys' | 'generate'>('dashboard');
    const [tokens, setTokens] = useState<TokenRecord[]>([]);
    const [stats, setStats] = useState<any>(null);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');

    useEffect(() => {
        if (!tokenManager.isMasterKeyHolder()) {
            router.push('/select-platform');
            return;
        }
        refreshData();
    }, [router]);

    const refreshData = () => {
        setTokens(tokenManager.getAllTokens());
        setStats(tokenManager.getStats());
    };

    const handleRevoke = (key: string) => {
        if (!confirm(`Revoke key ${key}?`)) return;
        tokenManager.revokeToken(key);
        refreshData();
    };

    const handleGenerateStandard = () => {
        const key = tokenManager.generateNewStandardKey();
        alert(`New standard key: ${key}`);
        refreshData();
    };

    const handleGenerateLimited = () => {
        const key = tokenManager.generateNewLimitedKey();
        alert(`New limited key: ${key}`);
        refreshData();
    };

    const filteredTokens = tokens.filter(t => {
        if (filter !== 'all' && t.status !== filter && t.type !== filter) return false;
        if (search && !t.key.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
    });

    const statusColor: Record<string, string> = {
        unused: 'bg-white/5 text-white/40',
        active: 'bg-accent-green/10 text-accent-green',
        expired: 'bg-white/5 text-white/20',
        revoked: 'bg-accent-red/10 text-accent-red',
        exhausted: 'bg-accent-amber/10 text-accent-amber',
    };

    const tabs = [
        { id: 'dashboard' as const, label: 'Dashboard', icon: '📊' },
        { id: 'keys' as const, label: 'Key Management', icon: '🔑' },
        { id: 'generate' as const, label: 'Generate Keys', icon: '➕' },
    ];

    return (
        <div className="min-h-screen particle-grid" style={{ background: '#080810' }}>
            {/* Header */}
            <div className="border-b border-white/[0.06] bg-surface-0/80 backdrop-blur-xl sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold"
                            style={{ background: 'linear-gradient(135deg, #9333EA, #6C63FF)' }}>🛡️</div>
                        <div>
                            <h1 className="text-lg font-heading font-bold">Admin Panel</h1>
                            <p className="text-[10px] text-white/30">Master access · Token management</p>
                        </div>
                    </div>
                    <button onClick={() => router.push('/select-platform')} className="btn-ghost text-xs">← Back to Platform</button>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-6 py-8 relative z-10">
                {/* Tabs */}
                <div className="flex gap-2 mb-8">
                    {tabs.map(t => (
                        <button key={t.id} onClick={() => setTab(t.id)}
                            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${tab === t.id
                                ? 'bg-neuro-500/15 text-neuro-400 border border-neuro-500/20' : 'text-white/40 hover:text-white/60 bg-surface-2/50 border border-white/[0.04]'}`}>
                            <span>{t.icon}</span> {t.label}
                        </button>
                    ))}
                </div>

                {/* Dashboard Tab */}
                {tab === 'dashboard' && stats && (
                    <div className="space-y-6 animate-blur-in">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <StatCard label="Total Keys" value={stats.total} icon="🔑" color="neuro" />
                            <StatCard label="Active" value={stats.active} icon="✅" color="green" />
                            <StatCard label="Expired" value={stats.expired} icon="⏰" color="amber" />
                            <StatCard label="Revoked" value={stats.revoked} icon="🚫" color="red" />
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <StatCard label="Unused" value={stats.unused} icon="📦" color="neuro" />
                            <StatCard label="Total Usage" value={stats.totalUsage} icon="📈" color="green" />
                            <StatCard label="Cost Burned" value={`$${stats.totalCost.toFixed(2)}`} icon="💰" color="amber" />
                        </div>
                    </div>
                )}

                {/* Keys Tab */}
                {tab === 'keys' && (
                    <div className="space-y-4 animate-blur-in">
                        <div className="flex gap-3 items-center">
                            <input value={search} onChange={e => setSearch(e.target.value)} className="input-neuro text-xs flex-1 max-w-xs" placeholder="🔍 Search keys..." />
                            <select value={filter} onChange={e => setFilter(e.target.value)} className="input-neuro text-xs w-36">
                                <option value="all">All</option>
                                <option value="standard">Standard</option>
                                <option value="limited">Limited</option>
                                <option value="active">Active</option>
                                <option value="unused">Unused</option>
                                <option value="expired">Expired</option>
                                <option value="revoked">Revoked</option>
                            </select>
                            <button onClick={refreshData} className="btn-ghost text-xs">↻ Refresh</button>
                        </div>

                        <div className="glass-card-deep overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-white/[0.06] text-white/30 text-[10px] uppercase tracking-wider">
                                            <th className="text-left px-4 py-3">Key</th>
                                            <th className="text-left px-3 py-3">Type</th>
                                            <th className="text-left px-3 py-3">Status</th>
                                            <th className="text-left px-3 py-3">Usage</th>
                                            <th className="text-left px-3 py-3">Cost</th>
                                            <th className="text-right px-4 py-3">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredTokens.slice(0, 50).map(t => (
                                            <tr key={t.key} className="border-b border-white/[0.03] hover:bg-surface-3/30 transition-colors">
                                                <td className="px-4 py-2.5 font-mono text-white/70">{t.key}</td>
                                                <td className="px-3 py-2.5">
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${t.type === 'standard' ? 'bg-neuro-500/10 text-neuro-400' : 'bg-amber-500/10 text-amber-400'}`}>
                                                        {t.type}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${statusColor[t.status]}`}>
                                                        {t.status}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2.5 text-white/40">{t.usageCount}</td>
                                                <td className="px-3 py-2.5 text-white/40">${t.costUsed.toFixed(2)}</td>
                                                <td className="px-4 py-2.5 text-right">
                                                    {t.status !== 'revoked' && (
                                                        <button onClick={() => handleRevoke(t.key)}
                                                            className="text-[10px] text-accent-red/50 hover:text-accent-red transition-colors">
                                                            Revoke
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {filteredTokens.length > 50 && (
                                <div className="text-center py-3 text-[10px] text-white/20 border-t border-white/[0.04]">
                                    Showing 50 of {filteredTokens.length} keys
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Generate Tab */}
                {tab === 'generate' && (
                    <div className="max-w-lg space-y-6 animate-blur-in">
                        <div className="glass-card-deep p-6 space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-neuro-500/10 flex items-center justify-center text-lg">🔑</div>
                                <div><h3 className="text-sm font-semibold">Standard Key</h3><p className="text-[10px] text-white/30">1-hour access, full features</p></div>
                            </div>
                            <button onClick={handleGenerateStandard} className="btn-neuro w-full justify-center">Generate Standard Key</button>
                        </div>

                        <div className="glass-card-deep p-6 space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-lg">⏳</div>
                                <div><h3 className="text-sm font-semibold">Limited Key</h3><p className="text-[10px] text-white/30">$1 usage cap (~50 API calls)</p></div>
                            </div>
                            <button onClick={handleGenerateLimited} className="btn-neuro w-full justify-center" style={{ background: 'linear-gradient(135deg, #F59E0B, #D97706)' }}>
                                Generate Limited Key
                            </button>
                        </div>

                        <div className="text-xs text-white/20 p-4 border border-white/[0.04] rounded-xl">
                            <strong className="text-white/40">💡 Key info:</strong>
                            <ul className="mt-2 space-y-1 list-disc pl-4">
                                <li>Standard keys expire 1 hour after first use</li>
                                <li>Limited keys auto-disable at $1 (~50 API calls at $0.02/call)</li>
                                <li>Master key: <code className="bg-surface-3 px-1.5 py-0.5 rounded text-white/50">NFAI-MASTER-9X7K2M4P</code></li>
                                <li>Legacy 15-digit key still works as master</li>
                            </ul>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: string; color: string }) {
    const bgMap: Record<string, string> = {
        neuro: 'bg-neuro-500/10 border-neuro-500/15',
        green: 'bg-accent-green/10 border-accent-green/15',
        amber: 'bg-accent-amber/10 border-accent-amber/15',
        red: 'bg-accent-red/10 border-accent-red/15',
    };
    return (
        <div className={`glass-card-deep p-5 border ${bgMap[color] || bgMap.neuro}`}>
            <div className="flex items-center justify-between mb-3">
                <span className="text-xl">{icon}</span>
                <span className="text-[10px] text-white/20 uppercase tracking-wider">{label}</span>
            </div>
            <span className="text-2xl font-heading font-bold">{value}</span>
        </div>
    );
}
