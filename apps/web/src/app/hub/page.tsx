'use client';
import Link from 'next/link';

const modules = [
    { href: '/hub/chat', icon: '💬', title: 'AI Chat', desc: 'Multi-backend chat with workflows or direct AI models', color: '#6C63FF', tag: 'Multi-Backend' },
    { href: '/hub/image', icon: '🖼️', title: 'Image Generation', desc: 'Create images with multiple AI backends', color: '#00D4FF', tag: 'Multi-Backend' },
    { href: '/hub/analyze', icon: '🔍', title: 'Image Analysis', desc: 'Analyze images with vision models', color: '#FF4B8B', tag: 'Multi-Backend' },
    { href: '/hub/speaking', icon: '🎙️', title: 'Voice Agent', desc: 'Real-time voice conversations powered by VoiceX v1', color: '#10B981' },
    { href: '/hub/speech-to-text', icon: '🎧', title: 'Speech to Text', desc: 'Transcribe audio with AI speech recognition', color: '#3B82F6' },
    { href: '/hub/text-to-speech', icon: '📢', title: 'Text to Speech', desc: 'Convert text to natural speech', color: '#FF6B2B' },
    { href: '/hub/pdf-studio', icon: '📄', title: 'PDF Studio', desc: 'Create, convert, merge and compress PDF documents', color: '#F59E0B', tag: 'New' },
    { href: '/hub/studyforge', icon: '📚', title: 'StudyForge', desc: 'AI study tool — summaries, flashcards, quizzes & more', color: '#8B5CF6', tag: 'New' },
];

export default function HubPage() {
    return (
        <div>
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-heading font-bold mb-2">
                    <span className="bg-gradient-to-r from-neuro-400 to-neuro-accent bg-clip-text text-transparent">NeuroforgAI</span>
                    <span className="text-white/30 text-lg ml-2">Hub</span>
                </h1>
                <p className="text-white/40 text-sm">All your AI tools in one place — select a module to get started</p>
            </div>

            {/* Module Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {modules.map((m) => (
                    <Link
                        key={m.href}
                        href={m.href}
                        className="neuro-glass-card p-6 group transition-all duration-300 hover:scale-[1.02] cursor-pointer"
                        style={{ ['--hover-color' as string]: m.color }}
                    >
                        <div className="flex items-start justify-between mb-4">
                            <div
                                className="w-11 h-11 rounded-xl flex items-center justify-center text-xl transition-all duration-300 group-hover:shadow-lg"
                                style={{
                                    background: `${m.color}15`,
                                    boxShadow: `0 0 0 rgba(0,0,0,0)`,
                                }}
                            >
                                {m.icon}
                            </div>
                            {m.tag && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{
                                    background: `${m.color}15`,
                                    color: m.color,
                                    border: `1px solid ${m.color}30`,
                                }}>
                                    {m.tag}
                                </span>
                            )}
                        </div>
                        <h3 className="text-base font-heading font-semibold mb-1 text-white group-hover:text-neuro-400 transition-colors">
                            {m.title}
                        </h3>
                        <p className="text-white/35 text-sm leading-relaxed">{m.desc}</p>
                    </Link>
                ))}
            </div>
        </div>
    );
}
