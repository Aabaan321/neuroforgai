'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface WsEvent {
    type: string;
    agent: string;
    caller?: string;
    text?: string;
    duration?: string;
    status?: string;
    time: string;
}

// Simulated live events for WebSocket panel demo
const DEMO_EVENTS: WsEvent[] = [
    { type: 'call.started', agent: 'VoiceX Agent', caller: '+1 (415) 555-0123', time: '2s ago' },
    { type: 'transcript', agent: 'VoiceX Agent', text: '"Hello, how can I help you today?"', time: '5s ago' },
    { type: 'call.ended', agent: 'VoiceX Agent', duration: '2:34', time: '1m ago' },
    { type: 'agent.ready', agent: 'VoiceX Agent', status: 'Online', time: '3m ago' },
];

export default function DashboardHome() {
    const [analytics, setAnalytics] = useState<any>(null);
    const [recentCalls, setRecentCalls] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [wsEvents, setWsEvents] = useState<WsEvent[]>(DEMO_EVENTS);
    const [wsConnected, setWsConnected] = useState(true);

    useEffect(() => {
        Promise.all([
            api.getCallAnalytics(),
            api.getCalls({ limit: '8' }),
        ]).then(([analyticsRes, callsRes]) => {
            setAnalytics(analyticsRes.data);
            setRecentCalls(callsRes.data || []);
        }).catch(console.error).finally(() => setLoading(false));
    }, []);

    // Simulate live WebSocket events
    useEffect(() => {
        const interval = setInterval(() => {
            const types = ['call.started', 'transcript', 'call.ended', 'agent.heartbeat'];
            const agents = ['VoiceX Agent'];
            const newEvent = {
                type: types[Math.floor(Math.random() * types.length)],
                agent: agents[0],
                text: types[0] === 'transcript' ? '"Processing your request..."' : undefined,
                caller: '+1 (555) ' + String(Math.floor(Math.random() * 9000) + 1000),
                duration: Math.floor(Math.random() * 5) + ':' + String(Math.floor(Math.random() * 60)).padStart(2, '0'),
                status: 'Active',
                time: 'Just now',
            };
            setWsEvents(prev => [newEvent, ...prev].slice(0, 8));
        }, 8000);
        return () => clearInterval(interval);
    }, []);

    if (loading) {
        return <div className="animate-pulse space-y-4">
            <div className="h-8 w-48 bg-surface-3 rounded-lg" />
            <div className="grid grid-cols-4 gap-4">{[...Array(4)].map((_, i) => <div key={i} className="h-28 bg-surface-2 rounded-xl" />)}</div>
        </div>;
    }

    const summary = analytics?.summary || {};

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Dashboard</h1>
                    <p className="text-white/40 text-sm mt-1">Real-time overview of your VoiceX platform</p>
                </div>
                <div className="flex items-center gap-2">
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium ${wsConnected ? 'bg-accent-green/10 text-accent-green border border-accent-green/20' : 'bg-accent-red/10 text-accent-red border border-accent-red/20'}`}>
                        <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-accent-green animate-pulse-glow' : 'bg-accent-red'}`} />
                        {wsConnected ? 'Live' : 'Disconnected'}
                    </div>
                </div>
            </div>

            {/* Top Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Calls" value={summary.totalCalls || 0} icon="📞" color="brand" />
                <MetricCard label="Avg Duration" value={`${summary.avgDurationSeconds || 0}s`} icon="⏱️" color="cyan" />
                <MetricCard label="Avg Latency" value={`${summary.avgLatencyMs || 0}ms`} icon="⚡" color="amber"
                    subtitle={Number(summary.avgLatencyMs) < 700 ? '✓ Under 700ms target' : '⚠ Above target'} />
                <MetricCard label="Total Cost" value={`$${summary.totalCostUsd || '0.00'}`} icon="💰" color="green" />
            </div>

            {/* Secondary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="metric-card">
                    <span className="text-xs text-white/40 uppercase tracking-wider font-medium">Success Rate</span>
                    <div className="flex items-end gap-2">
                        <span className="text-2xl font-bold text-accent-green">{summary.successRate || 0}%</span>
                        <span className="text-xs text-white/30 mb-1">{summary.completedCalls || 0} completed</span>
                    </div>
                    <div className="w-full h-1.5 bg-surface-4 rounded-full mt-1 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-accent-green to-emerald-400 rounded-full transition-all duration-1000"
                            style={{ width: `${summary.successRate || 0}%` }} />
                    </div>
                </div>
                <div className="metric-card">
                    <span className="text-xs text-white/40 uppercase tracking-wider font-medium">Failed Calls</span>
                    <span className="text-2xl font-bold text-accent-red">{summary.failedCalls || 0}</span>
                    <span className="text-xs text-white/30">from {summary.totalCalls || 0} total</span>
                </div>
                <div className="metric-card">
                    <span className="text-xs text-white/40 uppercase tracking-wider font-medium">Active Now</span>
                    <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full bg-accent-green animate-pulse-glow" />
                        <span className="text-2xl font-bold">0</span>
                    </div>
                    <span className="text-xs text-white/30">concurrent calls</span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Live WebSocket Panel */}
                <div className="glass-card overflow-hidden">
                    <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Live Events</h3>
                            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-voicex-500/10 border border-voicex-500/20">
                                <div className="w-1.5 h-1.5 rounded-full bg-voicex-400 animate-pulse" />
                                <span className="text-[9px] text-voicex-400 font-medium">WebSocket</span>
                            </div>
                        </div>
                    </div>
                    <div className="divide-y divide-white/[0.04] max-h-80 overflow-y-auto">
                        {wsEvents.map((evt, i) => (
                            <div key={i} className="px-4 py-2.5 flex items-center gap-3 hover:bg-surface-3/30 transition-colors">
                                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs flex-shrink-0 ${evt.type === 'call.started' ? 'bg-accent-green/10 text-accent-green' :
                                    evt.type === 'call.ended' ? 'bg-accent-red/10 text-accent-red' :
                                        evt.type === 'transcript' ? 'bg-brand-500/10 text-brand-400' :
                                            'bg-voicex-500/10 text-voicex-400'
                                    }`}>
                                    {evt.type === 'call.started' ? '📞' :
                                        evt.type === 'call.ended' ? '✕' :
                                            evt.type === 'transcript' ? '💬' : '💓'}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-medium text-white/70">{evt.type}</span>
                                        <span className="text-[10px] text-white/25">{evt.agent}</span>
                                    </div>
                                    <span className="text-[10px] text-white/30 truncate block">
                                        {evt.type === 'call.started' ? `From ${evt.caller}` :
                                            evt.type === 'call.ended' ? `Duration: ${evt.duration}` :
                                                evt.type === 'transcript' ? evt.text :
                                                    `Status: ${evt.status}`}
                                    </span>
                                </div>
                                <span className="text-[10px] text-white/20 flex-shrink-0">{evt.time}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Call Volume Chart */}
                <div className="glass-card p-6">
                    <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Call Volume (Last 7 Days)</h3>
                    <div className="h-48 flex items-end gap-2">
                        {(analytics?.daily || []).slice(-7).map((d: any, i: number) => {
                            const maxCalls = Math.max(...(analytics?.daily || []).map((x: any) => x.calls), 1);
                            const height = (d.calls / maxCalls) * 100;
                            return (
                                <div key={i} className="flex-1 flex flex-col items-center gap-2">
                                    <span className="text-[10px] text-white/40">{d.calls}</span>
                                    <div className="w-full bg-surface-3 rounded-t-md relative overflow-hidden" style={{ height: `${Math.max(height, 4)}%` }}>
                                        <div className="absolute inset-0 bg-gradient-to-t from-voicex-600/80 to-voicex-400/40 rounded-t-md" />
                                    </div>
                                    <span className="text-[10px] text-white/30">{d.date?.split('-').slice(1).join('/')}</span>
                                </div>
                            );
                        })}
                        {(!analytics?.daily || analytics.daily.length === 0) && (
                            <div className="flex-1 flex items-center justify-center text-white/20 text-sm">No data yet</div>
                        )}
                    </div>
                </div>
            </div>

            {/* Recent Calls */}
            <div className="glass-card overflow-hidden">
                <div className="p-4 border-b border-white/[0.06] flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Recent Calls</h3>
                    <a href="/dashboard/calls" className="text-xs text-brand-400 hover:text-brand-300 transition-colors">View All →</a>
                </div>
                <div className="divide-y divide-white/[0.04]">
                    {recentCalls.map((call: any) => (
                        <div key={call.id} className="px-4 py-3 flex items-center gap-4 hover:bg-surface-3/50 transition-colors">
                            <div className={`w-2 h-2 rounded-full ${call.status === 'completed' ? 'bg-accent-green' : call.status === 'failed' ? 'bg-accent-red' : 'bg-accent-amber'}`} />
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium">{call.agent?.name || 'VoiceX Agent'}</span>
                                    <span className="text-xs px-1.5 py-0.5 rounded bg-surface-4 text-white/40">{call.direction}</span>
                                </div>
                                <span className="text-xs text-white/30">{call.fromNumber || 'N/A'} → {call.toNumber || 'N/A'}</span>
                            </div>
                            <span className="text-xs text-white/40">{call.durationSeconds ? `${Math.floor(call.durationSeconds / 60)}:${String(call.durationSeconds % 60).padStart(2, '0')}` : '—'}</span>
                            <span className="text-xs text-white/30">{new Date(call.startedAt).toLocaleDateString()}</span>
                        </div>
                    ))}
                    {recentCalls.length === 0 && (
                        <div className="px-4 py-8 text-center text-white/20 text-sm">No calls yet. Test your VoiceX Agent to get started!</div>
                    )}
                </div>
            </div>
        </div>
    );
}

function MetricCard({ label, value, icon, color, subtitle }: {
    label: string; value: string | number; icon: string; color: string; subtitle?: string;
}) {
    const gradients: Record<string, string> = {
        brand: 'from-brand-500/10 to-brand-600/5',
        green: 'from-accent-green/10 to-emerald-600/5',
        amber: 'from-accent-amber/10 to-orange-600/5',
        cyan: 'from-cyan-500/10 to-sky-600/5',
    };
    return (
        <div className={`metric-card bg-gradient-to-br ${gradients[color] || gradients.brand} border border-white/[0.04]`}>
            <div className="flex items-center justify-between">
                <span className="text-xs text-white/40 uppercase tracking-wider font-medium">{label}</span>
                <span className="text-lg">{icon}</span>
            </div>
            <span className="text-3xl font-bold mt-1">{value}</span>
            {subtitle && <span className="text-xs text-white/30 mt-1">{subtitle}</span>}
        </div>
    );
}
