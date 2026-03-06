'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { forgeModelManager, AIModel } from '@/lib/forge-models';
import { vfs } from '@/lib/forge-vfs';

type Step = 'prompt' | 'framework' | 'style' | 'design' | 'model';

export default function NewProjectWizard() {
    const router = useRouter();
    const [step, setStep] = useState<Step>('prompt');
    const [isGenerating, setIsGenerating] = useState(false);

    // Form State
    const [prompt, setPrompt] = useState('');

    useEffect(() => {
        const savedPrompt = sessionStorage.getItem('forge_template_prompt');
        if (savedPrompt) {
            setPrompt(savedPrompt);
            sessionStorage.removeItem('forge_template_prompt');
        }
    }, []);
    const [framework, setFramework] = useState('react-vite');
    const [styling, setStyling] = useState('tailwind');
    const [theme, setTheme] = useState('dark');
    const [primaryColor, setPrimaryColor] = useState('#6C63FF');

    // Model State
    const activeModelId = forgeModelManager.getConfig().defaultModel;
    const [selectedModel, setSelectedModel] = useState(activeModelId);

    const runAI = async () => {
        setIsGenerating(true);
        try {
            // 1. Create project record
            const projectId = Date.now().toString();
            await vfs.saveProject({
                id: projectId,
                name: prompt ? (prompt.substring(0, 20) + '...') : 'Untitled App',
                framework,
                createdAt: Date.now(),
                updatedAt: Date.now()
            });

            // 2. Create scaffolding files (In Phase 3, this will be replaced by actual AI generation)
            // For now, we seed the VFS with a package.json and an index file to prove the IDE works.
            const initialFiles: Record<string, any> = {
                'package.json': {
                    path: 'package.json',
                    language: 'json',
                    content: JSON.stringify({
                        name: "forge-app",
                        version: "1.0.0",
                        dependencies: { "react": "^18.2.0" }
                    }, null, 2),
                    lastModified: Date.now(),
                    isGenerated: true
                },
                'src/App.tsx': {
                    path: 'src/App.tsx',
                    language: 'typescript',
                    content: `export default function App() {\n  return (\n    <div className="min-h-screen bg-[#080810] text-white flex items-center justify-center">\n      <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r ${primaryColor === '#6C63FF' ? 'from-[#6C63FF] to-[#8B5CF6]' : `from-[${primaryColor}] to-white`} ">\n        Hello from ForgeStudio\n      </h1>\n    </div>\n  );\n}`,
                    lastModified: Date.now(),
                    isGenerated: true
                },
                'Prompt.md': {
                    path: 'Prompt.md',
                    language: 'markdown',
                    content: `# Original User Prompt\n\n${prompt}`,
                    lastModified: Date.now(),
                    isGenerated: false
                }
            };

            await vfs.writeFiles(projectId, initialFiles);
            await vfs.createSnapshot(projectId, 'Initial Project Scaffolding');

            // 3. Redirect to Builder
            router.push(`/studio/builder?id=${projectId}`);
        } catch (err) {
            console.error(err);
            setIsGenerating(false);
            alert("Failed to create project");
        }
    };

    const models = forgeModelManager.getModelsForProvider(forgeModelManager.getActiveProvider().id);

    return (
        <div className="min-h-screen bg-[#080810] flex items-center justify-center p-6 bg-[radial-gradient(ellipse_at_top_right,rgba(255,107,43,0.1)_0%,transparent_50%)]">
            <div className="w-full max-w-4xl mx-auto flex flex-col items-center">

                {/* Stepper Header */}
                <div className="flex items-center gap-4 mb-10 w-full max-w-2xl justify-center font-mono text-xs">
                    {(['prompt', 'framework', 'style', 'design', 'model'] as Step[]).map((s, i) => (
                        <div key={s} className="flex items-center gap-4">
                            <button
                                onClick={() => setStep(s)}
                                className={`flex items-center justify-center w-8 h-8 rounded-full border transition-colors ${step === s ? 'bg-forge-500/20 border-forge-500 text-forge-400' : 'bg-surface-2 border-white/[0.06] text-white/40'}`}
                            >
                                {i + 1}
                            </button>
                            {i < 4 && <div className={`h-[1px] w-12 ${step === s ? 'bg-forge-500/50' : 'bg-white/[0.06]'}`}></div>}
                        </div>
                    ))}
                </div>

                {/* Main Card */}
                <div className="w-full glass-card-deep p-10 animate-scale-in">

                    {step === 'prompt' && (
                        <div className="space-y-6 animate-fade-in text-center">
                            <span className="text-6xl mb-4 block">🔥</span>
                            <h2 className="text-3xl font-heading font-bold text-white mb-2">What do you want to build?</h2>
                            <p className="text-white/40 mb-8 max-w-lg mx-auto">Describe your app, paste a screenshot, or use voice input to start.</p>

                            <div className="relative group max-w-2xl mx-auto">
                                <textarea
                                    className="w-full bg-[#050508] border border-white/[0.1] rounded-2xl p-6 text-white resize-none outline-none focus:border-forge-500/50 focus:ring-2 focus:ring-forge-500/20 transition-all text-lg placeholder:text-white/20 min-h-[160px]"
                                    placeholder="e.g. A SaaS dashboard for tracking expenses with a dark mode, pie charts, and a sidebar navigation..."
                                    value={prompt}
                                    onChange={e => setPrompt(e.target.value)}
                                    autoFocus
                                />
                                <div className="absolute bottom-4 right-4 flex gap-2">
                                    <button className="w-10 h-10 rounded-xl bg-surface-2 hover:bg-surface-3 border border-white/[0.04] flex items-center justify-center text-white/60 hover:text-white transition-colors" title="Upload Screenshot">📷</button>
                                    <button className="w-10 h-10 rounded-xl bg-surface-2 hover:bg-surface-3 border border-white/[0.04] flex items-center justify-center text-white/60 hover:text-white transition-colors" title="Voice Input">🎙️</button>
                                </div>
                            </div>

                            <div className="pt-6">
                                <button
                                    onClick={() => setStep('framework')}
                                    disabled={!prompt.trim()}
                                    className="btn-neuro text-lg px-8 py-4 disabled:opacity-50 disabled:cursor-not-allowed" style={{ backgroundColor: '#FF6B2B' }}
                                >
                                    Next Step →
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 'framework' && (
                        <div className="space-y-8 animate-fade-in">
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">Choose Framework</h2>
                                <p className="text-white/40">Select the underlying architecture for your app.</p>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {[
                                    { id: 'react-vite', name: 'React + Vite', icon: '⚛️' },
                                    { id: 'nextjs', name: 'Next.js 14', icon: '▲' },
                                    { id: 'vue-vite', name: 'Vue 3 + Vite', icon: '💚' },
                                    { id: 'svelte', name: 'SvelteKit', icon: '🔥' }
                                ].map(f => (
                                    <button
                                        key={f.id} onClick={() => setFramework(f.id)}
                                        className={`p-6 rounded-2xl border text-center transition-all ${framework === f.id ? 'bg-forge-500/10 border-forge-500/50 text-white' : 'bg-surface-2 border-white/[0.04] text-white/60 hover:text-white hover:bg-surface-3'}`}
                                    >
                                        <span className="text-3xl block mb-3">{f.icon}</span>
                                        <span className="font-semibold">{f.name}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="flex justify-between pt-6">
                                <button onClick={() => setStep('prompt')} className="text-white/40 hover:text-white transition-colors">← Back</button>
                                <button onClick={() => setStep('style')} className="btn-neuro" style={{ backgroundColor: '#FF6B2B' }}>Next Step →</button>
                            </div>
                        </div>
                    )}

                    {step === 'style' && (
                        <div className="space-y-8 animate-fade-in">
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">Styling & UI Library</h2>
                                <p className="text-white/40">How should the app be styled?</p>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {[
                                    { id: 'tailwind', name: 'Tailwind CSS', desc: 'Utility-first CSS framework' },
                                    { id: 'css-modules', name: 'CSS Modules', desc: 'Scoped traditional CSS' },
                                    { id: 'styled-components', name: 'Styled Components', desc: 'CSS-in-JS' }
                                ].map(s => (
                                    <button
                                        key={s.id} onClick={() => setStyling(s.id)}
                                        className={`p-6 rounded-2xl border text-left transition-all ${styling === s.id ? 'bg-forge-500/10 border-forge-500/50 text-white' : 'bg-surface-2 border-white/[0.04] text-white/60 hover:text-white hover:bg-surface-3'}`}
                                    >
                                        <span className="font-bold block mb-1">{s.name}</span>
                                        <span className="text-xs opacity-60">{s.desc}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="flex justify-between pt-6">
                                <button onClick={() => setStep('framework')} className="text-white/40 hover:text-white transition-colors">← Back</button>
                                <button onClick={() => setStep('design')} className="btn-neuro" style={{ backgroundColor: '#FF6B2B' }}>Next Step →</button>
                            </div>
                        </div>
                    )}

                    {step === 'design' && (
                        <div className="space-y-8 animate-fade-in">
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">Design System</h2>
                                <p className="text-white/40">Set the visual tone for the generated code.</p>
                            </div>

                            <div className="space-y-6">
                                <div>
                                    <label className="text-sm font-semibold text-white/60 mb-3 block">Primary Brand Color</label>
                                    <div className="flex gap-3">
                                        {['#6C63FF', '#FF6B2B', '#10B981', '#3B82F6', '#EC4899', '#F59E0B'].map(color => (
                                            <button
                                                key={color} onClick={() => setPrimaryColor(color)}
                                                className={`w-12 h-12 rounded-full border-2 transition-transform hover:scale-110 ${primaryColor === color ? 'border-white scale-110 shadow-lg' : 'border-transparent'}`}
                                                style={{ backgroundColor: color }}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="text-sm font-semibold text-white/60 mb-3 block">Base Theme</label>
                                    <div className="flex gap-4">
                                        <button onClick={() => setTheme('dark')} className={`px-6 py-3 rounded-xl border ${theme === 'dark' ? 'bg-black text-white border-forge-500' : 'bg-surface-2 text-white/50 border-white/[0.04]'}`}>Dark Mode</button>
                                        <button onClick={() => setTheme('light')} className={`px-6 py-3 rounded-xl border ${theme === 'light' ? 'bg-white text-black border-forge-500' : 'bg-surface-2 text-white/50 border-white/[0.04]'}`}>Light Mode</button>
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-between pt-6">
                                <button onClick={() => setStep('style')} className="text-white/40 hover:text-white transition-colors">← Back</button>
                                <button onClick={() => setStep('model')} className="btn-neuro" style={{ backgroundColor: '#FF6B2B' }}>Next Step →</button>
                            </div>
                        </div>
                    )}

                    {step === 'model' && (
                        <div className="space-y-8 animate-fade-in">
                            <div>
                                <h2 className="text-2xl font-bold text-white mb-2">AI Architect</h2>
                                <p className="text-white/40">Select which AI model will write your code.</p>
                            </div>

                            <div className="p-4 bg-forge-500/10 border border-forge-500/20 rounded-xl mb-6 flex items-start gap-4">
                                <div className="text-2xl">💡</div>
                                <div>
                                    <h4 className="font-bold text-forge-400 mb-1">Recommended for this stack</h4>
                                    <p className="text-xs text-white/70">For React + Tailwind projects, <strong>Claude 3.5 Sonnet</strong> currently produces the highest quality component structures and styling.</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[40vh] overflow-y-auto no-scrollbar pr-2">
                                {models.map((m: AIModel) => (
                                    <button
                                        key={m.id} onClick={() => setSelectedModel(m.id)}
                                        className={`p-4 rounded-xl border text-left transition-all ${selectedModel === m.id ? 'bg-forge-500/10 border-forge-500 shadow-[0_0_15px_rgba(255,107,43,0.15)]' : 'bg-surface-2 border-white/[0.04] hover:bg-surface-3'}`}
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="font-bold text-white">{m.displayName}</span>
                                            {m.recommended && <span className="text-[10px] px-2 py-0.5 bg-forge-500/20 text-forge-400 rounded-full">Recommended</span>}
                                        </div>
                                        <div className="flex flex-wrap gap-1 mt-3">
                                            {m.tags.map(tag => (
                                                <span key={tag} className="text-[9px] px-1.5 py-0.5 bg-surface-1 rounded text-white/40">{tag}</span>
                                            ))}
                                            <span className="text-[9px] px-1.5 py-0.5 bg-surface-1 rounded text-white/40 border border-white/[0.04]">
                                                {m.contextWindow / 1000}k Context
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>

                            <div className="flex justify-between pt-6 border-t border-white/[0.06]">
                                <button onClick={() => setStep('design')} className="text-white/40 hover:text-white transition-colors" disabled={isGenerating}>← Back</button>
                                <button onClick={runAI} disabled={isGenerating} className="btn-neuro min-w-[180px]" style={{ backgroundColor: '#FF6B2B' }}>
                                    {isGenerating ? 'Building App...' : '🔥 Start Building'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
