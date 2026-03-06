'use client';
import { useForgeStore } from '@/lib/forge-store';

export default function CanvasPanel() {
    const { activeProject } = useForgeStore();

    if (!activeProject) return null;

    return (
        <div className="h-full w-full flex flex-col bg-[#050508] relative overflow-hidden">
            {/* Canvas Toolbar */}
            <div className="h-12 bg-surface-1/80 border-b border-white/[0.06] flex items-center px-4 justify-between shrink-0 z-10">
                <div className="flex items-center gap-4">
                    <span className="text-xs font-bold text-white/40 uppercase tracking-widest hidden md:block">Elements</span>
                    <div className="flex gap-1">
                        {['Layout', 'Text', 'Button', 'Input', 'Image'].map(el => (
                            <button key={el} className="px-3 py-1.5 rounded-lg text-xs bg-surface-2 hover:bg-surface-3 transition-colors text-white/60 hover:text-white border border-white/[0.04] flex items-center gap-2 cursor-grab">
                                <span className="text-forge-500 opacity-70">➕</span> {el}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-2 bg-surface-2/50 px-2 py-1 rounded-lg border border-white/[0.04]">
                    <button className="w-8 h-8 rounded flex items-center justify-center hover:bg-surface-3 text-white/40 hover:text-white transition-colors" title="Undo">↩</button>
                    <button className="w-8 h-8 rounded flex items-center justify-center hover:bg-surface-3 text-white/40 hover:text-white transition-colors" title="Redo">↪</button>
                    <div className="w-[1px] h-4 bg-white/[0.06] mx-1"></div>
                    <span className="text-xs text-white/40 font-mono px-2">100%</span>
                </div>
            </div>

            {/* Canvas Workspace */}
            <div className="flex-1 flex overflow-hidden relative bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.03)_1px,transparent_1px)]" style={{ backgroundSize: '20px 20px' }}>
                <div className="absolute inset-0 flex items-center justify-center p-8">
                    {/* Simulated Selection Box on a dummy component */}
                    <div className="w-full max-w-2xl bg-surface-1 border-2 border-forge-500/50 rounded-xl shadow-2xl relative">
                        {/* Resize Handles */}
                        <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-white border border-forge-500 rounded-sm"></div>
                        <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-white border border-forge-500 rounded-sm"></div>
                        <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-white border border-forge-500 rounded-sm"></div>
                        <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-white border border-forge-500 rounded-sm"></div>

                        <div className="absolute -top-6 left-0 bg-forge-500 text-white text-[10px] px-2 py-0.5 rounded-t font-mono">
                            App Container (div)
                        </div>

                        {/* Dummy Content */}
                        <div className="p-8 text-center min-h-[300px] flex flex-col items-center justify-center">
                            <h2 className="text-3xl font-bold mb-4 relative hover:ring-1 hover:ring-forge-500 p-2 rounded cursor-pointer transition-all">
                                Drag & Drop Interface
                                <span className="absolute -right-6 top-1/2 -translate-y-1/2 opacity-0 hover:opacity-100 text-xs bg-surface-3 p-1 rounded">✏️</span>
                            </h2>
                            <p className="text-white/60 mb-8 max-w-md relative hover:ring-1 hover:ring-forge-500 p-2 rounded cursor-pointer transition-all">
                                Visually edit your React/Next.js components. Changes here bidirectionally sync with the code editor.
                            </p>
                            <button className="bg-forge-500 text-white px-6 py-3 rounded-lg font-bold shadow-lg hover:ring-2 hover:ring-white/20 transition-all cursor-pointer">
                                Generated Button
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Side Style Panel */}
                <div className="absolute right-0 top-0 bottom-0 w-64 bg-surface-1/90 border-l border-white/[0.06] backdrop-blur overflow-y-auto no-scrollbar hidden xl:block">
                    <div className="p-3 border-b border-white/[0.06] bg-surface-2/30 sticky top-0 z-10">
                        <span className="text-xs font-bold text-white/90">Properties</span>
                    </div>

                    <div className="p-4 space-y-6">
                        {/* Layout */}
                        <div>
                            <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-3 block">Layout</span>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="text-[10px] text-white/40 mb-1 block">Display</label>
                                    <select className="w-full bg-surface-2 border border-white/[0.04] rounded p-1 text-xs text-white outline-none">
                                        <option>flex</option>
                                        <option>block</option>
                                        <option>grid</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-[10px] text-white/40 mb-1 block">Direction</label>
                                    <select className="w-full bg-surface-2 border border-white/[0.04] rounded p-1 text-xs text-white outline-none">
                                        <option>column</option>
                                        <option>row</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* Spacing */}
                        <div>
                            <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-3 block">Spacing</span>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[10px] text-white/40 mb-1 block text-center">Padding</label>
                                    <div className="relative w-16 h-16 mx-auto border border-white/[0.1] rounded">
                                        <input type="text" className="absolute top-1 left-1/2 -translate-x-1/2 w-6 bg-transparent text-center text-[10px] outline-none" placeholder="8" />
                                        <input type="text" className="absolute bottom-1 left-1/2 -translate-x-1/2 w-6 bg-transparent text-center text-[10px] outline-none" placeholder="8" />
                                        <input type="text" className="absolute left-1 top-1/2 -translate-y-1/2 w-6 bg-transparent text-center text-[10px] outline-none" placeholder="8" />
                                        <input type="text" className="absolute right-1 top-1/2 -translate-y-1/2 w-6 bg-transparent text-center text-[10px] outline-none" placeholder="8" />
                                        <div className="absolute inset-4 bg-surface-3 rounded border border-white/[0.04]"></div>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[10px] text-white/40 mb-1 block text-center">Margin</label>
                                    <div className="relative w-16 h-16 mx-auto border border-white/[0.1] border-dashed rounded">
                                        <input type="text" className="absolute top-1 left-1/2 -translate-x-1/2 w-6 bg-transparent text-center text-[10px] outline-none text-white/50" placeholder="-" />
                                        <input type="text" className="absolute bottom-1 left-1/2 -translate-x-1/2 w-6 bg-transparent text-center text-[10px] outline-none text-white/50" placeholder="-" />
                                        <input type="text" className="absolute left-1 top-1/2 -translate-y-1/2 w-6 bg-transparent text-center text-[10px] outline-none text-white/50" placeholder="mx-auto" />
                                        <input type="text" className="absolute right-1 top-1/2 -translate-y-1/2 w-6 bg-transparent text-center text-[10px] outline-none text-white/50" placeholder="mx-auto" />
                                        <div className="absolute inset-4 bg-surface-2 rounded border border-solid border-white/[0.04]"></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Typography */}
                        <div>
                            <span className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-3 block">Typography</span>
                            <div className="space-y-2">
                                <div className="flex gap-2">
                                    <input type="text" className="flex-1 bg-surface-2 border border-white/[0.04] rounded p-1 text-xs text-white outline-none" placeholder="Font Family" defaultValue="Inter, sans-serif" />
                                </div>
                                <div className="flex gap-2">
                                    <select className="flex-1 bg-surface-2 border border-white/[0.04] rounded p-1 text-xs text-white outline-none">
                                        <option>Regular</option>
                                        <option>Medium</option>
                                        <option>Bold</option>
                                    </select>
                                    <input type="text" className="w-16 bg-surface-2 border border-white/[0.04] rounded p-1 text-xs text-white outline-none text-center" placeholder="16px" />
                                </div>
                                <div className="flex gap-2 items-center">
                                    <div className="w-6 h-6 rounded border border-white/[0.1] bg-white cursor-pointer"></div>
                                    <span className="text-xs text-white/60">#FFFFFF</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
