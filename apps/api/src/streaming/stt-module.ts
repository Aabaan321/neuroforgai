import { EventEmitter } from 'events';
import { services } from '../config';
import WebSocket from 'ws';

/**
 * STT Module — Speech-to-Text with Deepgram WebSocket streaming
 * Provides a pluggable interface for swapping STT providers
 */
export interface STTResult {
    text: string;
    isFinal: boolean;
    confidence: number;
    timestamp: string;
}

export class STTModule extends EventEmitter {
    private provider: string;
    private language: string;
    private model: string;
    private isConnected: boolean = false;
    private ws: WebSocket | null = null;

    constructor(provider = 'deepgram', model = 'nova-2', language = 'en-US') {
        super();
        this.provider = provider;
        this.model = model;
        this.language = language;
    }

    /**
     * Connect to STT service
     */
    async connect(): Promise<void> {
        if (services.deepgram && this.provider === 'deepgram') {
            await this.connectDeepgram();
        } else {
            console.log(`[STT] Running in mock mode (no ${this.provider} API key)`);
            this.isConnected = true;
            this.emit('connected');
        }
    }

    /**
     * Send audio data to STT
     */
    sendAudio(audioData: Buffer): void {
        if (!this.isConnected) return;

        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(audioData);
        }
    }

    /**
     * Disconnect from STT service
     */
    disconnect(): void {
        this.isConnected = false;
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.emit('disconnected');
    }

    // ---------- Provider Implementations ----------

    private async connectDeepgram(): Promise<void> {
        return new Promise((resolve, reject) => {
            const params = new URLSearchParams({
                encoding: 'mulaw',
                sample_rate: '8000',
                channels: '1',
                model: this.model,
                language: this.language,
                interim_results: 'true',
                utterance_end_ms: '1000',
                vad_events: 'true',
                smart_format: 'true',
            });

            const url = `wss://api.deepgram.com/v1/listen?${params.toString()}`;

            console.log(`[STT] Connecting to Deepgram (${this.model}, ${this.language})`);

            this.ws = new WebSocket(url, {
                headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY}` },
            });

            this.ws.on('open', () => {
                console.log(`[STT] Connected to Deepgram (${this.model}, ${this.language})`);
                this.isConnected = true;
                this.emit('connected');
                resolve();
            });

            this.ws.on('message', (data: Buffer) => {
                try {
                    const response = JSON.parse(data.toString());

                    // Handle transcript results
                    if (response.type === 'Results') {
                        const transcript = response.channel?.alternatives?.[0]?.transcript;
                        const isFinal = response.is_final;
                        const confidence = response.channel?.alternatives?.[0]?.confidence ?? 0.9;

                        if (transcript && transcript.trim().length > 0) {
                            this.emit('result', {
                                text: transcript.trim(),
                                isFinal,
                                confidence,
                                timestamp: new Date().toISOString(),
                            } as STTResult);
                        }
                    }

                    // Handle speech started/ended events
                    if (response.type === 'SpeechStarted') {
                        this.emit('speechStarted');
                    }
                    if (response.type === 'UtteranceEnd') {
                        this.emit('utteranceEnd');
                    }
                } catch {
                    // Ignore non-JSON messages
                }
            });

            this.ws.on('error', (err) => {
                console.error('[STT] Deepgram WebSocket error:', err.message);
                this.isConnected = false;
                reject(err);
            });

            this.ws.on('close', () => {
                console.log('[STT] Deepgram WebSocket closed');
                this.isConnected = false;
                this.emit('disconnected');
            });
        });
    }
}
