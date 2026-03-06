'use client';
import { useEffect, useState } from 'react';
import Editor, { useMonaco } from '@monaco-editor/react';
import { useForgeStore } from '@/lib/forge-store';

export default function CodeEditor() {
    const { activeFile, files, updateFile, openFiles, closeFileTab, setActiveFile } = useForgeStore();
    const monaco = useMonaco();
    const file = activeFile ? files[activeFile] : null;

    useEffect(() => {
        if (monaco) {
            monaco.editor.defineTheme('forge-dark', {
                base: 'vs-dark',
                inherit: true,
                rules: [],
                colors: {
                    'editor.background': '#080810',
                    'editor.lineHighlightBackground': '#ffffff0a',
                }
            });
            monaco.editor.setTheme('forge-dark');
        }
    }, [monaco]);

    if (openFiles.length === 0) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-[#080810] text-white/20">
                <span className="text-6xl mb-4 opacity-50 block">⌨️</span>
                <p>Select a file to start coding.</p>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col bg-[#080810] border-r border-white/[0.06] overflow-hidden relative">
            {/* Tabs */}
            <div className="flex bg-surface-1/50 overflow-x-auto no-scrollbar border-b border-white/[0.06]">
                {openFiles.map(path => {
                    const isActive = activeFile === path;
                    const f = files[path];
                    const isModified = f?.dirty; // Placeholder for dirty state

                    return (
                        <div
                            key={path}
                            onClick={() => setActiveFile(path)}
                            className={`flex items-center gap-2 px-4 py-2 min-w-[120px] max-w-[200px] border-r border-white/[0.06] cursor-pointer cursor-crosshair transition-colors ${isActive ? 'bg-[#080810] text-forge-400 border-t-2 border-t-forge-500' : 'text-white/50 hover:bg-surface-2'}`}
                        >
                            <span className="truncate text-xs flex-1">{path.split('/').pop()}</span>
                            {isModified && <span className="w-2 h-2 rounded-full bg-forge-400 block shrink-0"></span>}
                            <button
                                onClick={(e) => { e.stopPropagation(); closeFileTab(path); }}
                                className="opacity-0 group-hover:opacity-100 hover:text-white w-4 h-4 flex items-center justify-center rounded-full hover:bg-surface-3 transition-all shrink-0"
                            >
                                ×
                            </button>
                        </div>
                    );
                })}
            </div>

            {/* Monaco Editor */}
            {activeFile && file ? (
                <div className="flex-1 relative">
                    <Editor
                        height="100%"
                        language={file.language === 'typescript' ? 'typescript' : file.language}
                        theme="forge-dark"
                        value={file.content}
                        path={activeFile}
                        onChange={(val) => {
                            if (val !== undefined) updateFile(activeFile, val);
                        }}
                        options={{
                            minimap: { enabled: false },
                            fontSize: 14,
                            fontFamily: 'JetBrains Mono, Menlo, monospace',
                            wordWrap: 'on',
                            padding: { top: 16 },
                            smoothScrolling: true,
                            cursorBlinking: 'smooth',
                            cursorSmoothCaretAnimation: 'on',
                            formatOnPaste: true,
                            scrollBeyondLastLine: false,
                        }}
                        loading={<div className="flex items-center justify-center h-full text-white/30">Loading editor...</div>}
                    />
                </div>
            ) : null}

            {/* Toolbar Bottom */}
            <div className="h-6 bg-surface-1 border-t border-white/[0.06] flex items-center px-4 justify-between text-[10px] text-white/40">
                <div className="flex gap-4">
                    <span>{activeFile ? activeFile : 'No file'}</span>
                    {file?.language && <span>{file.language}</span>}
                </div>
                <div>
                    UTF-8
                </div>
            </div>
        </div>
    );
}
