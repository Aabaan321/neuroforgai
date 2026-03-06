import { EventEmitter } from 'events';
import { services } from '../config';
import { WaveFile } from 'wavefile';

/**
 * TTS Module — Text-to-Speech with ElevenLabs / OpenAI TTS streaming
 * Streams text chunks as received from LLM, returns audio chunks
 */
export class TTSModule extends EventEmitter {
    private provider: string;
    private voiceId: string;
    private isStreaming: boolean = false;
    private textBuffer: string = '';
    private sentenceEndRegex = /[.!?]\s/;

    constructor(provider = 'openai', voiceId = 'alloy') {
        super();
        this.provider = provider;
        this.voiceId = voiceId;
    }

    /**
     * Feed text tokens from LLM — buffers until sentence boundary then flushes to TTS
     */
    feedToken(token: string): void {
        this.textBuffer += token;

        // Flush at sentence boundaries for natural speech rhythm
        if (this.sentenceEndRegex.test(this.textBuffer)) {
            this.flush();
        }
    }

    /**
     * Flush buffer to TTS
     */
    flush(): void {
        if (this.textBuffer.trim().length === 0) return;

        const text = this.textBuffer.trim();
        this.textBuffer = '';

        this.synthesize(text);
    }

    /**
     * Force flush remaining text (end of LLM response)
     */
    finalize(): void {
        this.flush();
        this.emit('complete');
    }

    /**
     * Stop current TTS playback (for interrupt handling)
     */
    stop(): void {
        this.isStreaming = false;
        this.textBuffer = '';
        this.emit('stopped');
    }

    // ---------- Synthesis ----------

    private async synthesize(text: string): Promise<void> {
        this.isStreaming = true;

        if (services.elevenlabs && this.provider === 'elevenlabs') {
            await this.synthesizeElevenLabs(text);
        } else if (services.openai && this.provider === 'openai') {
            await this.synthesizeOpenAI(text);
        } else {
            await this.synthesizeMock(text);
        }

        this.isStreaming = false;
    }

    private async synthesizeElevenLabs(text: string): Promise<void> {
        // In production:
        // POST https://api.elevenlabs.io/v1/text-to-speech/{voiceId}/stream
        // Streams back audio chunks that we forward to telephony/WebRTC
        console.log(`[TTS] ElevenLabs: "${text.slice(0, 50)}..."`);
        await this.synthesizeMock(text);
    }

    private async synthesizeOpenAI(text: string): Promise<void> {
        console.log(`[TTS] OpenAI: "${text.slice(0, 50)}..."`);

        // Ensure OpenAI key exists
        if (!process.env.OPENAI_API_KEY) {
            console.warn('[TTS] OpenAI API key missing. Falling back to mock.');
            return await this.synthesizeMock(text);
        }

        try {
            const response = await fetch('https://api.openai.com/v1/audio/speech', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    model: 'tts-1',
                    input: text,
                    voice: this.voiceId || 'alloy',
                    response_format: 'pcm', // OpenAI returns 24kHz PCM 16-bit
                }),
            });

            if (!response.ok) {
                console.error(`[TTS] OpenAI error: ${response.statusText}`);
                return await this.synthesizeMock(text);
            }

            const arrayBuffer = await response.arrayBuffer();
            const pcm16 = new Int16Array(arrayBuffer); // 24kHz, 16-bit raw PCM

            // High-quality resampling and mu-law encoding using WaveFile
            const wav = new WaveFile();
            wav.fromScratch(1, 24000, '16', pcm16);
            wav.toSampleRate(8000);
            wav.toMuLaw();

            // Extract the mu-law samples (8-bit)
            const ulawBuffer = Buffer.from(wav.data.samples as Uint8Array);

            // Emit the stream in chunks of ~20ms (160 bytes at 8kHz)
            const CHUNK_SIZE = 160;
            for (let offset = 0; offset < ulawBuffer.length; offset += CHUNK_SIZE) {
                if (!this.isStreaming) break;

                const chunk = ulawBuffer.subarray(offset, Math.min(offset + CHUNK_SIZE, ulawBuffer.length));
                this.emit('audioChunk', {
                    audio: chunk,
                    encoding: 'mulaw',
                    sampleRate: 8000,
                });

                // Simulate real-time streaming to avoid flooding WebSocket
                await new Promise(resolve => setTimeout(resolve, 20));
            }

        } catch (error) {
            console.error(`[TTS] Failed to synthesize OpenAI SDK:`, error);
            await this.synthesizeMock(text);
        }
    }

    private async synthesizeMock(text: string): Promise<void> {
        // Simulate audio chunk generation
        const chunkCount = Math.ceil(text.length / 20);

        for (let i = 0; i < chunkCount; i++) {
            if (!this.isStreaming) break; // Stopped by interrupt

            // Emit mock audio chunk (silence bytes in mulaw format)
            const mockAudioChunk = Buffer.alloc(320, 0xFF); // 320 bytes = 20ms of mulaw audio at 8kHz
            this.emit('audioChunk', {
                audio: mockAudioChunk,
                encoding: 'mulaw',
                sampleRate: 8000,
            });

            await new Promise(resolve => setTimeout(resolve, 20));
        }
    }
}
