'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function CallsPage() {
    const [calls, setCalls] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedCall, setSelectedCall] = useState<any>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [filter, setFilter] = useState({ status: '', direction: '' });

    useEffect(() => {
        const params: Record<string, string> = { limit: '30' };
        if (filter.status) params.status = filter.status;
        if (filter.direction) params.direction = filter.direction;
        api.getCalls(params).then(res => setCalls(res.data || [])).catch(console.error).finally(() => setLoading(false));
    }, [filter]);

    const viewDetail = async (id: string) => {
        setDetailLoading(true);
        try {
            const res = await api.getCall(id);
            setSelectedCall(res.data);
        } catch (err) { console.error(err); }
        finally { setDetailLoading(false); }
    };

    const statusColors: Record<string, string> = {
        completed: 'badge-green', failed: 'badge-red', 'in-progress': 'badge-amber',
        initiated: 'badge-blue', ringing: 'badge-amber',
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold">Call Logs</h1>
                <p className="text-white/40 text-sm mt-1">View and analyze all voice AI calls</p>
            </div>

            {/* Filters */}
            <div className="flex gap-3">
                <select className="input-field w-40" value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value })}>
                    <option value="">All Statuses</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                    <option value="in-progress">In Progress</option>
                </select>
                <select className="input-field w-40" value={filter.direction} onChange={e => setFilter({ ...filter, direction: e.target.value })}>
                    <option value="">All Directions</option>
                    <option value="inbound">Inbound</option>
                    <option value="outbound">Outbound</option>
                    <option value="web">Web</option>
                </select>
            </div>

            {/* Calls Table */}
            <div className="glass-card overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-white/[0.06]">
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">Status</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">Agent</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">Direction</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">From / To</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">Duration</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">Latency</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">Cost</th>
                            <th className="text-left px-4 py-3 text-xs font-semibold text-white/40 uppercase tracking-wider">Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {calls.map((call: any) => (
                            <tr key={call.id} className="table-row cursor-pointer" onClick={() => viewDetail(call.id)}>
                                <td className="px-4 py-3"><span className={statusColors[call.status] || 'badge'}>{call.status}</span></td>
                                <td className="px-4 py-3 text-sm">{call.agent?.name || '—'}</td>
                                <td className="px-4 py-3 text-sm text-white/50">{call.direction}</td>
                                <td className="px-4 py-3 text-xs font-mono text-white/40">{call.fromNumber || '—'} → {call.toNumber || '—'}</td>
                                <td className="px-4 py-3 text-sm">{call.durationSeconds ? `${Math.floor(call.durationSeconds / 60)}:${String(call.durationSeconds % 60).padStart(2, '0')}` : '—'}</td>
                                <td className="px-4 py-3 text-sm">{call.latencyP50Ms ? `${call.latencyP50Ms}ms` : '—'}</td>
                                <td className="px-4 py-3 text-sm text-accent-green">${call.totalCostUsd?.toFixed(2) || '0.00'}</td>
                                <td className="px-4 py-3 text-xs text-white/30">{new Date(call.startedAt).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {calls.length === 0 && !loading && (
                    <div className="p-12 text-center text-white/20">No calls found</div>
                )}
            </div>

            {/* Call Detail Drawer */}
            {selectedCall && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex justify-end" onClick={() => setSelectedCall(null)}>
                    <div className="w-full max-w-xl bg-surface-1 border-l border-white/[0.06] h-full overflow-y-auto animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-white/[0.06] flex items-center justify-between sticky top-0 bg-surface-1 z-10">
                            <div>
                                <h2 className="text-lg font-bold">Call Detail</h2>
                                <p className="text-xs text-white/30 font-mono mt-1">{selectedCall.id}</p>
                            </div>
                            <button onClick={() => setSelectedCall(null)} className="btn-ghost">✕</button>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Overview */}
                            <div className="grid grid-cols-2 gap-4">
                                <div><span className="text-xs text-white/40 block">Status</span><span className={`${statusColors[selectedCall.status]} mt-1 inline-block`}>{selectedCall.status}</span></div>
                                <div><span className="text-xs text-white/40 block">Direction</span><span className="text-sm mt-1 block">{selectedCall.direction}</span></div>
                                <div><span className="text-xs text-white/40 block">Duration</span><span className="text-sm mt-1 block">{selectedCall.durationSeconds}s</span></div>
                                <div><span className="text-xs text-white/40 block">Cost</span><span className="text-sm mt-1 block text-accent-green">${selectedCall.totalCostUsd?.toFixed(4)}</span></div>
                                <div><span className="text-xs text-white/40 block">Latency (p50)</span><span className="text-sm mt-1 block">{selectedCall.latencyP50Ms}ms</span></div>
                                <div><span className="text-xs text-white/40 block">Latency (p95)</span><span className="text-sm mt-1 block">{selectedCall.latencyP95Ms}ms</span></div>
                            </div>

                            {/* Transcript */}
                            <div>
                                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-3">Transcript</h3>
                                <div className="space-y-3">
                                    {(selectedCall.transcripts || []).map((seg: any, i: number) => (
                                        <div key={i} className={`flex ${seg.role === 'assistant' ? 'justify-start' : 'justify-end'}`}>
                                            <div className={`max-w-[80%] p-3 rounded-xl text-sm ${seg.role === 'assistant'
                                                    ? 'bg-surface-3 text-white/80 rounded-tl-sm'
                                                    : 'bg-brand-600/20 text-white/90 rounded-tr-sm'
                                                }`}>
                                                <div className="text-xs text-white/30 mb-1 font-medium">{seg.role === 'assistant' ? '🤖 Agent' : '👤 Caller'}</div>
                                                {seg.content}
                                            </div>
                                        </div>
                                    ))}
                                    {(!selectedCall.transcripts || selectedCall.transcripts.length === 0) && (
                                        <p className="text-white/20 text-sm text-center py-4">No transcript available</p>
                                    )}
                                </div>
                            </div>

                            {/* Tool Calls */}
                            {selectedCall.toolCalls?.length > 0 && (
                                <div>
                                    <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-3">Tool Calls</h3>
                                    {selectedCall.toolCalls.map((tc: any, i: number) => (
                                        <div key={i} className="bg-surface-3 p-3 rounded-lg mb-2 text-sm">
                                            <div className="flex items-center justify-between mb-1">
                                                <span className="font-medium">{tc.toolName}</span>
                                                <span className="text-xs text-white/30">{tc.latencyMs}ms</span>
                                            </div>
                                            <pre className="text-xs text-white/40 overflow-x-auto">{JSON.stringify(JSON.parse(tc.input || '{}'), null, 2)}</pre>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
