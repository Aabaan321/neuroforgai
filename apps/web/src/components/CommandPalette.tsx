'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { tokenManager } from '@/lib/token-manager';

interface CommandItem {
    id: string;
    label: string;
    icon: string;
    href?: string;
    action?: () => void;
    category: string;
}

export default function CommandPalette() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const router = useRouter();

    const commands: CommandItem[] = [
        // Navigation — Hub
        { id: 'hub', label: 'Hub Home', icon: '🧠', href: '/hub', category: 'Navigation' },
        { id: 'chat', label: 'AI Chat', icon: '💬', href: '/hub/chat', category: 'Navigation' },
        { id: 'image', label: 'Image Generation', icon: '🖼️', href: '/hub/image', category: 'Navigation' },
        { id: 'analyze', label: 'Image Analysis', icon: '🔍', href: '/hub/analyze', category: 'Navigation' },
        { id: 'voice', label: 'Voice Agent', icon: '🎙️', href: '/hub/speaking', category: 'Navigation' },
        { id: 'stt', label: 'Speech to Text', icon: '🎧', href: '/hub/speech-to-text', category: 'Navigation' },
        { id: 'tts', label: 'Text to Speech', icon: '📢', href: '/hub/text-to-speech', category: 'Navigation' },
        { id: 'pdf', label: 'PDF Studio', icon: '📄', href: '/hub/pdf-studio', category: 'Navigation' },
        { id: 'study', label: 'StudyForge', icon: '📚', href: '/hub/studyforge', category: 'Navigation' },
        { id: 'settings', label: 'Settings', icon: '⚙️', href: '/hub/settings', category: 'Navigation' },
        // Navigation — Dashboard
        { id: 'dashboard', label: 'VoiceX Dashboard', icon: '📊', href: '/dashboard', category: 'VoiceX' },
        { id: 'agents', label: 'Agents', icon: '🤖', href: '/dashboard/agents', category: 'VoiceX' },
        { id: 'calls', label: 'Call Logs', icon: '📞', href: '/dashboard/calls', category: 'VoiceX' },
        { id: 'analytics', label: 'Analytics', icon: '📈', href: '/dashboard/analytics', category: 'VoiceX' },
        // Navigation — ForgeStudio
        { id: 'studio', label: 'ForgeStudio', icon: '🔥', href: '/studio', category: 'ForgeStudio' },
        { id: 'studio-new', label: 'New Project', icon: '⚡', href: '/studio/new', category: 'ForgeStudio' },
        // Actions
        { id: 'lock', label: 'Lock Platform', icon: '🔒', category: 'Actions', action: () => { tokenManager.logout(); window.location.href = '/'; } },
        { id: 'switch-hub', label: 'Switch to NeuroforgAI', icon: '🧠', href: '/hub', category: 'Actions' },
        { id: 'switch-voicex', label: 'Switch to VoiceX', icon: '⚡', href: '/dashboard', category: 'Actions' },
        { id: 'switch-studio', label: 'Switch to ForgeStudio', icon: '🔥', href: '/studio', category: 'Actions' },
    ];

    const filtered = query.trim()
        ? commands.filter(c => c.label.toLowerCase().includes(query.toLowerCase()) || c.category.toLowerCase().includes(query.toLowerCase()))
        : commands;

    const grouped = filtered.reduce<Record<string, CommandItem[]>>((acc, item) => {
        (acc[item.category] = acc[item.category] || []).push(item);
        return acc;
    }, {});

    const flatFiltered = Object.values(grouped).flat();

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                setOpen(prev => !prev);
                setQuery('');
                setSelectedIndex(0);
            }
            if (e.key === 'Escape') {
                setOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Arrow key navigation
    const handleInputKeyDown = useCallback((e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex(prev => Math.min(prev + 1, flatFiltered.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex(prev => Math.max(prev - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const item = flatFiltered[selectedIndex];
            if (item) executeCommand(item);
        }
    }, [flatFiltered, selectedIndex]);

    const executeCommand = (item: CommandItem) => {
        setOpen(false);
        setQuery('');
        if (item.action) {
            item.action();
        } else if (item.href) {
            router.push(item.href);
        }
    };

    useEffect(() => {
        setSelectedIndex(0);
    }, [query]);

    if (!open) return null;

    let flatIndex = 0;

    return (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh]" onClick={() => setOpen(false)}>
            {/* Backdrop */}
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

            {/* Palette */}
            <div className="relative w-full max-w-lg rounded-2xl border border-white/[0.08] overflow-hidden shadow-2xl shadow-black/40 animate-slide-up"
                style={{ background: 'linear-gradient(180deg, #151520, #0E0E18)' }}
                onClick={e => e.stopPropagation()}>
                {/* Search Input */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.06]">
                    <span className="text-white/30 text-sm">🔍</span>
                    <input
                        type="text"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        placeholder="Search commands, pages..."
                        className="flex-1 bg-transparent text-sm text-white placeholder:text-white/25 outline-none"
                        autoFocus
                    />
                    <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-surface-4 text-white/25 font-mono">ESC</kbd>
                </div>

                {/* Results */}
                <div className="max-h-80 overflow-y-auto p-2">
                    {Object.entries(grouped).map(([category, items]) => (
                        <div key={category}>
                            <div className="px-2 py-1.5">
                                <span className="text-[10px] font-semibold text-white/20 uppercase tracking-wider">{category}</span>
                            </div>
                            {items.map(item => {
                                const currentIndex = flatIndex++;
                                const isSelected = currentIndex === selectedIndex;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => executeCommand(item)}
                                        onMouseEnter={() => setSelectedIndex(currentIndex)}
                                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${isSelected
                                            ? 'bg-neuro-500/10 text-white'
                                            : 'text-white/60 hover:bg-surface-3/50'
                                            }`}
                                    >
                                        <span className="text-base w-6 text-center">{item.icon}</span>
                                        <span className="flex-1 text-left">{item.label}</span>
                                        {isSelected && <span className="text-[10px] text-white/20">↵ Enter</span>}
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                    {flatFiltered.length === 0 && (
                        <div className="text-center py-8 text-white/20 text-sm">No results for &quot;{query}&quot;</div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-2 border-t border-white/[0.04] flex items-center gap-4 text-[10px] text-white/15">
                    <span>↑↓ Navigate</span>
                    <span>↵ Select</span>
                    <span>ESC Close</span>
                    <span className="ml-auto">⌘K to toggle</span>
                </div>
            </div>
        </div>
    );
}
