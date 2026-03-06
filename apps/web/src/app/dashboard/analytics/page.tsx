'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function AnalyticsPage() {
    const [callMetrics, setCallMetrics] = useState<any>(null);
    const [costData, setCostData] = useState<any>(null);
    const [agentData, setAgentData] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [timeRange, setTimeRange] = useState('7d');

    useEffect(() => {
        Promise.all([
            api.getCallAnalytics(),
            api.getCostAnalytics(),
            api.getAgentAnalytics(),
        ]).then(([calls, costs, agents]) => {
            setCallMetrics(calls.data);
            setCostData(costs.data);
            setAgentData(agents.data || []);
        }).catch(console.error).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="animate-pulse space-y-4"><div className="h-8 w-48 bg-surface-3 rounded-lg" /><div className="h-64 bg-surface-2 rounded-xl" /></div>;

    const summary = callMetrics?.summary || {};
    const breakdown = costData?.breakdown || {};
    const daily = callMetrics?.daily || [];

    // Generate chart bars for call volume
    const maxCalls = Math.max(...daily.map((x: any) => x.calls || 0), 1);

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Analytics</h1>
                    <p className="text-white/40 text-sm mt-1">Performance metrics, latency tracking, and cost analysis</p>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-full bg-surface-1 border border-white/[0.06]">
                    {['24h', '7d', '30d', '90d'].map(r => (
                        <button key={r} onClick={() => setTimeRange(r)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${timeRange === r
                                ? 'bg-voicex-500/15 text-voicex-400 border border-voicex-500/20'
                                : 'text-white/40 hover:text-white/60'
                                }`}>
                            {r}
                        </button>
                    ))}
                </div>
            </div>

            {/* Key Performance Indicators */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <KPICard label="Avg Latency" value={`${summary.avgLatencyMs || 0}ms`}
                    status={Number(summary.avgLatencyMs) < 700 ? 'good' : 'warning'}
                    target="< 700ms" icon="⚡" />
                <KPICard label="Success Rate" value={`${summary.successRate || 0}%`}
                    status={Number(summary.successRate) >= 95 ? 'good' : Number(summary.successRate) >= 80 ? 'warning' : 'bad'}
                    target="≥ 95%" icon="✅" />
                <KPICard label="Total Cost" value={`$${summary.totalCostUsd || '0.00'}`}
                    status="neutral" target="—" icon="💰" />
                <KPICard label="Total Calls" value={summary.totalCalls || 0}
                    status="neutral" target="—" icon="📞" />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Call Volume Bar Chart */}
                <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Call Volume</h3>
                        <span className="text-[10px] text-white/30">{daily.length} data points</span>
                    </div>
                    <div className="h-48 flex items-end gap-1.5">
                        {daily.slice(-14).map((d: any, i: number) => {
                            const pct = (d.calls / maxCalls) * 100;
                            return (
                                <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
                                    <span className="text-[9px] text-white/30 opacity-0 group-hover:opacity-100 transition-opacity">{d.calls}</span>
                                    <div className="w-full rounded-t-md relative overflow-hidden cursor-pointer transition-all group-hover:brightness-125"
                                        style={{ height: `${Math.max(pct, 4)}%` }}>
                                        <div className="absolute inset-0 bg-gradient-to-t from-voicex-600/90 to-voicex-400/50 rounded-t-md" />
                                    </div>
                                    <span className="text-[8px] text-white/20">{d.date?.slice(5)}</span>
                                </div>
                            );
                        })}
                        {daily.length === 0 && (
                            <div className="flex-1 flex items-center justify-center text-white/15 text-sm">No data for this period</div>
                        )}
                    </div>
                </div>

                {/* Cost Breakdown Donut */}
                <div className="glass-card p-6">
                    <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Cost Breakdown</h3>
                    <div className="grid grid-cols-2 gap-3">
                        {Object.entries(breakdown).map(([key, val]: [string, any]) => {
                            const labels: Record<string, { label: string; color: string; icon: string }> = {
                                stt_seconds: { label: 'Speech-to-Text', color: 'from-blue-500/20 to-blue-600/10', icon: '🎤' },
                                llm_tokens: { label: 'Language Model', color: 'from-purple-500/20 to-purple-600/10', icon: '🧠' },
                                tts_chars: { label: 'Text-to-Speech', color: 'from-amber-500/20 to-amber-600/10', icon: '🔊' },
                                call_minutes: { label: 'Telephony', color: 'from-green-500/20 to-green-600/10', icon: '📞' },
                            };
                            const info = labels[key] || { label: key, color: 'from-gray-500/20 to-gray-600/10', icon: '📊' };
                            return (
                                <div key={key} className={`p-4 rounded-xl bg-gradient-to-br ${info.color} border border-white/[0.04] hover:border-white/[0.08] transition-colors`}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="text-base">{info.icon}</span>
                                        <span className="text-xs font-medium text-white/60">{info.label}</span>
                                    </div>
                                    <span className="text-xl font-bold block">${val.cost?.toFixed(4) || '0.00'}</span>
                                    <span className="text-[10px] text-white/25">{val.quantity?.toFixed(1) || 0} units</span>
                                </div>
                            );
                        })}
                        {Object.keys(breakdown).length === 0 && (
                            <div className="col-span-2 text-center text-white/15 text-sm py-8">No cost data available</div>
                        )}
                    </div>
                </div>
            </div>

            {/* Latency Heatmap */}
            <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Latency Performance</h3>
                <div className="grid grid-cols-4 gap-4">
                    <div className="text-center p-4 bg-surface-3/50 rounded-xl border border-white/[0.04]">
                        <span className="text-xs text-white/40 block mb-1">p50 Latency</span>
                        <span className={`text-2xl font-bold ${Number(summary.avgLatencyMs) < 500 ? 'text-accent-green' : 'text-accent-amber'}`}>
                            {summary.avgLatencyMs || 0}ms
                        </span>
                    </div>
                    <div className="text-center p-4 bg-surface-3/50 rounded-xl border border-white/[0.04]">
                        <span className="text-xs text-white/40 block mb-1">Target</span>
                        <span className="text-2xl font-bold text-white/40">700ms</span>
                    </div>
                    <div className="text-center p-4 bg-surface-3/50 rounded-xl border border-white/[0.04]">
                        <span className="text-xs text-white/40 block mb-1">Success Rate</span>
                        <span className="text-2xl font-bold text-accent-green">{summary.successRate || 0}%</span>
                    </div>
                    <div className="text-center p-4 bg-surface-3/50 rounded-xl border border-white/[0.04]">
                        <span className="text-xs text-white/40 block mb-1">Avg Duration</span>
                        <span className="text-2xl font-bold">{summary.avgDurationSeconds || 0}s</span>
                    </div>
                </div>
            </div>

            {/* Agent Performance Table */}
            <div className="glass-card overflow-hidden">
                <div className="p-4 border-b border-white/[0.06]">
                    <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Agent Performance</h3>
                </div>
                <table className="w-full">
                    <thead><tr className="border-b border-white/[0.06]">
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Agent</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Calls</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Success</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Avg Duration</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Avg Latency</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Cost</th>
                    </tr></thead>
                    <tbody>
                        {agentData.map((a: any) => (
                            <tr key={a.id} className="table-row">
                                <td className="px-4 py-3 text-sm font-medium">{a.name}</td>
                                <td className="px-4 py-3 text-sm">{a.totalCalls}</td>
                                <td className="px-4 py-3"><span className="badge-green">{a.successRate}%</span></td>
                                <td className="px-4 py-3 text-sm text-white/50">{a.avgDurationSeconds}s</td>
                                <td className="px-4 py-3 text-sm text-white/50">{a.avgLatencyMs}ms</td>
                                <td className="px-4 py-3 text-sm text-accent-green">${a.totalCostUsd}</td>
                            </tr>
                        ))}
                        {agentData.length === 0 && (
                            <tr><td colSpan={6} className="px-4 py-8 text-center text-white/20 text-sm">No agent data yet</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function KPICard({ label, value, status, target, icon }: {
    label: string; value: string | number; status: 'good' | 'warning' | 'bad' | 'neutral'; target: string; icon: string;
}) {
    const colors = {
        good: 'border-accent-green/20 bg-accent-green/5',
        warning: 'border-accent-amber/20 bg-accent-amber/5',
        bad: 'border-accent-red/20 bg-accent-red/5',
        neutral: 'border-white/[0.06] bg-surface-2',
    };
    const textColors = {
        good: 'text-accent-green',
        warning: 'text-accent-amber',
        bad: 'text-accent-red',
        neutral: 'text-white',
    };
    return (
        <div className={`p-4 rounded-xl border ${colors[status]} transition-all`}>
            <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-white/40 uppercase tracking-wider font-medium">{label}</span>
                <span className="text-base">{icon}</span>
            </div>
            <span className={`text-2xl font-bold ${textColors[status]}`}>{value}</span>
            <div className="flex items-center gap-1 mt-1">
                <span className="text-[10px] text-white/25">Target: {target}</span>
            </div>
        </div>
    );
}
