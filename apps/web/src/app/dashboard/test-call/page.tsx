'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function TestCallRedirect() {
    const router = useRouter();
    useEffect(() => {
        router.replace('/dashboard/agents');
    }, [router]);

    return (
        <div className="flex items-center justify-center h-64 text-white/30 text-sm animate-fade-in">
            Redirecting to VoiceX Agent...
        </div>
    );
}
