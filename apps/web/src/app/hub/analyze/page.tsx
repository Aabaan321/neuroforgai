'use client';
import { useState, useRef } from 'react';
import BackendSelector from '@/components/BackendSelector';
import { tokenManager } from '@/lib/token-manager';

const analysisBackends = [
    { id: 'n8n', label: 'Workflow (Beta)', icon: '🔗', color: 'n8n' as const, configured: false },
    { id: 'gpt4o', label: 'Primary (Recommended)', icon: '🤖', color: 'openai' as const, configured: false },
    { id: 'gemini', label: 'Secondary (Minor)', icon: '✨', color: 'gemini' as const, configured: true },
];

const analysisTypes = [
    { id: 'describe', label: 'Describe', icon: '📋', desc: 'Detailed description' },
    { id: 'objects', label: 'Objects', icon: '📦', desc: 'Identify objects' },
    { id: 'ocr', label: 'OCR Text', icon: '📝', desc: 'Extract text' },
    { id: 'emotions', label: 'Emotions', icon: '😊', desc: 'Analyze emotions' },
    { id: 'colors', label: 'Colors', icon: '🎨', desc: 'Color palette' },
    { id: 'nsfw', label: 'NSFW Check', icon: '🛡️', desc: 'Safety check' },
    { id: 'landmarks', label: 'Landmarks', icon: '🏛️', desc: 'Identify places' },
    { id: 'products', label: 'Products', icon: '🛍️', desc: 'Find products' },
    { id: 'custom', label: 'Custom Q', icon: '❓', desc: 'Ask anything' },
];

export default function ImageAnalysisPage() {
    const [backend, setBackend] = useState('gpt4o');
    const [imageUrl, setImageUrl] = useState('');
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [analysisType, setAnalysisType] = useState('describe');
    const [customQuestion, setCustomQuestion] = useState('');
    const [result, setResult] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Config states
    const [openaiKey, setOpenaiKey] = useState('');
    const [geminiKey, setGeminiKey] = useState('');
    const [n8nUrl, setN8nUrl] = useState('');
    const [showConfig, setShowConfig] = useState(false);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            setImagePreview(reader.result as string);
            setImageUrl('');
        };
        reader.readAsDataURL(file);
    };

    const handleUrlChange = (url: string) => {
        setImageUrl(url);
        setImagePreview(url || null);
    };

    const getPrompt = () => {
        const prompts: Record<string, string> = {
            describe: 'Provide a detailed, comprehensive description of everything in this image.',
            objects: 'List all identifiable objects in this image with their approximate location.',
            ocr: 'Extract ALL text visible in this image exactly as written. Preserve formatting.',
            emotions: 'Analyze the emotions and facial expressions of all people in this image.',
            colors: 'Extract the dominant color palette. List the top 8 colors with HEX codes and percentages.',
            nsfw: 'Analyze this image for content safety. Is it safe for work? Return a simple verdict.',
            landmarks: 'Identify any landmarks or notable locations visible in this image.',
            products: 'Identify any products or brands visible in this image.',
            custom: customQuestion || 'Describe what you see in this image.',
        };
        return prompts[analysisType] || prompts.describe;
    };

    const handleAnalyze = async () => {
        if ((!imagePreview && !imageUrl) || loading) return;
        setLoading(true);
        setResult(null);

        try {
            let analysisResult = '';
            const image = imagePreview || imageUrl;

            if (backend === 'gpt4o' && openaiKey) {
                const res = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${openaiKey}` },
                    body: JSON.stringify({
                        model: 'gpt-4o',
                        messages: [{
                            role: 'user',
                            content: [
                                { type: 'image_url', image_url: { url: image, detail: 'high' } },
                                { type: 'text', text: getPrompt() },
                            ],
                        }],
                        max_tokens: 2000,
                    }),
                });
                const data = await res.json();
                analysisResult = data.choices?.[0]?.message?.content || 'No analysis result.';
            } else if (backend === 'n8n' && n8nUrl) {
                const isBase64 = image?.startsWith('data:');
                const res = await fetch(n8nUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        type: 'image_analysis',
                        analysisType,
                        question: getPrompt(),
                        image: { url: isBase64 ? null : image, base64: isBase64 ? image : null },
                        metadata: { source: 'neuroforgai_image_analysis', timestamp: new Date().toISOString() },
                    }),
                });
                const data = await res.json();
                analysisResult = data.result || data.output || JSON.stringify(data);
            } else {
                analysisResult = '⚠️ Please configure your API key first. Click the ⚙️ icon above.';
            }

            setResult(analysisResult);
            // Track usage
            tokenManager.recordUsage('image-analysis', 0.03);
        } catch (err: any) {
            setResult(`❌ Error: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-heading font-bold">🔍 Image Analysis</h1>
                    <p className="text-white/40 text-sm mt-1">Analyze images with AI vision models</p>
                </div>
                <div className="flex items-center gap-2">
                    <BackendSelector backends={analysisBackends} active={backend} onChange={setBackend} />
                    <button onClick={() => setShowConfig(!showConfig)} className="btn-ghost p-2">⚙️</button>
                </div>
            </div>

            {/* Config */}
            {showConfig && (
                <div className="neuro-glass-card p-4 mb-6 animate-slide-up">
                    <h3 className="text-sm font-semibold mb-3">
                        {backend === 'gpt4o' ? '🤖 Primary Config' : backend === 'gemini' ? '✨ Secondary Config' : '🔗 Workflow Config'}
                    </h3>
                    {backend === 'gpt4o' && (
                        <input type="password" placeholder="Primary API Key (sk-...)" value={openaiKey}
                            onChange={e => setOpenaiKey(e.target.value)} className="input-neuro text-sm" />
                    )}
                    {backend === 'gemini' && (
                        <input type="password" placeholder="Secondary API Key (AIza...)" value={geminiKey}
                            onChange={e => setGeminiKey(e.target.value)} className="input-neuro text-sm" />
                    )}
                    {backend === 'n8n' && (
                        <input type="url" placeholder="Workflow Webhook URL" value={n8nUrl}
                            onChange={e => setN8nUrl(e.target.value)} className="input-neuro text-sm" />
                    )}
                </div>
            )}

            <div className="flex gap-6">
                {/* Controls */}
                <div className="w-80 flex-shrink-0 space-y-4">
                    <div className="neuro-glass-card p-4 space-y-4">
                        {/* Upload */}
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">📎 Upload Image</label>
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="border-2 border-dashed border-white/10 rounded-xl p-6 text-center cursor-pointer hover:border-neuro-500/30 transition-colors"
                            >
                                <div className="text-2xl mb-2">📁</div>
                                <p className="text-xs text-white/40">Drag & drop or click to upload</p>
                                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                            </div>
                        </div>

                        <div className="text-center text-xs text-white/20">or paste URL</div>

                        <input
                            type="url"
                            placeholder="https://example.com/image.jpg"
                            value={imageUrl}
                            onChange={e => handleUrlChange(e.target.value)}
                            className="input-neuro text-sm"
                        />

                        {/* Analysis Types */}
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">🔍 Analysis Type</label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {analysisTypes.map(t => (
                                    <button
                                        key={t.id}
                                        onClick={() => setAnalysisType(t.id)}
                                        className={`px-2 py-2 rounded-lg text-[11px] font-medium transition-all text-center ${analysisType === t.id
                                            ? 'bg-neuro-500/15 border border-neuro-500/30 text-neuro-400'
                                            : 'bg-surface-2 border border-white/[0.06] text-white/50 hover:text-white/70'
                                            }`}
                                    >
                                        <div className="text-sm mb-0.5">{t.icon}</div>
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {analysisType === 'custom' && (
                            <textarea
                                value={customQuestion}
                                onChange={e => setCustomQuestion(e.target.value)}
                                placeholder="What do you want to know about this image?"
                                className="input-neuro text-sm min-h-[60px]"
                            />
                        )}

                        <button
                            onClick={handleAnalyze}
                            disabled={(!imagePreview && !imageUrl) || loading}
                            className="btn-neuro w-full justify-center py-3"
                            id="analyze-btn"
                        >
                            {loading ? '⟳ Analyzing...' : '🔍 Analyze'}
                        </button>
                    </div>
                </div>

                {/* Results Area */}
                <div className="flex-1 space-y-4">
                    {/* Image Preview */}
                    {imagePreview && (
                        <div className="neuro-glass-card overflow-hidden">
                            <img src={imagePreview} alt="Upload" className="w-full max-h-80 object-contain bg-surface-0" />
                        </div>
                    )}

                    {/* Analysis Result */}
                    {result ? (
                        <div className="neuro-glass-card p-6">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-sm font-heading font-semibold">
                                    {analysisTypes.find(t => t.id === analysisType)?.icon} {analysisTypes.find(t => t.id === analysisType)?.label} Results
                                </h3>
                                <span className={`text-[10px] px-2 py-0.5 rounded-full ${backend === 'gpt4o' ? 'bg-mode-openai/10 text-mode-openai' : backend === 'gemini' ? 'bg-mode-gemini/10 text-mode-gemini' : 'bg-mode-n8n/10 text-mode-n8n'
                                    }`}>
                                    Analyzed by {backend === 'gpt4o' ? 'Primary Model' : backend === 'gemini' ? 'Secondary Model' : 'Workflow Pipeline'}
                                </span>
                            </div>
                            <div className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">
                                {result}
                            </div>
                            <div className="flex gap-2 mt-4">
                                <button onClick={() => navigator.clipboard.writeText(result)} className="btn-secondary text-xs py-1.5 px-3">
                                    📋 Copy
                                </button>
                                <button onClick={() => setResult(null)} className="btn-ghost text-xs">
                                    Analyze Another
                                </button>
                            </div>
                        </div>
                    ) : !imagePreview ? (
                        <div className="neuro-glass-card p-12 text-center">
                            <div className="text-5xl mb-4">🔍</div>
                            <h3 className="text-lg font-heading font-semibold text-white/50 mb-2">Upload an image</h3>
                            <p className="text-white/30 text-sm">Drag & drop an image or paste a URL to begin analysis</p>
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
