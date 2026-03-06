'use client';
import { useState, useEffect } from 'react';
import { forgeModelManager, PROVIDERS, ModelProvider } from '@/lib/forge-models';

interface KeyModalProps {
    onClose: () => void;
}

export default function KeyModal({ onClose }: KeyModalProps) {
    const [keys, setKeys] = useState<Record<string, string>>({});
    const [testing, setTesting] = useState<string | null>(null);
    const [status, setStatus] = useState<Record<string, 'success' | 'error' | null>>({});

    useEffect(() => {
        // Load existing keys
        const config = forgeModelManager.getConfig();
        setKeys(config.apiKeys || {});
    }, []);

    const handleSave = (providerId: string, value: string) => {
        const newKeys = { ...keys, [providerId]: value };
        setKeys(newKeys);
        forgeModelManager.setApiKey(providerId, value);
        // Reset status for this provider
        setStatus(prev => ({ ...prev, [providerId]: null }));
    };

    const handleTest = async (provider: ModelProvider) => {
        const key = keys[provider.id];
        if (!key) return;

        setTesting(provider.id);

        try {
            // Note: The testConnection method in forgeModelManager makes an actual API call.
            // If it succeeds, the key is valid.
            const result = await forgeModelManager.testConnection(provider.id, key);

            setStatus(prev => ({
                ...prev,
                [provider.id]: result.success ? 'success' : 'error'
            }));
        } catch (err) {
            setStatus(prev => ({
                ...prev,
                [provider.id]: 'error'
            }));
        } finally {
            setTesting(null);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in p-4">
            <div className="bg-[#050508] border border-white/[0.1] rounded-2xl p-8 max-w-2xl w-full shadow-[0_0_50px_rgba(255,107,43,0.1)] relative max-h-[90vh] flex flex-col">
                <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-2 text-white/40 hover:text-white transition-colors z-10">
                    ×
                </button>

                <div className="mb-6 shrink-0">
                    <h2 className="text-2xl font-bold font-heading mb-2 flex items-center gap-3">
                        <span className="text-forge-500">🔑</span> Provider API Keys
                    </h2>
                    <p className="text-white/40 max-w-lg">
                        ForgeStudio runs locally in your browser. Your API keys are stored securely in <code className="bg-surface-3 px-1 rounded">localStorage</code> and are sent directly from your browser to the AI providers. We do not store them on our servers.
                    </p>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 space-y-4 no-scrollbar">
                    {PROVIDERS.map(provider => {
                        const hasKey = !!keys[provider.id];
                        const currentStatus = status[provider.id];
                        const isTesting = testing === provider.id;

                        return (
                            <div key={provider.id} className={`p-4 rounded-xl border transition-colors ${hasKey ? 'bg-forge-500/5 border-forge-500/30' : 'bg-surface-1/50 border-white/[0.04]'}`}>
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                        <span className="text-2xl">{provider.icon}</span>
                                        <h3 className="font-bold text-white text-lg">{provider.name}</h3>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {currentStatus === 'success' && <span className="text-xs text-green-400 bg-green-400/10 px-2 py-1 rounded border border-green-400/20">Verified ✓</span>}
                                        {currentStatus === 'error' && <span className="text-xs text-red-400 bg-red-400/10 px-2 py-1 rounded border border-red-400/20">Invalid Key ✕</span>}
                                    </div>
                                </div>

                                <div className="flex gap-2">
                                    <input
                                        type="password"
                                        value={keys[provider.id] || ''}
                                        onChange={(e) => handleSave(provider.id, e.target.value)}
                                        placeholder={`Enter ${provider.name} API Key`}
                                        className="flex-1 bg-[#050508] border border-white/[0.1] rounded-lg px-4 py-2 text-sm text-white focus:border-forge-500/50 focus:ring-1 focus:ring-forge-500/20 outline-none transition-all placeholder:text-white/20"
                                    />
                                    <button
                                        onClick={() => handleTest(provider)}
                                        disabled={!hasKey || isTesting}
                                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all border ${hasKey ? 'bg-surface-2 hover:bg-surface-3 text-white border-white/[0.1]' : 'bg-surface-1 text-white/20 border-white/[0.04] cursor-not-allowed'} ${isTesting ? 'animate-pulse opacity-70' : ''}`}
                                    >
                                        {isTesting ? 'Testing...' : 'Test'}
                                    </button>
                                </div>
                                <div className="mt-2 text-[10px] text-white/30 text-right">
                                    Get key from: <a href={`https://google.com/search?q=${provider.name}+API+Key`} target="_blank" rel="noreferrer" className="text-forge-400 hover:underline">{provider.name} Dashboard</a>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="mt-6 pt-6 border-t border-white/[0.06] flex justify-between items-center shrink-0">
                    <p className="text-xs text-white/40">Keys are saved automatically as you type.</p>
                    <button onClick={onClose} className="btn-neuro" style={{ '--tw-bg-opacity': 1, backgroundColor: 'var(--tw-bg-opacity) #FF6B2B', borderColor: '#FF8E53', boxShadow: '0 0 15px rgba(255,107,43,0.3)' } as any}>
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
}
