import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database';

const listCallsSchema = z.object({
    agentId: z.string().uuid().optional(),
    status: z.string().optional(),
    direction: z.enum(['inbound', 'outbound', 'web']).optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
});

const outboundCallSchema = z.object({
    to: z.string().min(1),
    from: z.string().optional(),
    agentId: z.string().uuid(),
    metadata: z.record(z.unknown()).optional().default({}),
});

export async function callRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', fastify.authenticate);

    // -------- Start Outbound Call --------
    fastify.post('/v1/calls/outbound', async (request, reply) => {
        const orgId = request.orgId!;
        const body = outboundCallSchema.parse(request.body);

        // Verify agent belongs to org
        const agent = await prisma.agent.findFirst({ where: { id: body.agentId, orgId } });
        if (!agent) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Agent not found' },
            });
        }

        // Create call record
        const call = await prisma.call.create({
            data: {
                orgId,
                agentId: body.agentId,
                direction: 'outbound',
                fromNumber: body.from || null,
                toNumber: body.to,
                status: 'initiated',
                metadata: JSON.stringify(body.metadata),
            },
        });

        // TODO: Trigger actual Twilio outbound call via telephony connector
        // For now, simulate call initiation
        await prisma.call.update({
            where: { id: call.id },
            data: { status: 'ringing' },
        });

        return reply.status(201).send({
            success: true,
            data: {
                id: call.id,
                status: 'ringing',
                direction: 'outbound',
                to: body.to,
                agentId: body.agentId,
                startedAt: call.startedAt,
            },
        });
    });

    // -------- List Calls --------
    fastify.get('/v1/calls', async (request, reply) => {
        const orgId = request.orgId!;
        const query = listCallsSchema.parse(request.query);

        const where: Record<string, unknown> = { orgId };
        if (query.agentId) where.agentId = query.agentId;
        if (query.status) where.status = query.status;
        if (query.direction) where.direction = query.direction;

        const [calls, total] = await Promise.all([
            prisma.call.findMany({
                where,
                include: {
                    agent: { select: { id: true, name: true } },
                    phoneNumber: { select: { id: true, number: true } },
                },
                orderBy: { startedAt: 'desc' },
                skip: (query.page - 1) * query.limit,
                take: query.limit,
            }),
            prisma.call.count({ where }),
        ]);

        return reply.send({
            success: true,
            data: calls,
            meta: { page: query.page, limit: query.limit, total },
        });
    });

    // -------- Get Call Detail --------
    fastify.get('/v1/calls/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const call = await prisma.call.findFirst({
            where: { id, orgId },
            include: {
                agent: { select: { id: true, name: true } },
                phoneNumber: { select: { id: true, number: true } },
                transcripts: { orderBy: { createdAt: 'asc' } },
                toolCalls: { orderBy: { calledAt: 'asc' } },
                usageRecords: true,
            },
        });

        if (!call) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Call not found' },
            });
        }

        return reply.send({ success: true, data: call });
    });

    // -------- Get Transcript --------
    fastify.get('/v1/calls/:id/transcript', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const call = await prisma.call.findFirst({ where: { id, orgId } });
        if (!call) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Call not found' },
            });
        }

        const segments = await prisma.transcriptSegment.findMany({
            where: { callId: id },
            orderBy: { createdAt: 'asc' },
        });

        return reply.send({ success: true, data: segments });
    });

    // -------- End Call --------
    fastify.post('/v1/calls/:id/end', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const call = await prisma.call.findFirst({ where: { id, orgId } });
        if (!call) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Call not found' },
            });
        }

        if (call.status === 'completed' || call.status === 'failed') {
            return reply.status(400).send({
                success: false,
                error: { code: 'BAD_REQUEST', message: 'Call already ended' },
            });
        }

        const updated = await prisma.call.update({
            where: { id },
            data: {
                status: 'completed',
                endedAt: new Date(),
                endReason: 'agent-hangup',
            },
        });

        return reply.send({ success: true, data: updated });
    });
}
