import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database';

const provisionSchema = z.object({
    country: z.string().length(2).default('US'),
    areaCode: z.string().optional(),
    agentId: z.string().uuid().optional(),
});

const connectSchema = z.object({
    number: z.string(),
    country: z.string().length(2).default('US'),
    agentId: z.string().uuid().optional(),
});

const updateSchema = z.object({
    agentId: z.string().uuid().nullable().optional(),
});

export async function phoneNumberRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', fastify.authenticate);

    // -------- Search Available Numbers --------
    fastify.get('/v1/phone-numbers/search', async (request, reply) => {
        const { country = 'US', areaCode } = request.query as { country?: string; areaCode?: string };

        // TODO: Integrate with Twilio to search real numbers
        // For now, return mock numbers
        const mockNumbers = [
            { number: `+1${areaCode || '415'}5550101`, country, capabilities: ['voice'] },
            { number: `+1${areaCode || '415'}5550102`, country, capabilities: ['voice'] },
            { number: `+1${areaCode || '415'}5550103`, country, capabilities: ['voice'] },
            { number: `+1${areaCode || '415'}5550104`, country, capabilities: ['voice'] },
            { number: `+1${areaCode || '415'}5550105`, country, capabilities: ['voice'] },
        ];

        return reply.send({ success: true, data: mockNumbers });
    });

    // -------- Provision Number --------
    fastify.post('/v1/phone-numbers/provision', async (request, reply) => {
        const orgId = request.orgId!;
        const body = provisionSchema.parse(request.body);

        // Verify agent if provided
        if (body.agentId) {
            const agent = await prisma.agent.findFirst({ where: { id: body.agentId, orgId } });
            if (!agent) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'NOT_FOUND', message: 'Agent not found' },
                });
            }
        }

        // TODO: Provision via Twilio API
        // For now, create a mock provisioned number
        const mockNumber = `+1${body.areaCode || '415'}${Math.floor(1000000 + Math.random() * 9000000)}`;

        const phoneNumber = await prisma.phoneNumber.create({
            data: {
                orgId,
                agentId: body.agentId || null,
                number: mockNumber,
                country: body.country,
                provider: 'twilio',
            },
        });

        return reply.status(201).send({ success: true, data: phoneNumber });
    });

    // -------- Connect Existing Number --------
    fastify.post('/v1/phone-numbers/connect', async (request, reply) => {
        const orgId = request.orgId!;
        const body = connectSchema.parse(request.body);

        // Verify agent if provided
        if (body.agentId) {
            const agent = await prisma.agent.findFirst({ where: { id: body.agentId, orgId } });
            if (!agent) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'NOT_FOUND', message: 'Agent not found' },
                });
            }
        }

        // Check if number already exists
        const existing = await prisma.phoneNumber.findFirst({
            where: { number: body.number }
        });

        if (existing) {
            return reply.status(400).send({
                success: false,
                error: { code: 'ALREADY_EXISTS', message: 'This phone number is already connected to an account.' }
            });
        }

        const phoneNumber = await prisma.phoneNumber.create({
            data: {
                orgId,
                agentId: body.agentId || null,
                number: body.number,
                country: body.country,
                provider: 'twilio',
            },
        });

        return reply.status(201).send({ success: true, data: phoneNumber });
    });

    // -------- List Numbers --------
    fastify.get('/v1/phone-numbers', async (request, reply) => {
        const orgId = request.orgId!;

        const numbers = await prisma.phoneNumber.findMany({
            where: { orgId, releasedAt: null },
            include: {
                agent: { select: { id: true, name: true } },
            },
            orderBy: { provisionedAt: 'desc' },
        });

        return reply.send({ success: true, data: numbers });
    });

    // -------- Update Number (assign/unassign agent) --------
    fastify.patch('/v1/phone-numbers/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;
        const body = updateSchema.parse(request.body);

        const existing = await prisma.phoneNumber.findFirst({ where: { id, orgId } });
        if (!existing) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Phone number not found' },
            });
        }

        if (body.agentId) {
            const agent = await prisma.agent.findFirst({ where: { id: body.agentId, orgId } });
            if (!agent) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'NOT_FOUND', message: 'Agent not found' },
                });
            }
        }

        const updated = await prisma.phoneNumber.update({
            where: { id },
            data: { agentId: body.agentId === null ? null : body.agentId },
        });

        return reply.send({ success: true, data: updated });
    });

    // -------- Release Number --------
    fastify.delete('/v1/phone-numbers/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const existing = await prisma.phoneNumber.findFirst({ where: { id, orgId } });
        if (!existing) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Phone number not found' },
            });
        }

        // TODO: Release via Twilio API
        await prisma.phoneNumber.update({
            where: { id },
            data: { releasedAt: new Date(), agentId: null },
        });

        return reply.send({ success: true, data: { id, released: true } });
    });
}
