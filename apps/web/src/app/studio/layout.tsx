'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { tokenManager } from '@/lib/token-manager';

export default function StudioLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isBuilder = pathname.includes('/builder');

    // Hide sidebar if we're in the builder (it has its own full-screen layout)
    if (isBuilder) {
        return <>{children}</>;
    }

    return (
        <div className="flex h-screen overflow-hidden bg-[#080810]">
            {/* Sidebar */}
            <aside className="w-64 border-r border-white/[0.06] bg-surface-1/50 backdrop-blur-md flex flex-col z-20 shrink-0">
                <div className="p-4 border-b border-white/[0.06] flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-forge-500 to-forge-400 flex items-center justify-center text-white shadow-[0_0_15px_rgba(255,107,43,0.3)]">
                        🔥
                    </div>
                    <span className="font-heading font-bold text-lg text-white">ForgeStudio</span>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-6">
                    <div>
                        <div className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-3 mb-2">Projects</div>
                        <nav className="space-y-1">
                            <Link href="/studio" className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${pathname === '/studio' ? 'bg-forge-500/15 text-forge-400 border border-forge-500/20' : 'text-white/60 hover:text-white hover:bg-surface-2'}`}>
                                <span className="opacity-70">🏠</span> My Projects
                            </Link>
                            <Link href="/studio/new" className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-colors ${pathname === '/studio/new' ? 'bg-forge-500/15 text-forge-400 border border-forge-500/20' : 'text-white/60 hover:text-white hover:bg-surface-2'}`}>
                                <span className="opacity-70">⚡</span> New Project
                            </Link>
                        </nav>
                    </div>

                    <div>
                        <div className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-3 mb-2">Resources</div>
                        <nav className="space-y-1">
                            <button className="flex items-center gap-3 px-3 py-2 w-full text-left rounded-xl text-sm text-white/60 hover:text-white hover:bg-surface-2 transition-colors">
                                <span className="opacity-70">📦</span> Components
                            </button>
                            <button className="flex items-center gap-3 px-3 py-2 w-full text-left rounded-xl text-sm text-white/60 hover:text-white hover:bg-surface-2 transition-colors">
                                <span className="opacity-70">🔧</span> Templates
                            </button>
                            <button className="flex items-center gap-3 px-3 py-2 w-full text-left rounded-xl text-sm text-white/60 hover:text-white hover:bg-surface-2 transition-colors">
                                <span className="opacity-70">⚙️</span> API Keys
                            </button>
                        </nav>
                    </div>
                </div>

                <div className="p-3 border-t border-white/[0.06] space-y-1">
                    <Link href="/select-platform" className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-white/50 hover:text-white/80 hover:bg-surface-2 transition-colors">
                        <span className="opacity-70">↔️</span> Switch Platform
                    </Link>
                    <button onClick={() => { tokenManager.logout(); window.location.href = '/'; }} className="flex items-center gap-3 px-3 py-2 w-full text-left rounded-xl text-sm text-accent-red/60 hover:text-accent-red hover:bg-accent-red/10 transition-colors">
                        <span className="opacity-70">🔒</span> Lock Platform
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto relative z-10">
                {children}
            </main>
        </div>
    );
}
