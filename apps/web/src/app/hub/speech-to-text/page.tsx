'use client';
import { useState, useRef } from 'react';

const OPENAI_KEY = '';

export default function STTPage() {
    const [isRecording, setIsRecording] = useState(false);
    const [transcript, setTranscript] = useState('');
    const [loading, setLoading] = useState(false);
    const [language, setLanguage] = useState('en');
    const [uploadedFile, setUploadedFile] = useState<File | null>(null);
    const [duration, setDuration] = useState(0);
    const [error, setError] = useState<string | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<any>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const languages = [
        { code: 'en', label: '🇺🇸 English' },
        { code: 'es', label: '🇪🇸 Spanish' },
        { code: 'fr', label: '🇫🇷 French' },
        { code: 'de', label: '🇩🇪 German' },
        { code: 'ja', label: '🇯🇵 Japanese' },
        { code: 'ar', label: '🇸🇦 Arabic' },
        { code: 'hi', label: '🇮🇳 Hindi' },
        { code: 'zh', label: '🇨🇳 Chinese' },
    ];

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];
            setDuration(0);
            setError(null);

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            mediaRecorder.onstop = () => {
                stream.getTracks().forEach(t => t.stop());
                if (timerRef.current) clearInterval(timerRef.current);
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                transcribeAudio(blob);
            };

            mediaRecorder.start();
            setIsRecording(true);
            timerRef.current = setInterval(() => setDuration(d => d + 1), 1000);
        } catch (err: any) {
            setError('Microphone access denied. Please allow microphone access.');
        }
    };

    const stopRecording = () => {
        mediaRecorderRef.current?.stop();
        setIsRecording(false);
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setUploadedFile(file);
            setError(null);
        }
    };

    const transcribeFile = () => {
        if (uploadedFile) transcribeAudio(uploadedFile);
    };

    const transcribeAudio = async (audioData: Blob | File) => {
        setLoading(true);
        setTranscript('');
        setError(null);

        try {
            const formData = new FormData();
            formData.append('file', audioData, 'audio.webm');
            formData.append('model', 'whisper-1');
            formData.append('language', language);
            formData.append('response_format', 'verbose_json');

            const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${OPENAI_KEY}` },
                body: formData,
            });

            const data = await res.json();
            if (data.error) {
                setError(data.error.message);
            } else {
                setTranscript(data.text || '');
            }
        } catch (err: any) {
            setError(err.message || 'Transcription failed');
        } finally {
            setLoading(false);
        }
    };

    const formatDuration = (secs: number) => {
        const m = Math.floor(secs / 60).toString().padStart(2, '0');
        const s = (secs % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    };

    return (
        <div className="animate-fade-in">
            <div className="mb-6">
                <h1 className="text-2xl font-heading font-bold">🎧 Speech to Text</h1>
                <p className="text-white/40 text-sm mt-1">Transcribe audio using OpenAI Whisper</p>
            </div>

            {error && (
                <div className="bg-accent-red/10 border border-accent-red/20 rounded-lg p-3 mb-6 text-sm text-accent-red animate-fade-in">
                    ❌ {error}
                </div>
            )}

            <div className="flex gap-6">
                {/* Left — Controls */}
                <div className="w-80 flex-shrink-0 space-y-4">
                    <div className="neuro-glass-card p-4 space-y-4">
                        {/* Language Selector */}
                        <div>
                            <label className="text-xs font-medium text-white/50 mb-2 block">🌍 Language</label>
                            <div className="grid grid-cols-2 gap-1.5">
                                {languages.map(l => (
                                    <button
                                        key={l.code}
                                        onClick={() => setLanguage(l.code)}
                                        className={`px-2 py-1.5 rounded-lg text-[11px] font-medium transition-all ${language === l.code
                                            ? 'bg-neuro-500/15 border border-neuro-500/30 text-neuro-400'
                                            : 'bg-surface-2 border border-white/[0.06] text-white/50'
                                            }`}
                                    >
                                        {l.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Record */}
                        <div className="text-center py-4">
                            <button
                                onClick={isRecording ? stopRecording : startRecording}
                                disabled={loading}
                                className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center text-3xl transition-all duration-300 ${isRecording
                                    ? 'bg-accent-red/20 border-2 border-accent-red animate-pulse-glow'
                                    : 'border-2 border-neuro-500/30 hover:scale-105 hover:border-neuro-500/60'
                                    }`}
                                style={{
                                    background: isRecording ? undefined : 'linear-gradient(135deg, rgba(108,99,255,0.1), rgba(0,212,255,0.1))',
                                }}
                                id="record-btn"
                            >
                                {isRecording ? '⏹️' : '🎤'}
                            </button>
                            <p className="text-sm font-heading mt-3">
                                {isRecording ? (
                                    <span className="text-accent-red font-mono">{formatDuration(duration)} Recording...</span>
                                ) : (
                                    <span className="text-white/40">Click to record</span>
                                )}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <div className="flex-1 h-px bg-white/[0.06]" />
                            <span className="text-[10px] text-white/20">OR</span>
                            <div className="flex-1 h-px bg-white/[0.06]" />
                        </div>

                        {/* Upload */}
                        <div>
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="border-2 border-dashed border-white/10 rounded-xl p-4 text-center cursor-pointer hover:border-neuro-500/30 transition-colors"
                            >
                                <div className="text-xl mb-1">📁</div>
                                <p className="text-xs text-white/40">
                                    {uploadedFile ? uploadedFile.name : 'Upload audio file'}
                                </p>
                                <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileUpload} className="hidden" />
                            </div>
                            {uploadedFile && (
                                <button onClick={transcribeFile} disabled={loading} className="btn-neuro w-full justify-center mt-2 py-2">
                                    {loading ? '⟳ Transcribing...' : '📝 Transcribe File'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right — Transcript */}
                <div className="flex-1">
                    <div className="neuro-glass-card p-6 min-h-[400px]">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-heading font-semibold">📝 Transcript</h3>
                            {transcript && (
                                <button onClick={() => navigator.clipboard.writeText(transcript)} className="btn-ghost text-xs">
                                    📋 Copy
                                </button>
                            )}
                        </div>
                        {loading ? (
                            <div className="flex items-center justify-center h-60">
                                <div className="text-center">
                                    <div className="text-4xl mb-3 animate-pulse-glow">🎧</div>
                                    <p className="text-white/40 text-sm">Transcribing audio...</p>
                                </div>
                            </div>
                        ) : transcript ? (
                            <div className="text-sm text-white/80 leading-relaxed whitespace-pre-wrap">
                                {transcript}
                            </div>
                        ) : (
                            <div className="flex items-center justify-center h-60">
                                <div className="text-center">
                                    <div className="text-4xl mb-3">🎧</div>
                                    <p className="text-white/30 text-sm">Record audio or upload a file to transcribe</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
