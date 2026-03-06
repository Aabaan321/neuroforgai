'use client';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useForgeStore } from '@/lib/forge-store';
import { vfs } from '@/lib/forge-vfs';

// Components
import FileExplorer from '@/components/forge/FileExplorer';
import CodeEditor from '@/components/forge/CodeEditor';
import LivePreview from '@/components/forge/LivePreview';
import ForgeChat from '@/components/forge/ForgeChat';
import GitPanel from '@/components/forge/GitPanel';
import CanvasPanel from '@/components/forge/CanvasPanel';
import DeployModal from '@/components/forge/DeployModal';
import KeyModal from '@/components/forge/KeyModal';
import { Suspense } from 'react';

function BuilderContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const projectId = searchParams.get('id');

    const {
        setActiveProject, setFiles, layout,
        setLayout, chatOpen, toggleChat
    } = useForgeStore();

    const [loading, setLoading] = useState(true);
    const [showDeploy, setShowDeploy] = useState(false);
    const [showKeys, setShowKeys] = useState(false);

    useEffect(() => {
        if (!projectId) {
            router.push('/studio');
            return;
        }

        const init = async () => {
            const project = await vfs.getProject(projectId);
            if (!project) {
                router.push('/studio');
                return;
            }

            const files = await vfs.getFiles(projectId);
            setActiveProject(project);
            setFiles(files);
            setLoading(false);
        };

        init();
    }, [projectId, router, setActiveProject, setFiles]);

    if (loading) {
        return <div className="h-screen w-full flex items-center justify-center bg-[#080810] text-forge-500 animate-pulse">Initializing Studio...</div>;
    }

    return (
        <div className="h-screen w-full flex flex-col bg-[#080810] text-white overflow-hidden text-sm">
            {/* Main Navbar */}
            <header className="h-14 border-b border-white/[0.06] bg-surface-1/80 flex justify-between items-center px-4 shrink-0 z-20">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => router.push('/studio')}
                        className="text-white/40 hover:text-white transition-colors"
                        title="Back to Dashboard"
                    >
                        🏠
                    </button>
                    <div className="h-4 w-[1px] bg-white/[0.06]"></div>
                    <span className="font-bold flex items-center gap-2">
                        <span className="text-forge-500">🔥</span> ForgeStudio
                    </span>
                    <span className="text-white/20">/</span>
                    <span className="font-mono text-white/60">{useForgeStore.getState().activeProject?.name || 'Untitled'}</span>
                </div>

                <div className="flex items-center gap-2 bg-surface-2/50 p-1 rounded-xl border border-white/[0.04]">
                    {(['builder', 'code', 'preview', 'chat'] as const).map(l => (
                        <button
                            key={l}
                            onClick={() => setLayout(l)}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${layout === l ? 'bg-[#080810] text-forge-400 shadow-sm border border-white/[0.04]' : 'text-white/40 hover:text-white'}`}
                        >
                            {l}
                        </button>
                    ))}
                    <div className="h-4 w-[1px] bg-white/[0.06] mx-1"></div>
                    <button
                        onClick={() => setLayout('canvas')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-2 ${layout === 'canvas' ? 'bg-[#080810] text-forge-400 shadow-sm border border-white/[0.04]' : 'text-white/40 hover:text-white'}`}
                    >
                        <span className="text-forge-500">🎨</span> Canvas
                    </button>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setLayout('git')}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors border ${layout === 'git' ? 'bg-violet-500/10 text-violet-400 border-violet-500/30' : 'bg-surface-2 hover:bg-surface-3 text-white/80 border-white/[0.04]'}`}
                    >
                        <span className={`${layout === 'git' ? '' : 'text-violet-400'}`}>🔀</span> Git
                    </button>
                    <button
                        onClick={() => setShowDeploy(true)}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs bg-forge-500/20 text-forge-400 border border-forge-500/30 hover:bg-forge-500/30 transition-colors shadow-[0_0_10px_rgba(255,107,43,0.1)]"
                    >
                        🚀 Deploy
                    </button>
                    <div className="h-4 w-[1px] bg-white/[0.06] mx-1"></div>
                    <button
                        onClick={() => setShowKeys(true)}
                        className="text-white/40 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-surface-2"
                        title="API Keys"
                    >
                        🔑
                    </button>
                    <button
                        onClick={toggleChat}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${chatOpen ? 'bg-surface-3 text-white' : 'text-white/40 hover:text-white hover:bg-surface-2'}`}
                    >
                        💬
                    </button>
                </div>
            </header>

            {/* Main IDE Area (Resizable Panels - simulated with flex for now until advanced dragging is added) */}
            <main className="flex-1 flex overflow-hidden">
                {/* 1. File Explorer (Fixed width if open) */}
                {layout !== 'preview' && layout !== 'chat' && layout !== 'git' && layout !== 'canvas' && (
                    <div className="w-64 shrink-0 flex flex-col no-scrollbar">
                        <FileExplorer />
                    </div>
                )}

                {/* 2. Code Editor */}
                {layout !== 'preview' && layout !== 'chat' && layout !== 'git' && layout !== 'canvas' && (
                    <div className="flex-1 min-w-0 flex flex-col">
                        <CodeEditor />
                    </div>
                )}

                {/* 3. Live Preview */}
                {layout !== 'code' && layout !== 'git' && layout !== 'canvas' && (
                    <div className="flex-1 flex flex-col min-w-[320px]">
                        <LivePreview />
                    </div>
                )}

                {/* 6. Visual Canvas */}
                {layout === 'canvas' && (
                    <div className="flex-1 flex flex-col min-w-0">
                        <CanvasPanel />
                    </div>
                )}

                {/* 5. Git History Panel */}
                {layout === 'git' && (
                    <div className="flex-1 flex flex-col">
                        <div className="flex h-full w-full">
                            <GitPanel />
                            <div className="flex-1 bg-[#050508] flex items-center justify-center text-white/20">
                                <div className="text-center">
                                    <span className="text-5xl block mb-4 opacity-50">📝</span>
                                    <h3 className="text-lg font-bold mb-2">Version Diff View</h3>
                                    <p className="text-xs">Select a commit to view file changes.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 4. Chat Panel (Toggleable) */}
                {chatOpen && (
                    <div className="w-[380px] shrink-0 flex flex-col shadow-[-10px_0_30px_rgba(0,0,0,0.5)] z-10">
                        <ForgeChat />
                    </div>
                )}
            </main>

            {showDeploy && <DeployModal onClose={() => setShowDeploy(false)} />}
            {showKeys && <KeyModal onClose={() => setShowKeys(false)} />}
        </div>
    );
}

export default function BuilderPage() {
    return (
        <Suspense fallback={<div className="h-screen w-full flex items-center justify-center bg-[#080810] text-forge-500 animate-pulse">Loading Studio...</div>}>
            <BuilderContent />
        </Suspense>
    );
}
