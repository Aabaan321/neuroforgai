import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database';

const createAgentSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional().default(''),
    systemPrompt: z.string().max(10000).optional().default('You are a helpful voice assistant.'),
    language: z.string().optional().default('en-US'),
    voiceConfig: z.object({
        provider: z.enum(['elevenlabs', 'openai', 'cartesia']).optional().default('openai'),
        voiceId: z.string().optional().default('alloy'),
        speed: z.number().min(0.5).max(2.0).optional().default(1.0),
    }).optional().default({}),
    behaviorConfig: z.object({
        interruptEnabled: z.boolean().optional().default(true),
        interruptSensitivity: z.number().min(0).max(100).optional().default(50),
        silenceTimeoutMs: z.number().min(1000).max(30000).optional().default(5000),
        maxDurationSeconds: z.number().min(60).max(3600).optional().default(1800),
        fallbackMessage: z.string().optional().default("I'm sorry, I'm having trouble processing that. Could you repeat?"),
        endConditions: z.array(z.object({
            type: z.enum(['keyword', 'intent', 'tool_result', 'duration']),
            value: z.string(),
        })).optional().default([]),
    }).optional().default({}),
    llmConfig: z.object({
        provider: z.enum(['openai', 'groq', 'anthropic', 'together']).optional().default('openai'),
        model: z.string().optional().default('gpt-4o'),
        temperature: z.number().min(0).max(2).optional().default(0.7),
        maxTokens: z.number().min(100).max(8000).optional().default(1000),
    }).optional().default({}),
    sttConfig: z.object({
        provider: z.enum(['deepgram', 'assemblyai', 'whisper']).optional().default('deepgram'),
        model: z.string().optional().default('nova-2'),
        language: z.string().optional().default('en-US'),
    }).optional().default({}),
    ttsConfig: z.object({
        provider: z.enum(['elevenlabs', 'openai', 'cartesia']).optional().default('openai'),
        voiceId: z.string().optional().default('alloy'),
    }).optional().default({}),
    toolsConfig: z.array(z.object({
        name: z.string(),
        type: z.enum(['webhook', 'knowledge_base', 'crm', 'transfer', 'database']),
        description: z.string(),
        config: z.record(z.unknown()),
    })).optional().default([]),
    memoryConfig: z.object({
        type: z.enum(['none', 'session', 'persistent']).optional().default('session'),
        retentionDays: z.number().optional().default(30),
    }).optional().default({}),
});

const updateAgentSchema = createAgentSchema.partial();

export async function agentRoutes(fastify: FastifyInstance) {
    // All agent routes require authentication
    fastify.addHook('preHandler', fastify.authenticate);

    // -------- Create Agent --------
    fastify.post('/v1/agents', async (request, reply) => {
        const body = createAgentSchema.parse(request.body);
        const orgId = request.orgId!;

        const agent = await prisma.agent.create({
            data: {
                orgId,
                name: body.name,
                description: body.description,
                systemPrompt: body.systemPrompt,
                language: body.language,
                voiceConfig: JSON.stringify(body.voiceConfig),
                behaviorConfig: JSON.stringify(body.behaviorConfig),
                llmConfig: JSON.stringify(body.llmConfig),
                sttConfig: JSON.stringify(body.sttConfig),
                ttsConfig: JSON.stringify(body.ttsConfig),
                toolsConfig: JSON.stringify(body.toolsConfig),
                memoryConfig: JSON.stringify(body.memoryConfig),
            },
        });

        return reply.status(201).send({
            success: true,
            data: formatAgent(agent),
        });
    });

    // -------- List Agents --------
    fastify.get('/v1/agents', async (request, reply) => {
        const orgId = request.orgId!;
        const agents = await prisma.agent.findMany({
            where: { orgId },
            orderBy: { createdAt: 'desc' },
        });

        return reply.send({
            success: true,
            data: agents.map(formatAgent),
            meta: { total: agents.length },
        });
    });

    // -------- Get Agent --------
    fastify.get('/v1/agents/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const agent = await prisma.agent.findFirst({
            where: { id, orgId },
            include: {
                phoneNumbers: { select: { id: true, number: true, country: true } },
                _count: { select: { calls: true } },
            },
        });

        if (!agent) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Agent not found' },
            });
        }

        return reply.send({
            success: true,
            data: { ...formatAgent(agent), phoneNumbers: agent.phoneNumbers, totalCalls: agent._count.calls },
        });
    });

    // -------- Update Agent --------
    fastify.patch('/v1/agents/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;
        const body = updateAgentSchema.parse(request.body);

        // Verify ownership
        const existing = await prisma.agent.findFirst({ where: { id, orgId } });
        if (!existing) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Agent not found' },
            });
        }

        const updateData: Record<string, unknown> = {};
        if (body.name !== undefined) updateData.name = body.name;
        if (body.description !== undefined) updateData.description = body.description;
        if (body.systemPrompt !== undefined) updateData.systemPrompt = body.systemPrompt;
        if (body.language !== undefined) updateData.language = body.language;
        if (body.voiceConfig !== undefined) updateData.voiceConfig = JSON.stringify(body.voiceConfig);
        if (body.behaviorConfig !== undefined) updateData.behaviorConfig = JSON.stringify(body.behaviorConfig);
        if (body.llmConfig !== undefined) updateData.llmConfig = JSON.stringify(body.llmConfig);
        if (body.sttConfig !== undefined) updateData.sttConfig = JSON.stringify(body.sttConfig);
        if (body.ttsConfig !== undefined) updateData.ttsConfig = JSON.stringify(body.ttsConfig);
        if (body.toolsConfig !== undefined) updateData.toolsConfig = JSON.stringify(body.toolsConfig);
        if (body.memoryConfig !== undefined) updateData.memoryConfig = JSON.stringify(body.memoryConfig);

        const agent = await prisma.agent.update({
            where: { id },
            data: updateData,
        });

        return reply.send({
            success: true,
            data: formatAgent(agent),
        });
    });

    // -------- Delete Agent --------
    fastify.delete('/v1/agents/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const existing = await prisma.agent.findFirst({ where: { id, orgId } });
        if (!existing) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Agent not found' },
            });
        }

        await prisma.agent.delete({ where: { id } });

        return reply.send({ success: true, data: { id } });
    });
}

// Helper to parse JSON fields back to objects
function formatAgent(agent: Record<string, unknown>) {
    return {
        ...agent,
        voiceConfig: safeJsonParse(agent.voiceConfig as string),
        behaviorConfig: safeJsonParse(agent.behaviorConfig as string),
        llmConfig: safeJsonParse(agent.llmConfig as string),
        sttConfig: safeJsonParse(agent.sttConfig as string),
        ttsConfig: safeJsonParse(agent.ttsConfig as string),
        toolsConfig: safeJsonParse(agent.toolsConfig as string),
        memoryConfig: safeJsonParse(agent.memoryConfig as string),
    };
}

function safeJsonParse(str: string): unknown {
    try {
        return JSON.parse(str);
    } catch {
        return str;
    }
}
