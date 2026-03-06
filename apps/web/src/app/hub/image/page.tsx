'use client';
import { useState } from 'react';
import BackendSelector from '@/components/BackendSelector';
import { tokenManager } from '@/lib/token-manager';

const imageBackends = [
    { id: 'n8n', label: 'Workflow (Beta)', icon: '🔗', color: 'n8n' as const, configured: false },
    { id: 'dalle', label: 'Primary (Recommended)', icon: '🎨', color: 'openai' as const, configured: false },
    { id: 'gemini', label: 'Secondary (Minor)', icon: '✨', color: 'gemini' as const, configured: true },
];

const stylePresets = [
    { id: 'none', label: 'None', emoji: '🎯' },
    { id: 'cyberpunk', label: 'Cyberpunk', emoji: '🌃' },
    { id: 'anime', label: 'Anime', emoji: '🎌' },
    { id: 'photorealistic', label: 'Photo', emoji: '📸' },
    { id: 'oilPainting', label: 'Oil Paint', emoji: '🖼️' },
    { id: 'watercolor', label: 'Watercolor', emoji: '🎨' },
    { id: 'pixelArt', label: 'Pixel Art', emoji: '👾' },
    { id: 'fantasy', label: 'Fantasy', emoji: '🐉' },
    { id: 'minimalist', label: 'Minimal', emoji: '⬜' },
];

const aspectRatios = ['1:1', '16:9', '9:16', '4:3', '3:4'];

interface GeneratedImage {
    id: string;
    url?: string;
    base64?: string;
    prompt: string;
    backend: string;
    style: string;
    createdAt: string;
}

export default function ImageGenPage() {
    const [backend, setBackend] = useState('dalle');
    const [prompt, setPrompt] = useState('');
    const [negPrompt, setNegPrompt] = useState('');
    const [style, setStyle] = useState('none');
    const [aspect, setAspect] = useState('1:1');
    const [quality, setQuality] = useState('hd');
    const [loading, setLoading] = useState(false);
    const [images, setImages] = useState<GeneratedImage[]>([]);

    // Config states
    const [dalleKey, setDalleKey] = useState('');
    const [geminiKey, setGeminiKey] = useState('');
    const [n8nUrl, setN8nUrl] = useState('');
    const [showConfig, setShowConfig] = useState(false);

    const handleGenerate = async () => {
        if (!prompt.trim() || loading) return;
        setLoading(true);

        try {
            let imageUrl = '';

            if (backend === 'dalle' && dalleKey) {
                const sizeMap: Record<string, string> = { '1:1': '1024x1024', '16:9': '1792x1024', '9:16': '1024x1792' };
                const res = await fetch('https://api.openai.com/v1/images/generations', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${dalleKey}` },
                    body: JSON.stringify({
                        model: 'dall-e-3',
                        prompt: style !== 'none' ? `${getStylePrefix(style)} ${prompt}` : prompt,
                        n: 1,
                        size: sizeMap[aspect] || '1024x1024',
                        quality,
                        response_format: 'url',
                    }),
                });
                const data = await res.json();
                imageUrl = data.data?.[0]?.url || '';
            } else if (backend === 'n8n' && n8nUrl) {
                const res = await fetch(n8nUrl, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        type: 'image_generation',
                        prompt,
                        negativePrompt: negPrompt,
                        settings: { width: 1024, height: 1024, aspectRatio: aspect, style, quality },
                        metadata: { source: 'neuroforgai_image_gen', timestamp: new Date().toISOString() },
                    }),
                });
                const data = await res.json();
                const img = Array.isArray(data.images) ? data.images[0] : data;
                imageUrl = img.url || img.base64 || '';
            } else {
                imageUrl = '';
            }

            if (imageUrl) {
                setImages(prev => [{
                    id: Date.now().toString(),
                    url: imageUrl.startsWith('data:') ? undefined : imageUrl,
                    base64: imageUrl.startsWith('data:') ? imageUrl : undefined,
                    prompt,
                    backend,
                    style,
                    createdAt: new Date().toISOString(),
                }, ...prev]);
            }
            // Track usage
            tokenManager.recordUsage('image-gen', 0.04);
        } catch (err: any) {
            console.error('Image gen error:', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-heading font-bold">🖼️ Image Generation</h1>
                    <p className="text-white/40 text-sm mt-1">Create images with AI — choose your backend</p>
                </div>
                <div className="flex items-center gap-2">
                    <BackendSelector backends={imageBackends} active={backend} onChange={setBackend} />
                    <button onClick={() => setShowConfig(!showConfig)} className="btn-ghost p-2">⚙️</button>
                </div>
            </div>

            {/* Config Panel */}
            {showConfig && (
                <div className="neuro-glass-card p-4 mb-6 animate-slide-up">
                    <h3 className="text-sm font-semibold mb-3">
                        {backend === 'dalle' ? '🎨 Primary Config' : backend === 'gemini' ? '✨ Secondary Config' : '🔗 Workflow Config'}
                    </h3>
                    {backend === 'dalle' && (
                        <input type="password" placeholder="Primary API Key (sk-...)" value={dalleKey}
                            onChange={e => setDalleKey(e.target.value)} className="input-neuro text-sm" />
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
                {/* Controls Panel */}
                <div className="w-80 flex-shrink-0 space-y-4">
                    <div className="neuro-glass-card p-4 space-y-4">
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-1.5 block">📝 Prompt</label>
                            <textarea
                                value={prompt}
                                onChange={e => setPrompt(e.target.value)}
                                placeholder="A futuristic cityscape at night with neon lights..."
                                className="input-neuro text-sm min-h-[100px] resize-none"
                                id="image-prompt"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-1.5 block">⛔ Negative Prompt</label>
                            <textarea
                                value={negPrompt}
                                onChange={e => setNegPrompt(e.target.value)}
                                placeholder="blurry, low quality, distorted..."
                                className="input-neuro text-sm min-h-[60px] resize-none"
                            />
                        </div>
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">🎨 Style Preset</label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {stylePresets.map(s => (
                                    <button
                                        key={s.id}
                                        onClick={() => setStyle(s.id)}
                                        className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-all ${style === s.id
                                            ? 'bg-neuro-500/15 border border-neuro-500/30 text-neuro-400'
                                            : 'bg-surface-2 border border-white/[0.06] text-white/50 hover:text-white/70'
                                            }`}
                                    >
                                        {s.emoji} {s.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">📐 Aspect Ratio</label>
                            <div className="flex gap-1.5">
                                {aspectRatios.map(r => (
                                    <button
                                        key={r}
                                        onClick={() => setAspect(r)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex-1 ${aspect === r
                                            ? 'bg-neuro-500/15 border border-neuro-500/30 text-neuro-400'
                                            : 'bg-surface-2 border border-white/[0.06] text-white/50'
                                            }`}
                                    >
                                        {r}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <button
                            onClick={handleGenerate}
                            disabled={!prompt.trim() || loading}
                            className="btn-neuro w-full justify-center py-3"
                            id="image-generate-btn"
                        >
                            {loading ? '⟳ Generating...' : '✨ Generate'}
                        </button>
                    </div>
                </div>

                {/* Gallery */}
                <div className="flex-1">
                    {images.length === 0 ? (
                        <div className="neuro-glass-card p-12 text-center">
                            <div className="text-5xl mb-4">🖼️</div>
                            <h3 className="text-lg font-heading font-semibold text-white/50 mb-2">No images yet</h3>
                            <p className="text-white/30 text-sm">Enter a prompt and generate your first image</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                            {images.map(img => (
                                <div key={img.id} className="neuro-glass-card overflow-hidden group cursor-pointer">
                                    <div className="aspect-square bg-surface-2 relative">
                                        {(img.url || img.base64) && (
                                            <img
                                                src={img.url || img.base64}
                                                alt={img.prompt}
                                                className="w-full h-full object-cover"
                                            />
                                        )}
                                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                                            <p className="text-xs text-white/80 line-clamp-2">{img.prompt}</p>
                                        </div>
                                        <span className={`absolute top-2 right-2 w-2 h-2 rounded-full ${img.backend === 'dalle' ? 'bg-mode-openai' : img.backend === 'gemini' ? 'bg-mode-gemini' : 'bg-mode-n8n'
                                            }`} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function getStylePrefix(style: string): string {
    const map: Record<string, string> = {
        cyberpunk: 'In cyberpunk style with neon lights and futuristic urban aesthetic:',
        anime: 'In anime art style, highly detailed manga illustration:',
        photorealistic: 'Ultra photorealistic, 8K resolution, professional photography:',
        oilPainting: 'In the style of a classical oil painting, rich textures and colors:',
        watercolor: 'Soft watercolor painting, delicate washes and flowing colors:',
        pixelArt: '16-bit pixel art style, retro game aesthetic:',
        fantasy: 'Epic fantasy digital art, dramatic lighting, detailed:',
        minimalist: 'Minimalist design, clean lines, simple shapes, flat colors:',
    };
    return map[style] || '';
}
