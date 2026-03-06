import type { Metadata } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/Toast';
import CommandPalette from '@/components/CommandPalette';

export const metadata: Metadata = {
    title: 'NeuroforgAI × VoiceX — Programmable AI Platform',
    description: 'Unified AI super-platform. Chat, image generation, voice agents, PDF studio, study tools, and more.',
    keywords: ['ai platform', 'voice ai', 'ai agents', 'neuroforgai', 'voicex', 'pdf studio', 'studyforge'],
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en" className="dark">
            <body className="antialiased bg-surface-0 text-white min-h-screen">
                <ToastProvider>
                    {children}
                    <CommandPalette />
                </ToastProvider>
            </body>
        </html>
    );
}
