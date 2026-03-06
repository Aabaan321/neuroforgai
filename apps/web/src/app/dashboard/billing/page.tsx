'use client';

const plans = [
    { name: 'Free', price: '$0', minutes: '100 min', numbers: '0', color: 'from-gray-500/10 to-gray-600/5', current: false },
    { name: 'Starter', price: '$49', minutes: '1,000 min', numbers: '1', color: 'from-blue-500/10 to-blue-600/5', current: false },
    { name: 'Pro', price: '$199', minutes: '5,000 min', numbers: '5', color: 'from-brand-500/10 to-purple-600/5', current: true },
    { name: 'Business', price: '$599', minutes: '20,000 min', numbers: '20', color: 'from-amber-500/10 to-orange-600/5', current: false },
    { name: 'Enterprise', price: 'Custom', minutes: 'Unlimited', numbers: 'Unlimited', color: 'from-emerald-500/10 to-emerald-600/5', current: false },
];

export default function BillingPage() {
    return (
        <div className="space-y-6 animate-fade-in">
            <div>
                <h1 className="text-2xl font-bold">Billing</h1>
                <p className="text-white/40 text-sm mt-1">Manage your plan, usage, and invoices</p>
            </div>

            {/* Current Plan */}
            <div className="glass-card p-6 border-brand-500/20">
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-xs text-white/40 uppercase tracking-wider">Current Plan</span>
                        <h2 className="text-2xl font-bold mt-1">Pro</h2>
                        <p className="text-white/40 text-sm mt-1">5,000 minutes included • 5 phone numbers • $0.04/min overage</p>
                    </div>
                    <div className="text-right">
                        <span className="text-3xl font-bold">$199</span>
                        <span className="text-white/40 text-sm">/month</span>
                    </div>
                </div>
            </div>

            {/* Usage */}
            <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Current Billing Period Usage</h3>
                <div className="space-y-4">
                    <UsageBar label="Call Minutes" used={342} total={5000} unit="min" />
                    <UsageBar label="STT Processing" used={18500} total={50000} unit="sec" />
                    <UsageBar label="LLM Tokens" used={125000} total={500000} unit="tokens" />
                    <UsageBar label="TTS Characters" used={45000} total={200000} unit="chars" />
                </div>
            </div>

            {/* Plans */}
            <div>
                <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider mb-4">Available Plans</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
                    {plans.map(plan => (
                        <div key={plan.name} className={`glass-card p-4 bg-gradient-to-br ${plan.color} ${plan.current ? 'border-brand-500/30 ring-1 ring-brand-500/10' : ''}`}>
                            <h4 className="font-semibold text-base mb-1">{plan.name}</h4>
                            <span className="text-xl font-bold">{plan.price}</span>
                            {plan.price !== 'Custom' && <span className="text-white/30 text-xs">/mo</span>}
                            <div className="mt-3 space-y-1 text-xs text-white/40">
                                <p>📞 {plan.minutes}</p>
                                <p>📱 {plan.numbers} numbers</p>
                            </div>
                            {plan.current && <span className="badge-green mt-3 inline-block">Current</span>}
                        </div>
                    ))}
                </div>
            </div>

            {/* Recent Invoices */}
            <div className="glass-card overflow-hidden">
                <div className="p-4 border-b border-white/[0.06]">
                    <h3 className="text-sm font-semibold text-white/60 uppercase tracking-wider">Recent Invoices</h3>
                </div>
                <div className="divide-y divide-white/[0.04]">
                    {[
                        { date: 'Feb 1, 2026', amount: '$199.00', status: 'Paid' },
                        { date: 'Jan 1, 2026', amount: '$199.00', status: 'Paid' },
                        { date: 'Dec 1, 2025', amount: '$172.40', status: 'Paid' },
                    ].map((inv, i) => (
                        <div key={i} className="px-4 py-3 flex items-center justify-between">
                            <span className="text-sm">{inv.date}</span>
                            <span className="text-sm font-medium">{inv.amount}</span>
                            <span className="badge-green">{inv.status}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function UsageBar({ label, used, total, unit }: { label: string; used: number; total: number; unit: string }) {
    const percentage = Math.min((used / total) * 100, 100);
    const color = percentage > 90 ? 'from-accent-red to-red-400' : percentage > 70 ? 'from-accent-amber to-yellow-400' : 'from-accent-green to-emerald-400';
    return (
        <div>
            <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-white/60">{label}</span>
                <span className="text-xs text-white/30">{used.toLocaleString()} / {total.toLocaleString()} {unit}</span>
            </div>
            <div className="w-full h-2 bg-surface-4 rounded-full overflow-hidden">
                <div className={`h-full bg-gradient-to-r ${color} rounded-full transition-all duration-1000`} style={{ width: `${percentage}%` }} />
            </div>
        </div>
    );
}
