'use client';
import { useForgeStore } from '@/lib/forge-store';
import { vfs } from '@/lib/forge-vfs';
import { useState } from 'react';

// Requires JSZip to be installed (which we already did)
import JSZip from 'jszip';

interface DeployModalProps {
    onClose: () => void;
}

export default function DeployModal({ onClose }: DeployModalProps) {
    const { activeProject } = useForgeStore();
    const [exporting, setExporting] = useState(false);

    if (!activeProject) return null;

    const exportZip = async () => {
        setExporting(true);
        try {
            const files = await vfs.getFiles(activeProject.id);
            const zip = new JSZip();

            for (const [path, file] of Object.entries(files)) {
                zip.file(path, file.content);
            }

            const blob = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(blob);

            const a = document.createElement('a');
            a.href = url;
            a.download = `${activeProject.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_export.zip`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            onClose();
        } catch (err) {
            console.error('Failed to export zip:', err);
            alert('Failed to export project. See console.');
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center animate-fade-in p-4">
            <div className="bg-[#050508] border border-white/[0.1] rounded-2xl p-8 max-w-2xl w-full shadow-[0_0_50px_rgba(255,107,43,0.1)] relative">
                <button onClick={onClose} className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-2 text-white/40 hover:text-white transition-colors">
                    ×
                </button>

                <h2 className="text-2xl font-bold font-heading mb-2 flex items-center gap-3">
                    <span className="text-forge-500">🚀</span> Deploy "{activeProject.name}"
                </h2>
                <p className="text-white/40 mb-8 max-w-md">Export your project codebase locally or deploy it directly to the edge.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    {/* Cloud Deploy Options */}
                    <div className="space-y-4">
                        <button className="w-full flex items-center gap-4 p-4 rounded-xl border border-white/[0.04] bg-surface-1/50 hover:bg-surface-2 transition-all group">
                            <span className="text-3xl grayscale group-hover:grayscale-0 transition-all opacity-80">▲</span>
                            <div className="text-left">
                                <h3 className="font-bold text-white">Deploy to Vercel</h3>
                                <p className="text-[10px] text-white/40">Connect GitHub & host on edge</p>
                            </div>
                            <span className="ml-auto text-xs px-2 py-0.5 rounded bg-surface-3 text-white/40">Oauth</span>
                        </button>

                        <button className="w-full flex items-center gap-4 p-4 rounded-xl border border-white/[0.04] bg-surface-1/50 hover:bg-surface-2 transition-all group">
                            <span className="text-3xl grayscale group-hover:grayscale-0 transition-all opacity-80">🟦</span>
                            <div className="text-left">
                                <h3 className="font-bold text-white">Deploy to Netlify</h3>
                                <p className="text-[10px] text-white/40">Continuous deployment</p>
                            </div>
                            <span className="ml-auto text-xs px-2 py-0.5 rounded bg-surface-3 text-white/40">Oauth</span>
                        </button>

                        <button className="w-full flex items-center gap-4 p-4 rounded-xl border border-white/[0.04] bg-surface-1/50 hover:bg-surface-2 transition-all group">
                            <span className="text-3xl text-orange-400 grayscale group-hover:grayscale-0 transition-all opacity-80">☁️</span>
                            <div className="text-left">
                                <h3 className="font-bold text-white">Cloudflare Pages</h3>
                                <p className="text-[10px] text-white/40">Fast global edge network</p>
                            </div>
                            <span className="ml-auto text-[10px] px-2 py-0.5 rounded bg-surface-3 text-white/40">Coming Soon</span>
                        </button>
                    </div>

                    {/* Local Export */}
                    <div className="flex flex-col h-full bg-forge-500/5 border border-forge-500/20 rounded-xl p-6 justify-between">
                        <div>
                            <span className="text-4xl block mb-2">📦</span>
                            <h3 className="font-bold text-white mb-2">Local Development</h3>
                            <p className="text-xs text-white/60 mb-6">
                                Download the complete source code, including all components, hooks, and configuration files. Ready to run `npm install` and `npm run dev` instantly.
                            </p>
                        </div>
                        <button
                            onClick={exportZip}
                            disabled={exporting}
                            className="w-full py-3 rounded-xl bg-forge-500 hover:bg-forge-400 text-white font-bold transition-colors shadow-[0_0_15px_rgba(255,107,43,0.3)] disabled:opacity-50"
                        >
                            {exporting ? 'Zipping Files...' : 'Download Source (.ZIP)'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
