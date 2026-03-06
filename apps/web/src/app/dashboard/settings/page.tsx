'use client';
import { useState } from 'react';

export default function SettingsPage() {
    const [org, setOrg] = useState({ name: 'VoiceX Demo', logo: '' });
    const [notifications, setNotifications] = useState({ callAlerts: true, weeklyReport: true, budgetAlerts: true });
    const [data, setData] = useState({ retention: '90', autoDelete: false, recordingConsent: true });

    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold">Settings</h1>
                <p className="text-white/40 text-sm mt-1">Organization settings, team, and compliance</p>
            </div>

            {/* Organization */}
            <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Organization</h3>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm text-white/50 mb-1">Organization Name</label>
                        <input className="input-field" value={org.name} onChange={e => setOrg({ ...org, name: e.target.value })} />
                    </div>
                    <div className="flex items-end">
                        <button className="btn-primary">Save Changes</button>
                    </div>
                </div>
            </div>

            {/* Team */}
            <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Team Members</h3>
                    <button className="btn-secondary text-xs">+ Invite Member</button>
                </div>
                <div className="space-y-3">
                    {[
                        { name: 'Demo User', email: 'demo@voicex.io', role: 'Admin' },
                    ].map((member, i) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-surface-3 rounded-lg">
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
                                    {member.name.charAt(0)}
                                </div>
                                <div>
                                    <p className="text-sm font-medium">{member.name}</p>
                                    <p className="text-xs text-white/30">{member.email}</p>
                                </div>
                            </div>
                            <span className="badge bg-surface-4 text-white/50">{member.role}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Notifications */}
            <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Notifications</h3>
                <div className="space-y-3">
                    <Toggle label="Call failure alerts" description="Get notified when calls fail" checked={notifications.callAlerts} onChange={v => setNotifications({ ...notifications, callAlerts: v })} />
                    <Toggle label="Weekly report" description="Receive weekly usage summary by email" checked={notifications.weeklyReport} onChange={v => setNotifications({ ...notifications, weeklyReport: v })} />
                    <Toggle label="Budget alerts" description="Alert when spending exceeds threshold" checked={notifications.budgetAlerts} onChange={v => setNotifications({ ...notifications, budgetAlerts: v })} />
                </div>
            </div>

            {/* Data & Compliance */}
            <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Data & Compliance</h3>
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm text-white/50 mb-1">Data Retention Period</label>
                        <select className="input-field w-48" value={data.retention} onChange={e => setData({ ...data, retention: e.target.value })}>
                            <option value="30">30 days</option><option value="90">90 days</option>
                            <option value="180">6 months</option><option value="365">1 year</option>
                            <option value="0">Forever</option>
                        </select>
                    </div>
                    <Toggle label="Call recording consent" description="Require caller consent before recording (GDPR compliance)" checked={data.recordingConsent} onChange={v => setData({ ...data, recordingConsent: v })} />
                    <Toggle label="Auto-delete on request" description="Automatically delete caller data when requested" checked={data.autoDelete} onChange={v => setData({ ...data, autoDelete: v })} />
                </div>
                <div className="mt-6 pt-4 border-t border-white/[0.06]">
                    <button className="btn-secondary text-accent-red/70 border-accent-red/20 hover:bg-accent-red/10 hover:text-accent-red">
                        🗑️ Delete All Organization Data
                    </button>
                </div>
            </div>
        </div>
    );
}

function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <div className="flex items-center justify-between p-3 bg-surface-3 rounded-lg">
            <div>
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-white/30">{description}</p>
            </div>
            <button onClick={() => onChange(!checked)}
                className={`w-10 h-6 rounded-full transition-colors duration-200 relative ${checked ? 'bg-brand-500' : 'bg-surface-5'}`}>
                <div className={`w-4 h-4 rounded-full bg-white shadow absolute top-1 transition-transform duration-200 ${checked ? 'translate-x-5' : 'translate-x-1'}`} />
            </button>
        </div>
    );
}
