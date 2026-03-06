'use client';
import { useForgeStore } from '@/lib/forge-store';
import { useState, useEffect, useMemo } from 'react';

export default function LivePreview() {
    const { files, activeProject } = useForgeStore();
    const [refreshKey, setRefreshKey] = useState(0);

    // Naive bundler for Phase 3: Combine HTML, CSS, and JS files into a single srcdoc
    // Naive bundler for Phase 3: Combine HTML, CSS, and JS/JSX files into a single srcdoc
    const combinedSrcDoc = useMemo(() => {
        const fileList = Object.values(files || {});
        if (fileList.length === 0) return '';

        let html = '';
        let css = '';
        let js = '';

        // Prioritize finding an index.html or fallback to any html file
        const htmlFile = fileList.find(f => f.path === 'index.html' || f.path === 'public/index.html') || fileList.find(f => f.path.endsWith('.html'));
        if (htmlFile) {
            html = htmlFile.content;
        } else {
            html = `<!DOCTYPE html><html><head><title>Preview</title></head><body><div id="root"></div></body></html>`;
        }

        // Gather all CSS
        fileList.filter(f => f.path.endsWith('.css')).forEach(f => {
            css += `\n/* ${f.path} */\n${f.content}\n`;
        });

        // Gather all JS/TS/JSX/TSX
        let hasReact = false;
        let lastComponentName = 'App'; // Default assumption

        fileList.filter(f => !f.path.endsWith('.html') && !f.path.endsWith('.css')).forEach(f => {
            let safeContent = f.content;

            // Detect if this looks like React
            if (safeContent.includes('from "react"') || safeContent.includes("from 'react'") || safeContent.includes('className=')) {
                hasReact = true;
            }

            // Strip imports and exports entirely for this naive single-file execution
            safeContent = safeContent.replace(/import\s+.*?;?\n/g, '');
            safeContent = safeContent.replace(/export\s+default\s+(function|class|const)\s+([A-Za-z0-9_]+)/g, '$1 $2');
            safeContent = safeContent.replace(/export\s+const\s+([A-Za-z0-9_]+)/g, 'const $1');
            safeContent = safeContent.replace(/export\s+\{\s*([A-Za-z0-9_,\s]+)\s*\};?/g, '');

            // Try to find the name of the last exported component to mount
            const defaultExportMatch = f.content.match(/export\s+default\s+(?:function|class|const)\s+([A-Za-z0-9_]+)/);
            if (defaultExportMatch) {
                lastComponentName = defaultExportMatch[1];
            }

            js += `\n/* --- ${f.path} --- */\n${safeContent}\n`;
        });

        // Add tailwind class support implicitly
        const tailwindScript = `<script src="https://cdn.tailwindcss.com"></script>`;
        if (!html.includes('tailwindcss.com')) {
            html = html.replace('</head>', `${tailwindScript}</head>`);
        }

        // Inject combined CSS
        html = html.replace('</head>', `<style>${css}</style></head>`);

        // If it looks like React, mount it properly using Babel and UMD
        if (hasReact) {
            const reactImports = `
                <script src="https://unpkg.com/react@18/umd/react.development.js" crossorigin></script>
                <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js" crossorigin></script>
                <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
             `;
            html = html.replace('</head>', `${reactImports}</head>`);

            // Wrap the JS in a Babel script and mount the discovered React component
            const reactMountScript = `
                 const root = ReactDOM.createRoot(document.getElementById('root'));
                 if (typeof ${lastComponentName} !== 'undefined') {
                     root.render(React.createElement(${lastComponentName}));
                 } else {
                     root.render(React.createElement('div', null, 'Error: Could not find main component to render.'));
                 }
             `;

            html = html.replace('</body>', `<script type="text/babel" data-type="module">${js}\n${reactMountScript}</script></body>`);
        } else {
            // Standard execution
            html = html.replace('</body>', `<script type="module">${js}</script></body>`);
        }

        return html;
    }, [files]);

    const handleRefresh = () => setRefreshKey(prev => prev + 1);

    return (
        <div className="h-full flex flex-col bg-[#050508] relative">
            {/* Preview Toolbar */}
            <div className="h-12 bg-surface-1/80 border-b border-white/[0.06] flex items-center px-4 justify-between shrink-0">
                <div className="flex items-center gap-2">
                    <button className="w-8 h-8 rounded-lg flex items-center justify-center bg-surface-2 hover:bg-surface-3 transition-colors text-white/60">
                        📱
                    </button>
                    <button className="w-8 h-8 rounded-lg flex items-center justify-center bg-surface-2 hover:bg-surface-3 transition-colors text-white/60">
                        💻
                    </button>
                    <button className="w-8 h-8 rounded-lg flex items-center justify-center bg-forge-500/20 text-forge-400 border border-forge-500/30 transition-colors">
                        🖥️
                    </button>
                </div>

                <div className="flex-1 flex max-w-md mx-4">
                    <div className="w-full bg-surface-2/50 rounded-full h-8 flex items-center px-4 text-xs font-mono text-white/30 border border-white/[0.04]">
                        localhost:3000
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button onClick={handleRefresh} className="w-8 h-8 rounded-lg flex items-center justify-center bg-surface-2 hover:bg-surface-3 transition-colors text-white/60" title="Refresh">
                        ↻
                    </button>
                    <button className="w-8 h-8 rounded-lg flex items-center justify-center bg-surface-2 hover:bg-surface-3 transition-colors text-white/60" title="Open in new tab">
                        ↗
                    </button>
                </div>
            </div>

            {/* Preview Area */}
            <div className="flex-1 flex items-center justify-center p-2 overflow-hidden relative">
                <div className="w-full h-full bg-white rounded-xl shadow-2xl overflow-hidden border border-white/10 ring-1 ring-black/50 relative">
                    {Object.values(files).length > 0 ? (
                        <iframe
                            key={refreshKey}
                            srcDoc={combinedSrcDoc}
                            className="w-full h-full border-0 absolute inset-0 bg-white"
                            sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
                            title="Live Preview"
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-black/20 flex-col gap-4">
                            <span className="text-6xl animate-pulse">⚙️</span>
                            <p className="font-mono text-sm max-w-xs text-center">
                                Generating Project...<br />
                                <span className="text-xs opacity-50">Waiting for files from ForgeAI</span>
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Console Panel (collapsible) */}
            <div className="h-8 bg-surface-1/90 border-t border-white/[0.06] flex items-center px-4 gap-4 text-xs shrink-0 cursor-pointer hover:bg-surface-2 transition-colors">
                <span className="text-white/40 font-mono flex items-center gap-2">
                    <span>▶️</span> Console
                    <span className="bg-surface-3 px-1.5 py-0.5 rounded text-[9px]">0</span>
                </span>
            </div>
        </div>
    );
}
