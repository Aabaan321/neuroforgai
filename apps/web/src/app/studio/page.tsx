'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { vfs, ForgeProject } from '@/lib/forge-vfs';
import KeyModal from '@/components/forge/KeyModal';

export default function ForgeDashboard() {
    const router = useRouter();
    const [projects, setProjects] = useState<ForgeProject[]>([]);
    const [loading, setLoading] = useState(true);
    const [showKeys, setShowKeys] = useState(false);

    useEffect(() => {
        const load = async () => {
            try {
                const ps = await vfs.getProjects();
                setProjects(ps.sort((a, b) => b.updatedAt - a.updatedAt));
            } catch (err) {
                console.error('Failed to load projects:', err);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const handleDelete = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (!confirm('Are you sure you want to delete this project?')) return;
        await vfs.deleteProject(id);
        setProjects(projects.filter(p => p.id !== id));
    };

    return (
        <div className="p-8 max-w-7xl mx-auto w-full animate-fade-in">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-heading font-bold text-white mb-2 flex items-center gap-3">
                        <span className="text-forge-500">🔥</span> ForgeStudio
                    </h1>
                    <p className="text-white/40">The AI-Powered App Builder</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={() => setShowKeys(true)}
                        className="px-4 py-2 rounded-xl bg-surface-2 hover:bg-surface-3 border border-white/[0.04] text-white/60 hover:text-white transition-colors flex items-center gap-2"
                    >
                        🔑 API Keys
                    </button>
                    <button onClick={() => router.push('/studio/new')} className="btn-neuro" style={{ '--tw-bg-opacity': 1, backgroundColor: 'var(--tw-bg-opacity) #FF6B2B', borderColor: '#FF8E53', boxShadow: '0 0 15px rgba(255,107,43,0.3)' } as any}>
                        ⚡ New Project
                    </button>
                </div>
            </div>

            {/* Quick-Start Templates */}
            <div className="mb-12">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-semibold text-white/60 uppercase tracking-widest">Quick-Start Templates</h2>
                    <div className="flex gap-2">
                        <button className="w-6 h-6 rounded bg-surface-2 hover:bg-surface-3 flex items-center justify-center text-xs text-white/40 hover:text-white transition-colors">←</button>
                        <button className="w-6 h-6 rounded bg-surface-2 hover:bg-surface-3 flex items-center justify-center text-xs text-white/40 hover:text-white transition-colors">→</button>
                    </div>
                </div>
                <div className="flex gap-4 overflow-x-auto no-scrollbar pb-4 snap-x">
                    {[
                        { icon: '🛍️', name: 'E-commerce Store', desc: 'Storefront with cart & checkout', prompt: 'An e-commerce storefront layout with a product grid, shopping cart sidebar, and a clean checkout form.' },
                        { icon: '📊', name: 'SaaS Dashboard', desc: 'Analytics & user management', prompt: 'A SaaS admin dashboard with a sidebar menu, multi-line charts, stat cards, and a data table for users.' },
                        { icon: '✍️', name: 'Personal Blog', desc: 'Markdown blog architecture', prompt: 'A minimalist personal blog with a hero header, list of articles with read times, and a markdown article view.' },
                        { icon: '🖼️', name: 'Portfolio', desc: 'Showcase your work', prompt: 'A creative developer portfolio with a large hero intro, project cards with hover effects, and a contact form.' },
                        { icon: '📝', name: 'Task Manager', desc: 'Kanban board application', prompt: 'A Kanban board task manager like Trello. Columns for To Do, In Progress, and Done. Draggable task cards.' },
                        { icon: '💬', name: 'Chat App', desc: 'Real-time messaging UI', prompt: 'A chat application UI with a left sidebar for channels/DMs and a main message view with a typing input at the bottom.' },
                        { icon: '📱', name: 'Link in Bio', desc: 'Mobile-first link tree', prompt: 'A mobile-optimized "link in bio" page with a profile picture, social links, and multiple styled action buttons.' },
                        { icon: '🎓', name: 'LMS Platform', desc: 'Course creation & viewing', prompt: 'A learning management system UI showing a video player, list of course modules on the right, and instructor info below.' }
                    ].map((t, i) => (
                        <div
                            key={i}
                            onClick={() => {
                                // Save prompt to session storage to prepopulate wizard, or encode in URL
                                sessionStorage.setItem('forge_template_prompt', t.prompt);
                                router.push(`/studio/new`);
                            }}
                            className="snap-start shrink-0 w-64 p-5 rounded-2xl bg-surface-1/50 border border-white/[0.04] hover:border-forge-500/30 hover:bg-surface-2 hover:shadow-[0_4px_20px_rgba(255,107,43,0.1)] transition-all cursor-pointer group"
                        >
                            <span className="text-3xl block mb-3 opacity-80 group-hover:scale-110 group-hover:opacity-100 transition-all duration-300 transform origin-left">{t.icon}</span>
                            <h3 className="font-bold text-sm text-white/90 group-hover:text-forge-400 transition-colors">{t.name}</h3>
                            <p className="text-xs text-white/40 mt-1 line-clamp-2">{t.desc}</p>
                        </div>
                    ))}
                </div>
            </div>

            <h2 className="text-sm font-semibold text-white/60 uppercase tracking-widest mb-4">Recent Projects</h2>

            {loading ? (
                <div className="text-center py-20 text-white/40">Loading projects...</div>
            ) : projects.length === 0 ? (
                <div className="neuro-glass-card p-12 text-center border-dashed border-white/[0.1] bg-surface-1/30">
                    <span className="text-5xl block mb-4 opacity-50">🔨</span>
                    <h3 className="text-xl font-bold mb-2">No projects yet</h3>
                    <p className="text-white/40 mb-6 max-w-md mx-auto">Create your first AI-generated application by describing what you want to build.</p>
                    <button onClick={() => router.push('/studio/new')} className="btn-neuro mx-auto" style={{ backgroundColor: '#FF6B2B' }}>
                        Create First Project
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {projects.map(p => (
                        <div key={p.id} onClick={() => router.push(`/studio/builder?id=${p.id}`)} className="neuro-glass-card overflow-hidden cursor-pointer group hover:border-forge-500/30 hover:shadow-[0_4px_20px_rgba(255,107,43,0.1)] transition-all flex flex-col h-64">
                            {/* Thumbnail placeholder */}
                            <div className="h-32 bg-surface-2 border-b border-white/[0.04] relative flex items-center justify-center overflow-hidden">
                                <div className="absolute inset-0 bg-gradient-to-br from-forge-500/10 to-transparent opacity-50"></div>
                                <span className="text-4xl opacity-20 group-hover:scale-110 transition-transform duration-500">
                                    {p.framework.includes('react') ? '⚛️' : p.framework.includes('vue') ? '💚' : '📄'}
                                </span>
                            </div>

                            <div className="p-4 flex-1 flex flex-col">
                                <div className="flex justify-between items-start mb-2">
                                    <h3 className="font-bold text-white group-hover:text-forge-400 transition-colors truncate">{p.name}</h3>
                                    <button onClick={(e) => handleDelete(e, p.id)} className="text-white/20 hover:text-accent-red opacity-0 group-hover:opacity-100 transition-opacity p-1">
                                        🗑️
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-2 mt-auto">
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-surface-3 text-white/60 border border-white/[0.04]">
                                        {p.framework}
                                    </span>
                                    <span className="text-[10px] text-white/30 truncate ml-auto">
                                        {new Date(p.updatedAt).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {showKeys && <KeyModal onClose={() => setShowKeys(false)} />}
        </div>
    );
}
