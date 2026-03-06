'use client';
import { useEffect, useState } from 'react';
import { useForgeStore } from '@/lib/forge-store';
import { vfs, VFSSnapshot } from '@/lib/forge-vfs';

export default function GitPanel() {
    const { activeProject, setFiles } = useForgeStore();
    const [history, setHistory] = useState<VFSSnapshot[]>([]);
    const [loading, setLoading] = useState(true);
    const [restoring, setRestoring] = useState(false);

    useEffect(() => {
        const loadHistory = async () => {
            if (!activeProject) return;
            const h = await vfs.getHistory(activeProject.id);
            setHistory(h);
            setLoading(false);
        };
        loadHistory();
    }, [activeProject]);

    const handleRestore = async (snapshotId: string) => {
        if (!activeProject) return;
        if (!confirm('Revert to this version? Unsaved changes will be lost.')) return;

        setRestoring(true);
        try {
            const success = await vfs.restoreSnapshot(activeProject.id, snapshotId);
            if (success) {
                // Refresh IDE state
                const updatedFiles = await vfs.getFiles(activeProject.id);
                setFiles(updatedFiles);
                alert('Successfully restored to previous version.');
            } else {
                alert('Failed to restore snapshot.');
            }
        } catch (err) {
            console.error(err);
            alert('Error restoring snapshot.');
        } finally {
            setRestoring(false);
        }
    };

    if (!activeProject) return null;

    return (
        <div className="h-full flex flex-col bg-surface-1/90 border-l border-white/[0.06] overflow-hidden w-[380px]">
            {/* Header */}
            <div className="h-12 border-b border-white/[0.06] flex items-center px-4 justify-between bg-surface-2/30 shrink-0">
                <div className="flex items-center gap-2">
                    <span className="text-violet-400">🔀</span>
                    <span className="text-sm font-bold text-white/90">Version History</span>
                </div>
            </div>

            <div className="p-4 border-b border-white/[0.06] bg-surface-1 shrink-0">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-white/40 font-mono">Current Branch:</span>
                    <span className="text-xs bg-surface-3 px-2 py-0.5 rounded text-white/80">main</span>
                </div>
                <button className="w-full py-2 bg-surface-2 hover:bg-surface-3 border border-white/[0.04] rounded-lg text-xs text-white/60 hover:text-white transition-colors">
                    + New Branch (Coming Soon)
                </button>
            </div>

            {/* History List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <h3 className="text-[10px] font-bold text-white/30 uppercase tracking-widest pl-1 mb-2">Timeline</h3>

                {loading ? (
                    <div className="text-center text-white/30 text-xs py-10">Loading history...</div>
                ) : history.length === 0 ? (
                    <div className="text-center text-white/30 text-xs py-10">No commits yet.</div>
                ) : (
                    <div className="relative border-l-2 border-surface-3 ml-3 space-y-6 pb-6">
                        {history.map((snapshot, i) => (
                            <div key={snapshot.id} className="relative pl-6">
                                {/* Timeline Dot */}
                                <div className={`absolute -left-[5px] top-1.5 w-2 h-2 rounded-full border-2 border-[#080810] ${i === 0 ? 'bg-violet-400' : 'bg-surface-4'}`}></div>

                                <div className="bg-surface-2/50 border border-white/[0.04] rounded-xl p-3 hover:border-violet-500/30 transition-colors group">
                                    <div className="flex justify-between items-start mb-2">
                                        <p className="text-sm font-medium text-white/90 flex-1 pr-2">{snapshot.message}</p>
                                        <span className="text-[10px] text-white/30 whitespace-nowrap">
                                            {new Date(snapshot.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between mt-3">
                                        <div className="flex -space-x-1">
                                            {/* Simulate file preview avatars based on snapshot file count */}
                                            {Object.keys(snapshot.files).slice(0, 3).map((path, idx) => (
                                                <div key={idx} className="w-5 h-5 rounded bg-surface-3 border border-[#080810] flex items-center justify-center text-[8px]" title={path}>
                                                    {path.endsWith('.tsx') || path.endsWith('.ts') ? '🟦' : path.endsWith('.css') ? '🌈' : '📄'}
                                                </div>
                                            ))}
                                            {Object.keys(snapshot.files).length > 3 && (
                                                <div className="w-5 h-5 rounded bg-surface-3 border border-[#080810] flex items-center justify-center text-[8px] text-white/60">
                                                    +{Object.keys(snapshot.files).length - 3}
                                                </div>
                                            )}
                                        </div>

                                        <button
                                            onClick={() => handleRestore(snapshot.id)}
                                            disabled={restoring || i === 0}
                                            className={`text-[10px] px-2 py-1 rounded border transition-colors ${i === 0 ? 'bg-violet-500/20 text-violet-400 border-violet-500/30 cursor-default' : 'bg-surface-3 text-white/60 border-white/[0.04] hover:text-white hover:bg-surface-4'}`}
                                        >
                                            {i === 0 ? 'Current' : 'Revert'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
