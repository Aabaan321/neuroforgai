import { FastifyInstance } from 'fastify';
import { prisma } from '../config/database';
import { config } from '../config';
import { WebSocket as WS } from 'ws';
import OpenAI from 'openai';

const openai = new OpenAI({ apiKey: config.OPENAI_API_KEY });

/**
 * Ultra-low-latency test call handler
 * 
 * Optimizations for sub-500ms first-byte response:
 * 1. Deepgram utterance_end_ms = 1000 (fast endpoint detection)
 * 2. Sentence-level TTS — starts synthesizing first sentence before LLM finishes
 * 3. Audio chunks streamed immediately as they're generated
 * 4. No intermediate JSON — binary audio streamed directly
 */
export async function testCallRoutes(fastify: FastifyInstance) {
    fastify.get('/v1/test-call/:agentId', { websocket: true }, (socket, request) => {
        const { agentId } = request.params as { agentId: string };

        prisma.agent.findUnique({ where: { id: agentId } }).then(agent => {
            if (!agent) {
                socket.send(JSON.stringify({ type: 'error', message: 'Agent not found' }));
                socket.close(1008, 'Agent not found');
                return;
            }

            console.log(`[TestCall] Started for agent "${agent.name}"`);

            // State
            const conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
            let deepgramSocket: WS | null = null;
            let isProcessing = false;
            let currentUtterance = '';
            let silenceTimer: NodeJS.Timeout | null = null;
            let isSpeaking = false;

            socket.send(JSON.stringify({
                type: 'connected',
                agent: { id: agent.id, name: agent.name },
            }));

            // ─── Deepgram STT (optimized for speed) ───
            function connectDeepgram() {
                if (!config.DEEPGRAM_API_KEY) {
                    socket.send(JSON.stringify({ type: 'error', message: 'Deepgram API key required for voice mode' }));
                    return;
                }

                const dgUrl = 'wss://api.deepgram.com/v1/listen?' + new URLSearchParams({
                    model: 'nova-3',
                    language: 'en-US',
                    smart_format: 'true',
                    interim_results: 'true',
                    utterance_end_ms: '1000',   // Fast endpoint — 1 second silence = done speaking
                    vad_events: 'true',
                    endpointing: '300',         // 300ms endpointing for fast turn detection
                    encoding: 'linear16',
                    sample_rate: '16000',
                    channels: '1',
                }).toString();

                deepgramSocket = new WS(dgUrl, {
                    headers: { Authorization: `Token ${config.DEEPGRAM_API_KEY}` },
                });

                deepgramSocket.on('open', () => {
                    console.log('[TestCall] Deepgram connected successfully. Sending stt_ready to browser.');
                    socket.send(JSON.stringify({ type: 'stt_ready' }));
                });

                // Capture unexpected HTTP responses from Deepgram (like 401 Unauthorized or 429 Rate Limit)
                deepgramSocket.on('unexpected-response', (req, res) => {
                    console.error(`[TestCall] Deepgram unexpected response: ${res.statusCode} ${res.statusMessage}`);
                    socket.send(JSON.stringify({ type: 'error', message: `Deepgram Error: ${res.statusCode}` }));
                });
                deepgramSocket.on('message', (data: Buffer) => {
                    try {
                        const response = JSON.parse(data.toString());

                        if (response.type === 'UtteranceEnd') {
                            if (currentUtterance.trim() && !isProcessing) {
                                const text = currentUtterance.trim();
                                currentUtterance = '';
                                processUserSpeech(text);
                            }
                            return;
                        }

                        const alt = response.channel?.alternatives?.[0];
                        if (!alt?.transcript) return;

                        if (response.is_final) {
                            currentUtterance += ' ' + alt.transcript;
                            // Send status update (no transcript text shown — voice only)
                            socket.send(JSON.stringify({ type: 'user_speaking' }));

                            // Reset silence timer for fast turnaround
                            if (silenceTimer) clearTimeout(silenceTimer);
                            silenceTimer = setTimeout(() => {
                                if (currentUtterance.trim() && !isProcessing) {
                                    const text = currentUtterance.trim();
                                    currentUtterance = '';
                                    processUserSpeech(text);
                                }
                            }, 1000);
                        }
                    } catch (err) {
                        console.error('[TestCall] Deepgram parse error:', err);
                    }
                });

                deepgramSocket.on('error', (err) => {
                    console.error('[TestCall] Deepgram connection error:', err);
                    socket.send(JSON.stringify({ type: 'error', message: 'Voice connection failed' }));
                });

                deepgramSocket.on('close', (code, reason) => {
                    console.log(`[TestCall] Deepgram disconnected. Code: ${code}, Reason: ${reason.toString()}`);
                });
            }

            // ─── Process user speech → LLM → TTS (sentence-streamed) ───
            async function processUserSpeech(text: string) {
                if (isProcessing || !text) return;
                isProcessing = true;
                isSpeaking = true;

                const t0 = Date.now();
                conversationHistory.push({ role: 'user', content: text });
                socket.send(JSON.stringify({ type: 'status', state: 'thinking' }));

                try {
                    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
                        {
                            role: 'system',
                            content: agent.systemPrompt + '\n\nIMPORTANT: Keep responses concise and conversational. You are on a voice call — speak naturally and briefly. Aim for 1-3 sentences per response.',
                        },
                    ];

                    // Last 10 exchanges for speed
                    for (const h of conversationHistory.slice(-10)) {
                        messages.push(h);
                    }

                    let modelId = 'gpt-4o-mini';
                    let temperature = 0.7;
                    try {
                        const llmConf = typeof agent.llmConfig === 'string' ? JSON.parse(agent.llmConfig) : agent.llmConfig;
                        if (llmConf?.model) modelId = llmConf.model;
                        if (llmConf?.temperature !== undefined) temperature = llmConf.temperature;
                    } catch (e) { }

                    // Determine if model supports temperature (o1 models do not currently allow temperature adjustment through the standard API in the same way, but gpt-4o/mini do)
                    const isO1 = modelId.startsWith('o1') || modelId.startsWith('o3');

                    const completionOptions: any = {
                        model: modelId,
                        messages,
                        stream: true,
                    };

                    // o1 models have specific constraints: they might not support max_tokens or temperature in the same way
                    if (!isO1) {
                        completionOptions.temperature = temperature;
                        completionOptions.max_tokens = 150; // Short responses for voice
                    }

                    // Stream from LLM
                    const stream = await openai.chat.completions.create(completionOptions);

                    let fullResponse = '';
                    let sentenceBuffer = '';
                    let firstSentenceSent = false;
                    const sentenceEnders = /[.!?]\s|[.!?]$/;

                    socket.send(JSON.stringify({ type: 'status', state: 'speaking' }));

                    for await (const chunk of stream) {
                        const token = chunk.choices[0]?.delta?.content || '';
                        if (!token || !isSpeaking) continue;

                        fullResponse += token;
                        sentenceBuffer += token;

                        // Stream TTS at sentence boundaries — this is where latency is won
                        if (sentenceEnders.test(sentenceBuffer) && sentenceBuffer.trim().length > 10) {
                            const sentence = sentenceBuffer.trim();
                            sentenceBuffer = '';

                            if (!firstSentenceSent) {
                                const firstByteLatency = Date.now() - t0;
                                console.log(`[TestCall] First sentence latency: ${firstByteLatency}ms`);
                                socket.send(JSON.stringify({ type: 'latency', firstByteMs: firstByteLatency }));
                                firstSentenceSent = true;
                            }

                            // Generate TTS for this sentence immediately (don't wait for full response)
                            await synthesizeAndSend(sentence);
                        }
                    }

                    // Flush remaining text
                    if (sentenceBuffer.trim() && isSpeaking) {
                        if (!firstSentenceSent) {
                            const firstByteLatency = Date.now() - t0;
                            console.log(`[TestCall] First sentence latency: ${firstByteLatency}ms`);
                            socket.send(JSON.stringify({ type: 'latency', firstByteMs: firstByteLatency }));
                        }
                        await synthesizeAndSend(sentenceBuffer.trim());
                    }

                    // Record full response
                    conversationHistory.push({ role: 'assistant', content: fullResponse });
                    const totalLatency = Date.now() - t0;
                    console.log(`[TestCall] Total response: ${totalLatency}ms, "${fullResponse.slice(0, 60)}..."`);

                } catch (err: any) {
                    console.error('[TestCall] Pipeline error:', err);
                    socket.send(JSON.stringify({ type: 'error', message: err.message }));
                } finally {
                    isProcessing = false;
                    isSpeaking = false;
                    socket.send(JSON.stringify({ type: 'status', state: 'listening' }));
                }
            }

            // ─── TTS: Synthesize sentence and stream audio ───
            async function synthesizeAndSend(text: string) {
                if (!config.OPENAI_API_KEY || !text.trim()) return;

                try {
                    let voiceId = 'alloy';
                    try { voiceId = JSON.parse(agent.voiceConfig).voiceId || 'alloy'; } catch { }

                    const response = await openai.audio.speech.create({
                        model: 'tts-1',          // tts-1 is faster than tts-1-hd
                        voice: voiceId as any,
                        input: text,
                        response_format: 'mp3',
                        speed: 1.0,
                    });

                    const audioBuffer = Buffer.from(await response.arrayBuffer());

                    // Stream audio directly — single chunk for speed
                    socket.send(JSON.stringify({
                        type: 'audio',
                        data: audioBuffer.toString('base64'),
                        format: 'mp3',
                    }));

                } catch (err: any) {
                    console.error('[TestCall] TTS error:', err);
                }
            }

            // ─── Handle incoming messages ───
            socket.on('message', (data: Buffer | string) => {
                if (typeof data === 'string' || (Buffer.isBuffer(data) && data[0] === 0x7B)) {
                    try {
                        const msgStr = data.toString();
                        console.log(`[TestCall] Received JSON command: ${msgStr.substring(0, 100)}`);
                        const msg = JSON.parse(msgStr);

                        if (msg.type === 'start') {
                            console.log('[TestCall] Processing "start" command -> connecting to Deepgram');
                            connectDeepgram();
                        }
                        else if (msg.type === 'interrupt') {
                            console.log('[TestCall] Processing "interrupt" command -> stopping agent speech');
                            isSpeaking = false;
                            socket.send(JSON.stringify({ type: 'status', state: 'listening' }));
                        }
                        else if (msg.type === 'end') {
                            console.log('[TestCall] Processing "end" command');
                            cleanup();
                            socket.close(1000);
                        }
                    } catch (err) {
                        console.error('[TestCall] Error parsing WebSocket message:', err);
                        if (deepgramSocket?.readyState === WS.OPEN) deepgramSocket.send(data);
                    }
                } else {
                    // Binary audio → Deepgram
                    if (deepgramSocket?.readyState === WS.OPEN) {
                        deepgramSocket.send(data);
                    }
                }
            });

            function cleanup() {
                if (silenceTimer) clearTimeout(silenceTimer);
                if (deepgramSocket) { deepgramSocket.close(); deepgramSocket = null; }
                isSpeaking = false;
                console.log(`[TestCall] Ended — ${conversationHistory.length} messages`);
            }

            socket.on('close', cleanup);
            socket.on('error', cleanup);
        }).catch(err => {
            console.error('[TestCall] Error initializing:', err);
            socket.close(1011, 'Internal Error');
        });
    });
}
