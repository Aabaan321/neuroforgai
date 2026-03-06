import { FastifyInstance } from 'fastify';
import { CallEngine } from '../orchestration/call-engine';
import { PipelineController } from '../streaming/pipeline-controller';
import { SessionManager } from '../orchestration/session-manager';

// Track active pipelines
const activePipelines = new Map<string, PipelineController>();

/**
 * WebSocket Media Stream Handler
 * Handles bidirectional audio streaming from Twilio and browser clients
 */
export async function mediaStreamRoutes(fastify: FastifyInstance) {

    // -------- Twilio Media Stream WebSocket --------
    fastify.get('/v1/media-stream/:sessionId', { websocket: true }, (socket, request) => {
        const { sessionId } = request.params as { sessionId: string };
        const session = SessionManager.get(sessionId);

        if (!session) {
            console.error(`[MediaStream] Session ${sessionId} not found`);
            socket.close(1008, 'Session not found');
            return;
        }

        console.log(`[MediaStream] WebSocket connected for session ${sessionId}`);

        // Create call engine and pipeline
        const callEngine = new CallEngine(session.callId, session.agentId, session.orgId);
        const pipeline = new PipelineController(callEngine);
        activePipelines.set(sessionId, pipeline);

        // Start pipeline
        pipeline.start().catch(err => {
            console.error(`[MediaStream] Pipeline start failed:`, err);
        });

        // Handle incoming messages from Twilio
        socket.on('message', (data: Buffer | string) => {
            try {
                const message = JSON.parse(data.toString());

                switch (message.event) {
                    case 'connected':
                        console.log(`[MediaStream] Twilio connected: ${message.protocol}`);
                        break;

                    case 'start':
                        const streamSid = message.start?.streamSid;
                        console.log(`[MediaStream] Stream started:`, streamSid);
                        session.metadata = { ...session.metadata, streamSid };

                        // Notify pipeline that the stream is fully ready (so AI can begin speaking)
                        pipeline.onStreamReady();
                        break;

                    case 'media':
                        // Decode base64 audio payload
                        const audioData = Buffer.from(message.media.payload, 'base64');
                        pipeline.feedAudio(audioData);
                        break;

                    case 'stop':
                        console.log(`[MediaStream] Stream stopped`);
                        pipeline.stop('caller-hangup');
                        break;

                    default:
                        console.log(`[MediaStream] Unknown event: ${message.event}`);
                }
            } catch (err) {
                // Binary audio data (from browser WebSocket)
                if (data instanceof Buffer) {
                    pipeline.feedAudio(data);
                }
            }
        });

        // Send audio back to caller
        pipeline.onAudioOutput((audioChunk: Buffer) => {
            try {
                // For Twilio: send as JSON with base64 audio
                const message = JSON.stringify({
                    event: 'media',
                    streamSid: session.metadata?.streamSid || '',
                    media: {
                        payload: audioChunk.toString('base64'),
                    },
                });
                socket.send(message);
            } catch (err) {
                // Socket may be closed
            }
        });

        // Handle disconnection
        socket.on('close', () => {
            console.log(`[MediaStream] WebSocket closed for session ${sessionId}`);
            pipeline.stop('disconnected');
            activePipelines.delete(sessionId);
        });

        socket.on('error', (err) => {
            console.error(`[MediaStream] WebSocket error for session ${sessionId}:`, err);
            pipeline.stop('error');
            activePipelines.delete(sessionId);
        });
    });

    // -------- Browser WebSocket (for web widget) --------
    fastify.get('/v1/web-call/:agentId', { websocket: true }, async (socket, request) => {
        const { agentId } = request.params as { agentId: string };
        // For browser-based calls, the API key can be passed as query param
        const apiKey = (request.query as Record<string, string>).apiKey;

        // TODO: Validate API key and get orgId
        // For now, look up agent directly
        const { prisma } = await import('../config/database');
        const agent = await prisma.agent.findUnique({ where: { id: agentId } });

        if (!agent) {
            socket.close(1008, 'Agent not found');
            return;
        }

        console.log(`[WebCall] Browser connected for agent ${agentId}`);

        // Create call record
        const call = await prisma.call.create({
            data: {
                orgId: agent.orgId,
                agentId: agent.id,
                direction: 'web',
                status: 'in-progress',
            },
        });

        const callEngine = new CallEngine(call.id, agent.id, agent.orgId);
        const pipeline = new PipelineController(callEngine);

        pipeline.start().catch(err => {
            console.error(`[WebCall] Pipeline start failed:`, err);
        });

        socket.on('message', (data: Buffer | string) => {
            if (data instanceof Buffer) {
                pipeline.feedAudio(data);
            }
        });

        pipeline.onAudioOutput((audioChunk: Buffer) => {
            try {
                socket.send(audioChunk);
            } catch {
                // Socket closed
            }
        });

        socket.on('close', () => {
            pipeline.stop('disconnected');
        });
    });
}

/**
 * Dashboard WebSocket — real-time updates for the frontend
 */
export async function dashboardWsRoutes(fastify: FastifyInstance) {
    fastify.get('/v1/ws/dashboard', { websocket: true }, (socket, _request) => {
        console.log('[Dashboard WS] Client connected');

        // Send initial data
        socket.send(JSON.stringify({
            type: 'init',
            data: {
                activeCalls: SessionManager.getActiveCount(),
                sessions: SessionManager.getActiveSessions().map(s => ({
                    sessionId: s.sessionId,
                    agentId: s.agentId,
                    state: s.state,
                    startedAt: s.startedAt,
                })),
            },
        }));

        // Periodic updates
        const interval = setInterval(() => {
            try {
                socket.send(JSON.stringify({
                    type: 'update',
                    data: {
                        activeCalls: SessionManager.getActiveCount(),
                        timestamp: new Date().toISOString(),
                    },
                }));
            } catch {
                clearInterval(interval);
            }
        }, 5000); // Every 5 seconds

        socket.on('close', () => {
            clearInterval(interval);
            console.log('[Dashboard WS] Client disconnected');
        });
    });
}
