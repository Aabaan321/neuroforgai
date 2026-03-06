'use client';

interface BackendOption {
    id: string;
    label: string;
    icon: string;
    color: 'n8n' | 'openai' | 'gemini';
    configured?: boolean;
}

interface BackendSelectorProps {
    backends: BackendOption[];
    active: string;
    onChange: (id: string) => void;
}

export default function BackendSelector({ backends, active, onChange }: BackendSelectorProps) {
    return (
        <div className="flex items-center gap-1 p-1 rounded-full bg-surface-1 border border-white/[0.06]">
            {backends.map((b) => {
                const isActive = b.id === active;
                return (
                    <button
                        key={b.id}
                        onClick={() => onChange(b.id)}
                        className={`backend-pill ${isActive ? `backend-pill-${b.color} active` : ''} flex items-center gap-1.5`}
                        id={`backend-${b.id}`}
                    >
                        <span className="text-sm">{b.icon}</span>
                        <span>{b.label}</span>
                        {b.configured !== undefined && (
                            <span className={`w-1.5 h-1.5 rounded-full ${b.configured ? 'bg-accent-green' : 'bg-accent-red/60'}`} />
                        )}
                    </button>
                );
            })}
        </div>
    );
}
