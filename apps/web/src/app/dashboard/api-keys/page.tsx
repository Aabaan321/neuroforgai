'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export default function ApiKeysPage() {
    const [keys, setKeys] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newKey, setNewKey] = useState<string | null>(null);
    const [form, setForm] = useState({ name: '', permissions: 'all' });

    const load = () => {
        api.getApiKeys().then(res => setKeys(res.data || [])).catch(console.error).finally(() => setLoading(false));
    };
    useEffect(load, []);

    const handleCreate = async () => {
        try {
            const res = await api.createApiKey(form);
            setNewKey(res.data.key);
            setShowCreate(false);
            setForm({ name: '', permissions: 'all' });
            load();
        } catch (err) { console.error(err); }
    };

    const handleRevoke = async (id: string) => {
        if (!confirm('Revoke this API key?')) return;
        await api.revokeApiKey(id);
        load();
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">API Keys</h1>
                    <p className="text-white/40 text-sm mt-1">Manage your API keys for programmatic access</p>
                </div>
                <button onClick={() => setShowCreate(true)} className="btn-primary"><span>+</span> Generate Key</button>
            </div>

            {newKey && (
                <div className="glass-card p-4 border-accent-green/20 bg-accent-green/5 animate-slide-up">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-accent-green font-medium text-sm">🔑 New API Key Created</span>
                        <span className="text-xs text-accent-amber">Copy it now — it won't be shown again!</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <code className="flex-1 bg-surface-1 px-3 py-2 rounded text-xs font-mono text-white/80 select-all">{newKey}</code>
                        <button onClick={() => { navigator.clipboard.writeText(newKey); }} className="btn-secondary text-xs py-2">Copy</button>
                        <button onClick={() => setNewKey(null)} className="btn-ghost text-xs">Dismiss</button>
                    </div>
                </div>
            )}

            {showCreate && (
                <div className="glass-card p-6 animate-slide-up">
                    <h3 className="text-lg font-semibold mb-4">Generate New API Key</h3>
                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm text-white/50 mb-1">Key Name</label>
                            <input className="input-field" placeholder="Production Key" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm text-white/50 mb-1">Permissions</label>
                            <select className="input-field" value={form.permissions} onChange={e => setForm({ ...form, permissions: e.target.value })}>
                                <option value="all">Full Access</option><option value="read">Read Only</option><option value="write">Write Only</option>
                            </select>
                        </div>
                        <div className="flex items-end gap-2">
                            <button onClick={handleCreate} className="btn-primary" disabled={!form.name}>Generate</button>
                            <button onClick={() => setShowCreate(false)} className="btn-secondary">Cancel</button>
                        </div>
                    </div>
                </div>
            )}

            <div className="glass-card overflow-hidden">
                <table className="w-full">
                    <thead><tr className="border-b border-white/[0.06]">
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Name</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Key</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Permissions</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Last Used</th>
                        <th className="text-left px-4 py-3 text-xs text-white/40 uppercase">Created</th>
                        <th className="text-right px-4 py-3 text-xs text-white/40 uppercase">Actions</th>
                    </tr></thead>
                    <tbody>
                        {keys.map((key: any) => (
                            <tr key={key.id} className="table-row">
                                <td className="px-4 py-3 text-sm font-medium">{key.name}</td>
                                <td className="px-4 py-3 font-mono text-xs text-white/40">{key.maskedKey}</td>
                                <td className="px-4 py-3"><span className="badge bg-surface-4 text-white/50">{key.permissions}</span></td>
                                <td className="px-4 py-3 text-xs text-white/30">{key.lastUsedAt ? new Date(key.lastUsedAt).toLocaleString() : 'Never'}</td>
                                <td className="px-4 py-3 text-xs text-white/30">{new Date(key.createdAt).toLocaleDateString()}</td>
                                <td className="px-4 py-3 text-right">
                                    <button onClick={() => handleRevoke(key.id)} className="text-xs text-accent-red/60 hover:text-accent-red transition-colors">Revoke</button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {keys.length === 0 && !loading && <div className="p-12 text-center text-white/20">No API keys yet</div>}
            </div>
        </div>
    );
}
