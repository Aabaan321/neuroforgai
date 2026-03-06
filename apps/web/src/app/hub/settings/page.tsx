'use client';
import { useState, useEffect } from 'react';
import { tokenManager } from '@/lib/token-manager';

interface APIKeys {
    openai: string;
    gemini: string;
    vapi: string;
    vapiAssistant: string;
    n8nChat: string;
    n8nImage: string;
    n8nAnalysis: string;
}

const defaultKeys: APIKeys = {
    openai: '',
    gemini: '',
    vapi: '',
    vapiAssistant: 'e1f53acf-d08d-47e9-9cfd-f6ad068b4fd9',
    n8nChat: '',
    n8nImage: '',
    n8nAnalysis: '',
};

export default function HubSettingsPage() {
    const [activeTab, setActiveTab] = useState<'general' | 'apikeys' | 'appearance' | 'danger'>('general');
    const [keys, setKeys] = useState<APIKeys>(defaultKeys);
    const [saved, setSaved] = useState(false);
    const [theme, setTheme] = useState('dark');
    const [animationsEnabled, setAnimationsEnabled] = useState(true);
    const [compactMode, setCompactMode] = useState(false);
    const [defaultBackend, setDefaultBackend] = useState('openai');

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('neuroforge_settings');
            if (stored) {
                try {
                    const parsed = JSON.parse(stored);
                    if (parsed.keys) setKeys(parsed.keys);
                    if (parsed.theme) setTheme(parsed.theme);
                    if (parsed.animationsEnabled !== undefined) setAnimationsEnabled(parsed.animationsEnabled);
                    if (parsed.compactMode !== undefined) setCompactMode(parsed.compactMode);
                    if (parsed.defaultBackend) setDefaultBackend(parsed.defaultBackend);
                } catch { }
            }
        }
    }, []);

    const saveSettings = () => {
        localStorage.setItem('neuroforge_settings', JSON.stringify({
            keys, theme, animationsEnabled, compactMode, defaultBackend,
        }));
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
    };

    const resetAllData = () => {
        if (!confirm('⚠️ This will clear ALL stored data including API keys, notebooks, and preferences. Continue?')) return;
        localStorage.clear();
        window.location.href = '/';
    };

    const maskKey = (key: string) => {
        if (!key || key.length < 8) return key;
        return key.slice(0, 6) + '••••••••' + key.slice(-4);
    };

    const tabs = [
        { id: 'general' as const, label: 'General', icon: '⚙️' },
        { id: 'apikeys' as const, label: 'API Keys', icon: '🔑' },
        { id: 'appearance' as const, label: 'Appearance', icon: '🎨' },
        { id: 'danger' as const, label: 'Danger Zone', icon: '⚠️' },
    ];

    return (
        <div className="animate-fade-in">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-heading font-bold">⚙️ Settings</h1>
                    <p className="text-white/40 text-sm mt-1">Configure your NeuroforgAI platform</p>
                </div>
                <button onClick={saveSettings} className={`btn-neuro transition-all ${saved ? 'bg-accent-green/20 border-accent-green/30 text-accent-green' : ''}`}>
                    {saved ? '✓ Saved' : '💾 Save Changes'}
                </button>
            </div>

            <div className="flex gap-6">
                {/* Sidebar Tabs */}
                <div className="w-48 flex-shrink-0 space-y-1">
                    {tabs.map(tab => (
                        <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${activeTab === tab.id
                                ? 'bg-neuro-500/15 text-neuro-400 border border-neuro-500/20'
                                : 'text-white/50 hover:text-white/70 hover:bg-surface-3/50'
                                }`}>
                            <span>{tab.icon}</span>
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="flex-1 space-y-4">
                    {/* General */}
                    {activeTab === 'general' && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="neuro-glass-card p-5 space-y-4">
                                <h3 className="text-sm font-semibold text-neuro-400">Default Configuration</h3>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">Default AI Backend</label>
                                    <select value={defaultBackend} onChange={e => setDefaultBackend(e.target.value)} className="input-neuro text-sm">
                                        <option value="openai">Primary (Recommended)</option>
                                        <option value="n8n">Workflow (Beta)</option>
                                        <option value="gemini">Secondary (Minor)</option>
                                    </select>
                                </div>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium">Compact Mode</p>
                                        <p className="text-xs text-white/30">Reduce padding and spacing</p>
                                    </div>
                                    <button onClick={() => setCompactMode(!compactMode)}
                                        className={`w-11 h-6 rounded-full transition-all relative ${compactMode ? 'bg-neuro-500' : 'bg-surface-4'}`}>
                                        <div className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-0.5 ${compactMode ? 'left-[22px]' : 'left-0.5'}`} />
                                    </button>
                                </div>
                            </div>

                            <div className="neuro-glass-card p-5 space-y-3">
                                <h3 className="text-sm font-semibold text-neuro-400">Platform Info</h3>
                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div className="bg-surface-3/50 rounded-lg p-3">
                                        <span className="text-white/30 block">Platform</span>
                                        <span className="font-medium">NeuroforgAI × VoiceX</span>
                                    </div>
                                    <div className="bg-surface-3/50 rounded-lg p-3">
                                        <span className="text-white/30 block">Version</span>
                                        <span className="font-medium">v2.0.0</span>
                                    </div>
                                    <div className="bg-surface-3/50 rounded-lg p-3">
                                        <span className="text-white/30 block">Voice Engine</span>
                                        <span className="font-medium">VoiceX v1</span>
                                    </div>
                                    <div className="bg-surface-3/50 rounded-lg p-3">
                                        <span className="text-white/30 block">Build</span>
                                        <span className="font-medium">Production</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* API Keys */}
                    {activeTab === 'apikeys' && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="neuro-glass-card p-5 space-y-4">
                                <h3 className="text-sm font-semibold text-neuro-400">🤖 Primary Model (Recommended)</h3>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">API Key</label>
                                    <input type="password" value={keys.openai} onChange={e => setKeys({ ...keys, openai: e.target.value })}
                                        className="input-neuro text-sm" placeholder="sk-..." />
                                    <p className="text-[10px] text-white/20 mt-1">Used for Chat, Image Gen (DALL-E), Image Analysis, STT, TTS, StudyForge</p>
                                </div>
                            </div>

                            <div className="neuro-glass-card p-5 space-y-4">
                                <h3 className="text-sm font-semibold text-neuro-400">✨ Secondary Model (Minor)</h3>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">API Key</label>
                                    <input type="password" value={keys.gemini} onChange={e => setKeys({ ...keys, gemini: e.target.value })}
                                        className="input-neuro text-sm" placeholder="AIza..." />
                                    <p className="text-[10px] text-white/20 mt-1">Used for Image Gen and Image Analysis (Secondary backend)</p>
                                </div>
                            </div>

                            <div className="neuro-glass-card p-5 space-y-4">
                                <h3 className="text-sm font-semibold text-neuro-400">🎙️ VoiceX Engine</h3>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">Public Key</label>
                                    <input type="password" value={keys.vapi} onChange={e => setKeys({ ...keys, vapi: e.target.value })}
                                        className="input-neuro text-sm" placeholder="Public key..." />
                                </div>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">Assistant ID</label>
                                    <input type="text" value={keys.vapiAssistant} onChange={e => setKeys({ ...keys, vapiAssistant: e.target.value })}
                                        className="input-neuro text-sm" placeholder="Assistant ID..." />
                                </div>
                            </div>

                            <div className="neuro-glass-card p-5 space-y-4">
                                <h3 className="text-sm font-semibold text-neuro-400">🔗 Workflow Webhooks (Beta)</h3>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">Chat Webhook URL</label>
                                    <input type="url" value={keys.n8nChat} onChange={e => setKeys({ ...keys, n8nChat: e.target.value })}
                                        className="input-neuro text-sm" placeholder="https://..." />
                                </div>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">Image Webhook URL</label>
                                    <input type="url" value={keys.n8nImage} onChange={e => setKeys({ ...keys, n8nImage: e.target.value })}
                                        className="input-neuro text-sm" placeholder="https://..." />
                                </div>
                                <div>
                                    <label className="text-xs text-white/50 mb-1 block">Analysis Webhook URL</label>
                                    <input type="url" value={keys.n8nAnalysis} onChange={e => setKeys({ ...keys, n8nAnalysis: e.target.value })}
                                        className="input-neuro text-sm" placeholder="https://..." />
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Appearance */}
                    {activeTab === 'appearance' && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="neuro-glass-card p-5 space-y-4">
                                <h3 className="text-sm font-semibold text-neuro-400">Theme</h3>
                                <div className="grid grid-cols-3 gap-3">
                                    {['dark', 'midnight', 'amoled'].map(t => (
                                        <button key={t} onClick={() => setTheme(t)}
                                            className={`p-4 rounded-xl border text-center transition-all ${theme === t
                                                ? 'border-neuro-500/30 bg-neuro-500/10 text-neuro-400'
                                                : 'border-white/[0.06] bg-surface-2 text-white/50 hover:border-white/[0.1]'
                                                }`}>
                                            <span className="text-2xl block mb-1">{t === 'dark' ? '🌙' : t === 'midnight' ? '🌌' : '⬛'}</span>
                                            <span className="text-xs font-medium capitalize">{t}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="neuro-glass-card p-5 space-y-4">
                                <h3 className="text-sm font-semibold text-neuro-400">Effects</h3>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium">Animations</p>
                                        <p className="text-xs text-white/30">Enable smooth transitions and micro-animations</p>
                                    </div>
                                    <button onClick={() => setAnimationsEnabled(!animationsEnabled)}
                                        className={`w-11 h-6 rounded-full transition-all relative ${animationsEnabled ? 'bg-neuro-500' : 'bg-surface-4'}`}>
                                        <div className={`w-5 h-5 rounded-full bg-white transition-transform absolute top-0.5 ${animationsEnabled ? 'left-[22px]' : 'left-0.5'}`} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Danger Zone */}
                    {activeTab === 'danger' && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="border border-accent-red/20 rounded-xl p-5 bg-accent-red/5 space-y-4">
                                <h3 className="text-sm font-semibold text-accent-red">⚠️ Danger Zone</h3>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium">Reset All Data</p>
                                        <p className="text-xs text-white/30">Clear all API keys, notebooks, preferences, and session data</p>
                                    </div>
                                    <button onClick={resetAllData} className="px-4 py-2 rounded-lg text-sm font-medium bg-accent-red/10 border border-accent-red/30 text-accent-red hover:bg-accent-red/20 transition-all">
                                        Reset Everything
                                    </button>
                                </div>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm font-medium">Lock Platform</p>
                                        <p className="text-xs text-white/30">Sign out and return to the unlock screen</p>
                                    </div>
                                    <button onClick={() => { tokenManager.logout(); window.location.href = '/'; }}
                                        className="px-4 py-2 rounded-lg text-sm font-medium bg-surface-3 border border-white/[0.1] text-white/60 hover:text-white transition-all">
                                        🔒 Lock
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
