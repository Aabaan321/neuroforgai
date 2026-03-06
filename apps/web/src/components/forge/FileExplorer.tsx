'use client';
import { useForgeStore } from '@/lib/forge-store';

export default function FileExplorer() {
    const { fileTree, activeFile, openFileTab } = useForgeStore();

    // Group files by directory for a simple tree view
    const tree: Record<string, any> = {};
    fileTree.forEach(path => {
        const parts = path.split('/');
        let current = tree;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            if (i === parts.length - 1) {
                current[part] = { _path: path }; // File
            } else {
                current[part] = current[part] || {}; // Dir
                current = current[part];
            }
        }
    });

    const renderTree = (node: any, depth = 0) => {
        return Object.keys(node).sort((a, b) => {
            // Folders first
            const aIsDir = !node[a]._path;
            const bIsDir = !node[b]._path;
            if (aIsDir && !bIsDir) return -1;
            if (!aIsDir && bIsDir) return 1;
            return a.localeCompare(b);
        }).map(key => {
            if (key === '_path') return null;
            const isDir = !node[key]._path;
            const path = node[key]._path;
            const isActive = activeFile === path;

            return (
                <div key={key}>
                    <div
                        className={`flex items-center gap-2 py-1 px-2 text-sm cursor-pointer hover:bg-surface-2 transition-colors ${isActive ? 'bg-forge-500/10 text-forge-400' : 'text-white/70'}`}
                        style={{ paddingLeft: `${depth * 12 + 8}px` }}
                        onClick={() => isDir ? null : openFileTab(path)}
                    >
                        <span className="opacity-60 text-xs w-4">
                            {isDir ? '📁' : getFileIcon(key)}
                        </span>
                        <span className="truncate">{key}</span>
                    </div>
                    {isDir && (
                        <div>
                            {renderTree(node[key], depth + 1)}
                        </div>
                    )}
                </div>
            );
        });
    };

    return (
        <div className="h-full flex flex-col bg-surface-1/80 border-r border-white/[0.06] overflow-hidden">
            <div className="flex items-center justify-between p-3 border-b border-white/[0.06]">
                <span className="text-xs font-bold text-white/40 uppercase tracking-widest">Explorer</span>
                <div className="flex gap-2">
                    <button className="text-white/40 hover:text-white transition-colors" title="New File">📄</button>
                    <button className="text-white/40 hover:text-white transition-colors" title="New Folder">📁</button>
                </div>
            </div>
            <div className="flex-1 overflow-y-auto py-2">
                {fileTree.length === 0 ? (
                    <div className="text-center text-white/30 text-xs p-4">No files yet</div>
                ) : (
                    renderTree(tree)
                )}
            </div>
        </div>
    );
}

function getFileIcon(filename: string) {
    if (filename.endsWith('.tsx') || filename.endsWith('.ts')) return '🟦';
    if (filename.endsWith('.jsx') || filename.endsWith('.js')) return '🟨';
    if (filename.endsWith('.css')) return '🌈';
    if (filename.endsWith('.json')) return '📦';
    if (filename.endsWith('.html')) return '🌐';
    return '📄';
}
