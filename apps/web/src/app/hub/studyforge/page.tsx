'use client';
import { useState, useRef, useCallback } from 'react';
import { tokenManager } from '@/lib/token-manager';

type StudyMode = 'summary' | 'flashcards' | 'quiz' | 'explain' | 'outline' | 'keyconcepts';

const modes: { id: StudyMode; label: string; icon: string; desc: string }[] = [
    { id: 'summary', label: 'Smart Summary', icon: '📝', desc: 'AI-generated summaries' },
    { id: 'flashcards', label: 'Flashcards', icon: '🃏', desc: 'Interactive flip cards' },
    { id: 'quiz', label: 'Practice Quiz', icon: '📋', desc: 'Test your knowledge' },
    { id: 'explain', label: 'Explain Like I\'m 5', icon: '🧒', desc: 'Simplified explanation' },
    { id: 'outline', label: 'Study Outline', icon: '📑', desc: 'Structured outline' },
    { id: 'keyconcepts', label: 'Key Concepts', icon: '💡', desc: 'Extract key terms' },
];

interface Notebook { id: string; name: string; sources: { name: string; content: string; type: 'text' | 'file' }[]; createdAt: Date; }
interface Flashcard { front: string; back: string; }
interface QuizQuestion { question: string; type: 'mcq' | 'truefalse' | 'short'; options?: string[]; }

export default function StudyForgePage() {
    const [notebooks, setNotebooks] = useState<Notebook[]>([]);
    const [activeNotebook, setActiveNotebook] = useState<Notebook | null>(null);
    const [sourceText, setSourceText] = useState('');
    const [sourceName, setSourceName] = useState('');
    const [activeMode, setActiveMode] = useState<StudyMode>('summary');
    const [result, setResult] = useState('');
    const [processing, setProcessing] = useState(false);
    const [showNewNotebook, setShowNewNotebook] = useState(false);
    const [newNotebookName, setNewNotebookName] = useState('');
    const [showAddSource, setShowAddSource] = useState(false);
    const [customQuestion, setCustomQuestion] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // ─── Flashcard State ─────────────────────────────────────────────
    const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
    const [currentCard, setCurrentCard] = useState(0);
    const [cardFlipped, setCardFlipped] = useState(false);
    const [knownCards, setKnownCards] = useState<Set<number>>(new Set());
    const [unknownCards, setUnknownCards] = useState<Set<number>>(new Set());

    // ─── Quiz State ──────────────────────────────────────────────────
    const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
    const [currentQ, setCurrentQ] = useState(0);
    const [userAnswers, setUserAnswers] = useState<string[]>([]);
    const [quizSubmitted, setQuizSubmitted] = useState(false);
    const [quizFeedback, setQuizFeedback] = useState('');
    const [quizScoring, setQuizScoring] = useState(false);

    const OPENAI_KEY = '';

    const createNotebook = () => {
        if (!newNotebookName.trim()) return;
        const nb: Notebook = { id: Date.now().toString(), name: newNotebookName, sources: [], createdAt: new Date() };
        setNotebooks(prev => [...prev, nb]);
        setActiveNotebook(nb);
        setShowNewNotebook(false);
        setNewNotebookName('');
    };

    const deleteNotebook = (id: string) => {
        setNotebooks(prev => prev.filter(n => n.id !== id));
        if (activeNotebook?.id === id) setActiveNotebook(null);
    };

    const addTextSource = () => {
        if (!activeNotebook || !sourceText.trim()) return;
        const updated = { ...activeNotebook, sources: [...activeNotebook.sources, { name: sourceName || `Source ${activeNotebook.sources.length + 1}`, content: sourceText, type: 'text' as const }] };
        setActiveNotebook(updated);
        setNotebooks(prev => prev.map(n => n.id === updated.id ? updated : n));
        setSourceText(''); setSourceName(''); setShowAddSource(false);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !activeNotebook) return;
        const text = await file.text();
        const updated = { ...activeNotebook, sources: [...activeNotebook.sources, { name: file.name, content: text, type: 'file' as const }] };
        setActiveNotebook(updated);
        setNotebooks(prev => prev.map(n => n.id === updated.id ? updated : n));
    };

    const removeSource = (index: number) => {
        if (!activeNotebook) return;
        const updated = { ...activeNotebook, sources: activeNotebook.sources.filter((_, i) => i !== index) };
        setActiveNotebook(updated);
        setNotebooks(prev => prev.map(n => n.id === updated.id ? updated : n));
    };

    const callAI = async (system: string, user: string): Promise<string> => {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
            body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: 3000, temperature: 0.7 }),
        });
        const data = await res.json();
        tokenManager.recordUsage('studyforge', 0.02);
        return data.choices?.[0]?.message?.content || '';
    };

    const getAllContent = () => activeNotebook!.sources.map(s => `--- ${s.name} ---\n${s.content}`).join('\n\n');

    // ─── Generate Flashcards ──────────────────────────────────────────
    const generateFlashcards = async () => {
        setProcessing(true); setFlashcards([]); setCurrentCard(0); setCardFlipped(false); setKnownCards(new Set()); setUnknownCards(new Set());
        try {
            const raw = await callAI(
                'You generate study flashcards. Return ONLY valid JSON — an array of objects with "front" and "back" keys. No markdown, no explanation. Example: [{"front":"What is X?","back":"X is..."}]',
                `Generate 12 flashcards from this material:\n\n${getAllContent()}`
            );
            const cleaned = raw.replace(/```json\n?/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(cleaned);
            setFlashcards(parsed);
        } catch (e) { setResult('Error generating flashcards. Try again.'); }
        setProcessing(false);
    };

    // ─── Generate Quiz ───────────────────────────────────────────────
    const generateQuiz = async () => {
        setProcessing(true); setQuizQuestions([]); setCurrentQ(0); setUserAnswers([]); setQuizSubmitted(false); setQuizFeedback('');
        try {
            const raw = await callAI(
                'You generate quiz questions. Return ONLY valid JSON — an array of objects. Each has: "question" (string), "type" ("mcq" | "truefalse" | "short"), and "options" (array of strings, only for mcq and truefalse). For mcq provide 4 options. For truefalse provide ["True","False"]. For short, omit options. Generate 8 questions. No markdown.',
                `Generate a practice quiz from:\n\n${getAllContent()}`
            );
            const cleaned = raw.replace(/```json\n?/g, '').replace(/```/g, '').trim();
            const parsed: QuizQuestion[] = JSON.parse(cleaned);
            setQuizQuestions(parsed);
            setUserAnswers(new Array(parsed.length).fill(''));
        } catch (e) { setResult('Error generating quiz. Try again.'); }
        setProcessing(false);
    };

    // ─── Submit Quiz for AI Scoring ──────────────────────────────────
    const submitQuiz = async () => {
        setQuizScoring(true);
        const formatted = quizQuestions.map((q, i) => `Question ${i + 1}: ${q.question}\nUser's Answer: ${userAnswers[i] || '(no answer)'}`).join('\n\n');
        try {
            const feedback = await callAI(
                `You are a study assistant. The student just took a quiz based on their study material. Grade each answer as ✅ Correct, ❌ Incorrect, or ⚠️ Partially Correct. Then give:
1. Overall Score (e.g. 6/8)
2. Score Percentage
3. For each wrong answer, explain the correct answer
4. 3 specific study tips to improve
5. A short encouraging message

Format clearly with headers and emojis.`,
                `Source Material:\n${getAllContent()}\n\n--- QUIZ ANSWERS ---\n${formatted}`
            );
            setQuizFeedback(feedback);
            setQuizSubmitted(true);
        } catch { setQuizFeedback('Error scoring quiz.'); setQuizSubmitted(true); }
        setQuizScoring(false);
    };

    // ─── Generate Other Modes ────────────────────────────────────────
    const generateContent = async (question?: string) => {
        if (!activeNotebook || activeNotebook.sources.length === 0) return;
        setProcessing(true); setResult('');
        const prompts: Record<string, string> = {
            summary: 'Provide a concise, well-structured summary. Use bullet points and bold key terms.',
            explain: 'Explain in the simplest terms, like explaining to a 5-year-old. Use analogies and everyday examples.',
            outline: 'Create a hierarchical study outline with main topics (I, II, III), sub-topics (A, B, C), and details (1, 2, 3).',
            keyconcepts: 'Extract key concepts. For each: **Term:** [name] **Definition:** [definition] **Why it matters:** [context]. List at least 8.',
        };
        const sys = question ? 'You are a study assistant. Answer based on the source material.' : `You are StudyForge. ${prompts[activeMode] || ''}`;
        const usr = question ? `Source:\n${getAllContent()}\n\nQuestion: ${question}` : `Source:\n\n${getAllContent()}`;
        try {
            const r = await callAI(sys, usr);
            setResult(r);
        } catch (e: any) { setResult('Error: ' + e.message); }
        setProcessing(false);
    };

    const handleGenerate = () => {
        setResult('');
        if (activeMode === 'flashcards') return generateFlashcards();
        if (activeMode === 'quiz') return generateQuiz();
        generateContent();
    };

    // ─── Flashcard Handlers ──────────────────────────────────────────
    const markCard = (known: boolean) => {
        if (known) {
            setKnownCards(prev => { const s = new Set(prev); s.add(currentCard); return s; });
            setUnknownCards(prev => { const s = new Set(prev); s.delete(currentCard); return s; });
        } else {
            setUnknownCards(prev => { const s = new Set(prev); s.add(currentCard); return s; });
            setKnownCards(prev => { const s = new Set(prev); s.delete(currentCard); return s; });
        }
        setCardFlipped(false);
        if (currentCard < flashcards.length - 1) setCurrentCard(prev => prev + 1);
    };

    // ─── Render ──────────────────────────────────────────────────────
    return (
        <div className="animate-fade-in">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-heading font-bold">📚 StudyForge</h1>
                    <p className="text-white/40 text-sm mt-1">Upload notes, generate summaries, flashcards, quizzes & more</p>
                </div>
            </div>

            {!activeNotebook ? (
                /* ── Notebook List ────────────────────────────────── */
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-semibold">Your Notebooks</h2>
                        <button onClick={() => setShowNewNotebook(true)} className="btn-neuro">＋ New Notebook</button>
                    </div>
                    {showNewNotebook && (
                        <div className="neuro-glass-card p-5 animate-slide-up space-y-3">
                            <h3 className="text-sm font-semibold">Create Notebook</h3>
                            <input value={newNotebookName} onChange={e => setNewNotebookName(e.target.value)} onKeyDown={e => e.key === 'Enter' && createNotebook()} className="input-neuro" placeholder="e.g. Biology 101" autoFocus />
                            <div className="flex gap-2 justify-end">
                                <button onClick={() => setShowNewNotebook(false)} className="btn-secondary text-sm">Cancel</button>
                                <button onClick={createNotebook} className="btn-neuro text-sm">Create</button>
                            </div>
                        </div>
                    )}
                    {notebooks.length === 0 ? (
                        <div className="neuro-glass-card p-12 text-center">
                            <span className="text-5xl block mb-4">📓</span>
                            <h3 className="text-lg font-semibold mb-2">No notebooks yet</h3>
                            <p className="text-white/40 text-sm mb-4">Create a notebook to start uploading study materials</p>
                            <button onClick={() => setShowNewNotebook(true)} className="btn-neuro mx-auto">Create First Notebook</button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {notebooks.map(nb => (
                                <div key={nb.id} className="neuro-glass-card p-5 cursor-pointer hover:border-neuro-500/20 transition-all group" onClick={() => { setActiveNotebook(nb); setResult(''); setFlashcards([]); setQuizQuestions([]); }}>
                                    <div className="flex items-start justify-between mb-3">
                                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-neuro-500/20 to-indigo-500/20 border border-neuro-500/10 flex items-center justify-center text-lg">📓</div>
                                        <button onClick={e => { e.stopPropagation(); deleteNotebook(nb.id); }} className="opacity-0 group-hover:opacity-100 transition-opacity text-accent-red/60 hover:text-accent-red text-xs px-2 py-1">Delete</button>
                                    </div>
                                    <h3 className="font-semibold text-base mb-1">{nb.name}</h3>
                                    <p className="text-white/30 text-xs mb-3">{nb.sources.length} source{nb.sources.length !== 1 ? 's' : ''}</p>
                                    <div className="text-[10px] text-white/20 pt-2 border-t border-white/[0.04]">Created {nb.createdAt.toLocaleDateString()}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ) : (
                /* ── Active Notebook ─────────────────────────────── */
                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <button onClick={() => { setActiveNotebook(null); setResult(''); setFlashcards([]); setQuizQuestions([]); setQuizSubmitted(false); }} className="btn-ghost text-sm">← Back</button>
                        <div className="flex-1">
                            <h2 className="text-lg font-bold">{activeNotebook.name}</h2>
                            <p className="text-white/30 text-xs">{activeNotebook.sources.length} source{activeNotebook.sources.length !== 1 ? 's' : ''}</p>
                        </div>
                        <button onClick={() => setShowAddSource(true)} className="btn-neuro text-sm">＋ Add Source</button>
                    </div>

                    {showAddSource && (
                        <div className="neuro-glass-card p-5 animate-slide-up space-y-3">
                            <h3 className="text-sm font-semibold text-neuro-400">Add Study Material</h3>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-2">
                                    <input value={sourceName} onChange={e => setSourceName(e.target.value)} className="input-neuro text-xs" placeholder="Source name" />
                                    <textarea value={sourceText} onChange={e => setSourceText(e.target.value)} className="input-neuro text-xs min-h-[140px] resize-none" placeholder="Paste your notes..." />
                                    <button onClick={addTextSource} disabled={!sourceText.trim()} className="btn-neuro w-full text-xs">📝 Add Text</button>
                                </div>
                                <div className="flex flex-col items-center justify-center border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-neuro-500/30 transition-colors" onClick={() => fileInputRef.current?.click()}>
                                    <span className="text-3xl mb-2">📁</span>
                                    <p className="text-xs text-white/40">Upload .txt or .md</p>
                                    <input ref={fileInputRef} type="file" accept=".txt,.md,.text" onChange={handleFileUpload} className="hidden" />
                                </div>
                            </div>
                            <button onClick={() => setShowAddSource(false)} className="text-xs text-white/30 hover:text-white/50">Cancel</button>
                        </div>
                    )}

                    {activeNotebook.sources.length > 0 && (
                        <div className="flex gap-2 flex-wrap">
                            {activeNotebook.sources.map((s, i) => (
                                <div key={i} className="flex items-center gap-2 bg-surface-2 rounded-lg px-3 py-1.5 border border-white/[0.06] text-xs group">
                                    <span>{s.type === 'file' ? '📄' : '📝'}</span>
                                    <span className="text-white/60">{s.name}</span>
                                    <span className="text-white/20">({Math.round(s.content.length / 100) / 10}k)</span>
                                    <button onClick={() => removeSource(i)} className="text-accent-red/50 hover:text-accent-red opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                                </div>
                            ))}
                        </div>
                    )}

                    {activeNotebook.sources.length === 0 ? (
                        <div className="neuro-glass-card p-10 text-center">
                            <span className="text-4xl block mb-3">📄</span>
                            <h3 className="text-base font-semibold mb-2">Add your study materials</h3>
                            <p className="text-white/40 text-sm">Paste notes or upload text files</p>
                        </div>
                    ) : (
                        <>
                            {/* Mode Selector */}
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                                {modes.map(m => (
                                    <button key={m.id} onClick={() => { setActiveMode(m.id); setResult(''); setFlashcards([]); setQuizQuestions([]); setQuizSubmitted(false); setQuizFeedback(''); }}
                                        className={`p-3 rounded-xl text-center transition-all duration-200 ${activeMode === m.id ? 'bg-neuro-500/15 border border-neuro-500/30 text-neuro-400' : 'bg-surface-2 border border-white/[0.06] text-white/50 hover:text-white/70 hover:border-white/[0.1]'}`}>
                                        <span className="text-xl block mb-1">{m.icon}</span>
                                        <span className="text-[11px] font-medium">{m.label}</span>
                                    </button>
                                ))}
                            </div>

                            {/* Custom Q&A */}
                            {activeMode !== 'flashcards' && activeMode !== 'quiz' && (
                                <div className="flex gap-2">
                                    <input value={customQuestion} onChange={e => setCustomQuestion(e.target.value)} onKeyDown={e => e.key === 'Enter' && customQuestion.trim() && generateContent(customQuestion)}
                                        className="input-neuro flex-1 text-sm" placeholder="Ask anything about your sources..." />
                                    <button onClick={() => { generateContent(customQuestion); setCustomQuestion(''); }} disabled={processing || !customQuestion.trim()} className="btn-neuro px-5">Ask</button>
                                </div>
                            )}

                            {/* Generate Button */}
                            {activeMode !== 'flashcards' || flashcards.length === 0 ? (
                                activeMode !== 'quiz' || quizQuestions.length === 0 ? (
                                    <button onClick={handleGenerate} disabled={processing} className="btn-neuro w-full justify-center py-3 text-sm">
                                        {processing ? '⟳ Generating...' : `${modes.find(m => m.id === activeMode)?.icon} Generate ${modes.find(m => m.id === activeMode)?.label}`}
                                    </button>
                                ) : null
                            ) : null}

                            {/* ── FLASHCARD UI ── */}
                            {activeMode === 'flashcards' && flashcards.length > 0 && (
                                <div className="space-y-4 animate-fade-in">
                                    {/* Progress */}
                                    <div className="flex items-center justify-between text-xs text-white/40">
                                        <span>Card {currentCard + 1} of {flashcards.length}</span>
                                        <div className="flex gap-3">
                                            <span className="text-accent-green">✅ {knownCards.size} known</span>
                                            <span className="text-accent-red">❌ {unknownCards.size} learning</span>
                                            <span>📋 {flashcards.length - knownCards.size - unknownCards.size} unseen</span>
                                        </div>
                                    </div>
                                    <div className="w-full h-1.5 bg-surface-4 rounded-full overflow-hidden">
                                        <div className="h-full bg-gradient-to-r from-neuro-500 to-neuro-accent rounded-full transition-all" style={{ width: `${((knownCards.size + unknownCards.size) / flashcards.length) * 100}%` }} />
                                    </div>

                                    {/* Card */}
                                    <div onClick={() => setCardFlipped(!cardFlipped)}
                                        className="neuro-glass-card p-8 min-h-[240px] flex flex-col items-center justify-center cursor-pointer transition-all hover:border-neuro-500/20 relative"
                                        style={{ perspective: '1000px' }}>
                                        <div className="absolute top-3 right-3 text-[10px] text-white/20">{cardFlipped ? 'ANSWER' : 'QUESTION'} · Click to flip</div>
                                        {!cardFlipped ? (
                                            <div className="text-center">
                                                <span className="text-3xl block mb-4">🤔</span>
                                                <p className="text-lg font-medium leading-relaxed">{flashcards[currentCard].front}</p>
                                            </div>
                                        ) : (
                                            <div className="text-center animate-fade-in">
                                                <span className="text-3xl block mb-4">💡</span>
                                                <p className="text-base text-white/80 leading-relaxed">{flashcards[currentCard].back}</p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Controls */}
                                    <div className="flex items-center justify-center gap-3">
                                        <button onClick={() => { setCardFlipped(false); setCurrentCard(Math.max(0, currentCard - 1)); }}
                                            disabled={currentCard === 0} className="btn-ghost px-4 py-2 text-sm">← Prev</button>
                                        <button onClick={() => markCard(false)}
                                            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-accent-red/10 border border-accent-red/20 text-accent-red hover:bg-accent-red/20 transition-all">
                                            ❌ Still Learning
                                        </button>
                                        <button onClick={() => markCard(true)}
                                            className="px-5 py-2.5 rounded-xl text-sm font-medium bg-accent-green/10 border border-accent-green/20 text-accent-green hover:bg-accent-green/20 transition-all">
                                            ✅ Got It
                                        </button>
                                        <button onClick={() => { setCardFlipped(false); setCurrentCard(Math.min(flashcards.length - 1, currentCard + 1)); }}
                                            disabled={currentCard === flashcards.length - 1} className="btn-ghost px-4 py-2 text-sm">Next →</button>
                                    </div>

                                    {/* Score Summary */}
                                    {(knownCards.size + unknownCards.size) === flashcards.length && (
                                        <div className="neuro-glass-card p-6 text-center animate-slide-up">
                                            <h3 className="text-lg font-bold mb-2">🎉 All Cards Reviewed!</h3>
                                            <div className="flex justify-center gap-6 mb-4">
                                                <div><span className="text-2xl font-bold text-accent-green block">{knownCards.size}</span><span className="text-xs text-white/40">Known</span></div>
                                                <div><span className="text-2xl font-bold text-accent-red block">{unknownCards.size}</span><span className="text-xs text-white/40">Learning</span></div>
                                                <div><span className="text-2xl font-bold text-neuro-400 block">{Math.round((knownCards.size / flashcards.length) * 100)}%</span><span className="text-xs text-white/40">Mastery</span></div>
                                            </div>
                                            <button onClick={() => { setCurrentCard(0); setCardFlipped(false); setKnownCards(new Set()); setUnknownCards(new Set()); }} className="btn-neuro text-sm">🔄 Study Again</button>
                                        </div>
                                    )}

                                    <button onClick={() => { setFlashcards([]); setCurrentCard(0); }} className="text-xs text-white/25 hover:text-white/50 block text-center">↻ Generate new flashcards</button>
                                </div>
                            )}

                            {/* ── QUIZ UI ── */}
                            {activeMode === 'quiz' && quizQuestions.length > 0 && !quizSubmitted && (
                                <div className="space-y-4 animate-fade-in">
                                    {/* Progress */}
                                    <div className="flex items-center justify-between text-xs text-white/40">
                                        <span>Question {currentQ + 1} of {quizQuestions.length}</span>
                                        <span>{userAnswers.filter(a => a.trim()).length} / {quizQuestions.length} answered</span>
                                    </div>
                                    <div className="w-full h-1.5 bg-surface-4 rounded-full overflow-hidden">
                                        <div className="h-full bg-gradient-to-r from-neuro-500 to-neuro-accent rounded-full transition-all" style={{ width: `${((currentQ + 1) / quizQuestions.length) * 100}%` }} />
                                    </div>

                                    {/* Question Card */}
                                    <div className="neuro-glass-card p-6 space-y-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${quizQuestions[currentQ].type === 'mcq' ? 'bg-neuro-500/10 text-neuro-400' : quizQuestions[currentQ].type === 'truefalse' ? 'bg-amber-500/10 text-amber-400' : 'bg-cyan-500/10 text-cyan-400'}`}>
                                                {quizQuestions[currentQ].type === 'mcq' ? 'Multiple Choice' : quizQuestions[currentQ].type === 'truefalse' ? 'True / False' : 'Short Answer'}
                                            </span>
                                        </div>
                                        <h3 className="text-base font-medium leading-relaxed">{quizQuestions[currentQ].question}</h3>

                                        {/* MCQ / True-False Options */}
                                        {(quizQuestions[currentQ].type === 'mcq' || quizQuestions[currentQ].type === 'truefalse') && quizQuestions[currentQ].options && (
                                            <div className="space-y-2">
                                                {quizQuestions[currentQ].options!.map((opt, oi) => (
                                                    <button key={oi} onClick={() => { const a = [...userAnswers]; a[currentQ] = opt; setUserAnswers(a); }}
                                                        className={`w-full text-left p-3 rounded-xl text-sm transition-all border ${userAnswers[currentQ] === opt
                                                            ? 'border-neuro-500/40 bg-neuro-500/15 text-neuro-400'
                                                            : 'border-white/[0.06] bg-surface-2 text-white/60 hover:border-white/[0.1]'
                                                            }`}>
                                                        <span className="font-mono text-xs text-white/30 mr-2">{String.fromCharCode(65 + oi)}.</span>
                                                        {opt}
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {/* Short Answer */}
                                        {quizQuestions[currentQ].type === 'short' && (
                                            <textarea value={userAnswers[currentQ] || ''} onChange={e => { const a = [...userAnswers]; a[currentQ] = e.target.value; setUserAnswers(a); }}
                                                className="input-neuro text-sm min-h-[80px] resize-none" placeholder="Type your answer..." />
                                        )}
                                    </div>

                                    {/* Navigation */}
                                    <div className="flex items-center justify-between">
                                        <button onClick={() => setCurrentQ(Math.max(0, currentQ - 1))} disabled={currentQ === 0} className="btn-ghost text-sm">← Previous</button>
                                        <div className="flex gap-1">
                                            {quizQuestions.map((_, i) => (
                                                <button key={i} onClick={() => setCurrentQ(i)}
                                                    className={`w-7 h-7 rounded-full text-[10px] font-medium transition-all ${currentQ === i ? 'bg-neuro-500 text-white' : userAnswers[i]?.trim() ? 'bg-neuro-500/20 text-neuro-400' : 'bg-surface-3 text-white/30'}`}>
                                                    {i + 1}
                                                </button>
                                            ))}
                                        </div>
                                        {currentQ < quizQuestions.length - 1 ? (
                                            <button onClick={() => setCurrentQ(currentQ + 1)} className="btn-ghost text-sm">Next →</button>
                                        ) : (
                                            <button onClick={submitQuiz} disabled={quizScoring || userAnswers.filter(a => a.trim()).length === 0}
                                                className="btn-neuro text-sm">
                                                {quizScoring ? '⟳ Scoring...' : '📊 Submit Quiz'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* ── QUIZ RESULTS ── */}
                            {activeMode === 'quiz' && quizSubmitted && (
                                <div className="space-y-4 animate-fade-in">
                                    <div className="neuro-glass-card p-6">
                                        <h3 className="text-lg font-bold mb-4 text-neuro-400">📊 Quiz Results</h3>
                                        <div className="prose prose-invert prose-sm max-w-none text-white/80 leading-relaxed whitespace-pre-wrap">
                                            {quizFeedback}
                                        </div>
                                    </div>
                                    <div className="flex gap-3 justify-center">
                                        <button onClick={() => { setQuizQuestions([]); setQuizSubmitted(false); setQuizFeedback(''); }} className="btn-neuro text-sm">
                                            🔄 Generate New Quiz
                                        </button>
                                        <button onClick={() => { setCurrentQ(0); setQuizSubmitted(false); setUserAnswers(new Array(quizQuestions.length).fill('')); setQuizFeedback(''); }} className="btn-secondary text-sm">
                                            ↻ Retry Same Quiz
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* ── TEXT RESULT (summary, outline, etc.) ── */}
                            {result && activeMode !== 'flashcards' && activeMode !== 'quiz' && (
                                <div className="neuro-glass-card p-6 animate-slide-up">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-sm font-semibold text-neuro-400">{modes.find(m => m.id === activeMode)?.icon} {modes.find(m => m.id === activeMode)?.label}</h3>
                                        <button onClick={() => navigator.clipboard.writeText(result)} className="btn-ghost text-xs px-2 py-1">📋 Copy</button>
                                    </div>
                                    <div className="prose prose-invert prose-sm max-w-none text-white/80 leading-relaxed whitespace-pre-wrap">{result}</div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
