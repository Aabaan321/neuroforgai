'use client';
import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastItem {
    id: number;
    type: ToastType;
    message: string;
    exiting?: boolean;
}

interface ToastContextValue {
    toast: (type: ToastType, message: string) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => { } });

export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    let idCounter = 0;

    const toast = useCallback((type: ToastType, message: string) => {
        const id = Date.now() + Math.random();
        setToasts(prev => [...prev, { id, type, message }]);
        // Auto dismiss
        setTimeout(() => {
            setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
            setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 300);
        }, 3500);
    }, []);

    const icons: Record<ToastType, string> = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const colors: Record<ToastType, string> = {
        success: 'border-accent-green/30 bg-accent-green/5',
        error: 'border-accent-red/30 bg-accent-red/5',
        info: 'border-neuro-500/30 bg-neuro-500/5',
        warning: 'border-accent-amber/30 bg-accent-amber/5',
    };

    return (
        <ToastContext.Provider value={{ toast }}>
            {children}
            {/* Toast Container */}
            <div className="fixed top-4 right-4 z-[200] space-y-2 max-w-sm">
                {toasts.map(t => (
                    <div key={t.id}
                        className={`flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl ${colors[t.type]} ${t.exiting ? 'animate-toast-out' : 'animate-toast-in'}`}
                        style={{ background: 'rgba(15, 15, 26, 0.85)' }}>
                        <span className="text-base flex-shrink-0">{icons[t.type]}</span>
                        <p className="text-sm text-white/80 flex-1">{t.message}</p>
                        <button onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))} className="text-white/20 hover:text-white/50 text-xs flex-shrink-0">✕</button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}
