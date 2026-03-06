'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function WebhooksPage() {
    const [webhooks, setWebhooks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ url: '', events: ['call.started', 'call.ended'] });

    const allEvents = ['call.started', 'call.ended', 'call.transferred', 'tool.called', 'transcript.updated', 'agent.updated'];

    const load = () => { api.getWebhooks().then(res => setWebhooks(res.data || [])).catch(console.error).finally(() => setLoading(false)); };
    useEffect(load, []);

    const toggleEvent = (event: string) => {
        setForm(f => ({
            ...f,
            events: f.events.includes(event) ? f.events.filter(e => e !== event) : [...f.events, event],
        }));
    };

    const handleCreate = async () => {
        try { await api.createWebhook(form); setShowCreate(false); load(); } catch (err) { console.error(err); }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this webhook?')) return;
        await api.deleteWebhook(id); load();
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Webhooks</h1>
                    <p className="text-white/40 text-sm mt-1">Receive real-time event notifications</p>
                </div>
                <button onClick={() => setShowCreate(true)} className="btn-primary"><span>+</span> Add Webhook</button>
            </div>

            {showCreate && (
                <div className="glass-card p-6 animate-slide-up">
                    <h3 className="text-lg font-semibold mb-4">Add Webhook</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm text-white/50 mb-1">Endpoint URL</label>
                            <input className="input-field" placeholder="https://your-server.com/webhook" value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm text-white/50 mb-2">Events</label>
                            <div className="flex flex-wrap gap-2">
                                {allEvents.map(event => (
                                    <button key={event} onClick={() => toggleEvent(event)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${form.events.includes(event) ? 'bg-brand-600/20 text-brand-400 border border-brand-500/30' : 'bg-surface-3 text-white/40 border border-white/[0.04]'}`}>
                                        {event}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button onClick={handleCreate} className="btn-primary" disabled={!form.url || form.events.length === 0}>Add Webhook</button>
                            <button onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
                        </div>
                    </div>
                </div>
            )}

            <div className="space-y-3">
                {webhooks.map((wh: any) => (
                    <div key={wh.id} className="glass-card p-4">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-3">
                                <div className={`w-2 h-2 rounded-full ${wh.active ? 'bg-accent-green' : 'bg-accent-red'}`} />
                                <span className="text-sm font-medium font-mono">{wh.url}</span>
                            </div>
                            <button onClick={() => handleDelete(wh.id)} className="text-xs text-accent-red/60 hover:text-accent-red">Delete</button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {(wh.events || []).map((e: string) => (
                                <span key={e} className="badge bg-surface-4 text-white/40">{e}</span>
                            ))}
                        </div>
                    </div>
                ))}
                {webhooks.length === 0 && !loading && <div className="glass-card p-12 text-center text-white/20">No webhooks configured</div>}
            </div>
        </div>
    );
}
