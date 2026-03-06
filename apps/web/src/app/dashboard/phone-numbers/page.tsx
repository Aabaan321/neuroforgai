'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function PhoneNumbersPage() {
    const [numbers, setNumbers] = useState<any[]>([]);
    const [agents, setAgents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showConnect, setShowConnect] = useState(false);
    const [connectForm, setConnectForm] = useState({ number: '', agentId: '' });
    const [connecting, setConnecting] = useState(false);

    const load = () => {
        Promise.all([api.getPhoneNumbers(), api.getAgents()])
            .then(([nums, agts]) => { setNumbers(nums.data || []); setAgents(agts.data || []); })
            .catch(console.error).finally(() => setLoading(false));
    };
    useEffect(load, []);

    const handleConnect = async (e: React.FormEvent) => {
        e.preventDefault();
        setConnecting(true);
        try {
            await api.connectNumber({
                number: connectForm.number,
                agentId: connectForm.agentId || undefined
            });
            setShowConnect(false);
            setConnectForm({ number: '', agentId: '' });
            load();
        } catch (err: any) {
            alert(err.message || 'Failed to connect number');
        } finally {
            setConnecting(false);
        }
    };

    const handleAgentChange = async (numberId: string, newAgentId: string) => {
        try {
            // Optimistic update
            setNumbers(current => current.map(n => n.id === numberId ? { ...n, agentId: newAgentId, agent: agents.find(a => a.id === newAgentId) || null } : n));
            await api.updateNumber(numberId, { agentId: newAgentId || null });
        } catch (err) {
            console.error(err);
            load(); // reload on error
        }
    };

    const handleRelease = async (id: string) => {
        if (!confirm('Remove this number from your account?')) return;
        await api.releaseNumber(id);
        load();
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Phone Numbers</h1>
                    <p className="text-white/40 text-sm mt-1">Connect your Twilio numbers and link them to AI Agents</p>
                </div>
                <button onClick={() => setShowConnect(true)} className="btn-primary"><span>+</span> Add Twilio Number</button>
            </div>

            {showConnect && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowConnect(false)}>
                    <div className="glass-card w-full max-w-md p-6 animate-slide-up" onClick={e => e.stopPropagation()}>
                        <h3 className="text-lg font-semibold mb-4">Connect Twilio Number</h3>
                        <form onSubmit={handleConnect} className="space-y-4">
                            <div>
                                <label className="block text-sm text-white/50 mb-1">Phone Number</label>
                                <input className="input-field" required placeholder="+14155550123" value={connectForm.number} onChange={e => setConnectForm({ ...connectForm, number: e.target.value })} />
                            </div>
                            <div>
                                <label className="block text-sm text-white/50 mb-1">Assign to Agent (Optional)</label>
                                <select className="input-field" value={connectForm.agentId} onChange={e => setConnectForm({ ...connectForm, agentId: e.target.value })}>
                                    <option value="">-- Unassigned --</option>
                                    {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                </select>
                            </div>
                            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-white/[0.06]">
                                <button type="button" onClick={() => setShowConnect(false)} className="btn-secondary">Cancel</button>
                                <button type="submit" className="btn-primary" disabled={connecting}>{connecting ? 'Connecting...' : 'Connect Number'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className="glass-card overflow-hidden">
                <table className="w-full">
                    <thead><tr className="border-b border-white/[0.06]">
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Number</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Agent Assignment</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Added On</th>
                        <th className="text-right px-4 py-3 text-xs text-white/40 uppercase">Actions</th>
                    </tr></thead>
                    <tbody>
                        {numbers.map((num: any) => (
                            <tr key={num.id} className="table-row group">
                                <td className="px-4 py-3 font-mono text-sm font-medium">{num.number}</td>
                                <td className="px-4 py-3 text-sm">
                                    <select
                                        className="bg-transparent border border-white/[0.06] rounded px-2 py-1 text-sm focus:border-brand-500 outline-none w-48"
                                        value={num.agent?.id || ''}
                                        onChange={(e) => handleAgentChange(num.id, e.target.value)}
                                    >
                                        <option value="">-- Unassigned --</option>
                                        {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                    </select>
                                </td>
                                <td className="px-4 py-3 text-xs text-white/30">{new Date(num.provisionedAt).toLocaleDateString()}</td>
                                <td className="px-4 py-3 text-right">
                                    <button onClick={() => handleRelease(num.id)} className="text-xs text-accent-red/60 hover:text-accent-red transition-colors opacity-0 group-hover:opacity-100">Remove</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {numbers.length === 0 && !loading && (
                    <div className="p-12 text-center flex flex-col items-center">
                        <span className="text-4xl mb-3">📞</span>
                        <div className="text-white/40 mb-4 text-sm">No phone numbers connected yet</div>
                        <button onClick={() => setShowConnect(true)} className="btn-primary">Connect Twilio Number</button>
                    </div>
                )}
            </div>
        </div>
    );
}
