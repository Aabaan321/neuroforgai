import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import formbody from '@fastify/formbody';
import { config, logServiceStatus } from './config';
import { errorHandler } from './middleware/error-handler';
import { jwtAuth } from './middleware/auth';

// Route imports
import { authRoutes } from './routes/auth';
import { agentRoutes } from './routes/agents';
import { callRoutes } from './routes/calls';
import { phoneNumberRoutes } from './routes/phone-numbers';
import { webhookRoutes } from './routes/webhooks';
import { analyticsRoutes } from './routes/analytics';
import { apiKeyRoutes } from './routes/api-keys';
import { telephonyRoutes } from './routes/telephony';
import { mediaStreamRoutes, dashboardWsRoutes } from './websocket/media-stream';
import { testCallRoutes } from './websocket/test-call';
import { SessionManager } from './orchestration/session-manager';

// ============================================================
// Create Fastify Server
// ============================================================
const fastify = Fastify({
    logger: {
        level: config.NODE_ENV === 'development' ? 'info' : 'warn',
    },
});

// ============================================================
// Register Plugins
// ============================================================
async function registerPlugins() {
    // Form body parsing (for Twilio webhooks)
    await fastify.register(formbody);

    // CORS
    await fastify.register(cors, {
        origin: config.NODE_ENV === 'development' ? true : [config.PLATFORM_URL],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        credentials: true,
    });

    // Rate Limiting
    await fastify.register(rateLimit, {
        max: 100,
        timeWindow: '1 minute',
        keyGenerator: (request) => {
            return request.headers['x-api-key'] as string ||
                request.headers.authorization?.slice(0, 20) ||
                request.ip;
        },
    });

    // WebSocket support
    await fastify.register(websocket);
}

// ============================================================
// Decorators
// ============================================================
fastify.decorate('authenticate', jwtAuth);

// ============================================================
// Global Error Handler
// ============================================================
fastify.setErrorHandler(errorHandler);

// ============================================================
// Health Check
// ============================================================
fastify.get('/health', async (_request, reply) => {
    return reply.send({
        success: true,
        data: {
            status: 'operational',
            version: '1.0.0',
            timestamp: new Date().toISOString(),
            activeCalls: SessionManager.getActiveCount(),
        },
    });
});

// API Info
fastify.get('/v1', async (_request, reply) => {
    return reply.send({
        success: true,
        data: {
            name: 'VoiceX API',
            version: 'v1',
            description: 'Programmable Real-Time Voice AI Platform',
            docs: '/v1/docs',
            endpoints: {
                auth: '/v1/auth',
                agents: '/v1/agents',
                calls: '/v1/calls',
                phoneNumbers: '/v1/phone-numbers',
                webhooks: '/v1/webhooks',
                analytics: '/v1/analytics',
                apiKeys: '/v1/api-keys',
                telephony: '/v1/telephony',
                health: '/health',
            },
        },
    });
});

// ============================================================
// Register Routes
// ============================================================
async function registerRoutes() {
    await fastify.register(authRoutes);
    await fastify.register(agentRoutes);
    await fastify.register(callRoutes);
    await fastify.register(phoneNumberRoutes);
    await fastify.register(webhookRoutes);
    await fastify.register(analyticsRoutes);
    await fastify.register(apiKeyRoutes);
    await fastify.register(telephonyRoutes);
    await fastify.register(mediaStreamRoutes);
    await fastify.register(dashboardWsRoutes);
    await fastify.register(testCallRoutes);
}

// ============================================================
// Start Server
// ============================================================
async function start() {
    try {
        await registerPlugins();
        await registerRoutes();

        await fastify.listen({
            port: config.PORT,
            host: config.HOST,
        });

        console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   ██╗   ██╗ ██████╗ ██╗ ██████╗███████╗██╗  ██╗             ║
║   ██║   ██║██╔═══██╗██║██╔════╝██╔════╝╚██╗██╔╝             ║
║   ██║   ██║██║   ██║██║██║     █████╗   ╚███╔╝              ║
║   ╚██╗ ██╔╝██║   ██║██║██║     ██╔══╝   ██╔██╗              ║
║    ╚████╔╝ ╚██████╔╝██║╚██████╗███████╗██╔╝ ██╗             ║
║     ╚═══╝   ╚═════╝ ╚═╝ ╚═════╝╚══════╝╚═╝  ╚═╝             ║
║                                                              ║
║   Programmable Real-Time Voice AI Platform                   ║
║   API Server v1.0.0                                          ║
║                                                              ║
║   🚀 Server:  http://${config.HOST}:${config.PORT}                       ║
║   📡 API:     http://${config.HOST}:${config.PORT}/v1                    ║
║   🔌 WS:      ws://${config.HOST}:${config.PORT}/v1/media-stream        ║
║   ❤️  Health:  http://${config.HOST}:${config.PORT}/health               ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`);

        logServiceStatus();
    } catch (err) {
        fastify.log.error(err);
        process.exit(1);
    }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
    console.log('\n🛑 Shutting down gracefully...');
    await fastify.close();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('\n🛑 Shutting down gracefully...');
    await fastify.close();
    process.exit(0);
});

start();
