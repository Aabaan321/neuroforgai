import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database';
import crypto from 'crypto';

const createWebhookSchema = z.object({
    url: z.string().url(),
    events: z.array(z.enum([
        'call.started', 'call.ended', 'call.transferred',
        'tool.called', 'transcript.updated', 'agent.updated',
    ])).min(1),
});

export async function webhookRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', fastify.authenticate);

    // -------- Register Webhook --------
    fastify.post('/v1/webhooks', async (request, reply) => {
        const orgId = request.orgId!;
        const body = createWebhookSchema.parse(request.body);
        const secret = `whsec_${crypto.randomBytes(32).toString('hex')}`;

        const webhook = await prisma.webhook.create({
            data: {
                orgId,
                url: body.url,
                events: JSON.stringify(body.events),
                secret,
            },
        });

        return reply.status(201).send({
            success: true,
            data: {
                ...webhook,
                events: body.events,
                secret, // Only shown on creation
            },
        });
    });

    // -------- List Webhooks --------
    fastify.get('/v1/webhooks', async (request, reply) => {
        const orgId = request.orgId!;

        const webhooks = await prisma.webhook.findMany({
            where: { orgId },
            orderBy: { createdAt: 'desc' },
        });

        return reply.send({
            success: true,
            data: webhooks.map((w) => ({
                ...w,
                events: JSON.parse(w.events),
                secret: '••••••••', // Never expose after creation
            })),
        });
    });

    // -------- Delete Webhook --------
    fastify.delete('/v1/webhooks/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const existing = await prisma.webhook.findFirst({ where: { id, orgId } });
        if (!existing) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Webhook not found' },
            });
        }

        await prisma.webhook.delete({ where: { id } });
        return reply.send({ success: true, data: { id } });
    });

    // -------- View Delivery Logs --------
    fastify.get('/v1/webhooks/:id/deliveries', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        const webhook = await prisma.webhook.findFirst({ where: { id, orgId } });
        if (!webhook) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Webhook not found' },
            });
        }

        const deliveries = await prisma.webhookDelivery.findMany({
            where: { webhookId: id },
            orderBy: { deliveredAt: 'desc' },
            take: 50,
        });

        return reply.send({
            success: true,
            data: deliveries.map((d) => ({ ...d, payload: JSON.parse(d.payload) })),
        });
    });

    // -------- Retry Delivery --------
    fastify.post('/v1/webhooks/:id/retry/:deliveryId', async (request, reply) => {
        const { id, deliveryId } = request.params as { id: string; deliveryId: string };
        const orgId = request.orgId!;

        const webhook = await prisma.webhook.findFirst({ where: { id, orgId } });
        if (!webhook) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Webhook not found' },
            });
        }

        const delivery = await prisma.webhookDelivery.findFirst({
            where: { id: deliveryId, webhookId: id },
        });
        if (!delivery) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'Delivery not found' },
            });
        }

        // TODO: Actually retry the webhook delivery
        await prisma.webhookDelivery.update({
            where: { id: deliveryId },
            data: { attemptCount: delivery.attemptCount + 1, status: 'pending' },
        });

        return reply.send({ success: true, data: { id: deliveryId, status: 'retrying' } });
    });

    // -------- VAPI Webhook Bridge --------
    // VAPI sends events here. We mainly care about 'end-of-call-report' to sync to our DB.
    // Note: this route shouldn't use fastify.authenticate because it's called by VAPI servers.
    fastify.post('/v1/webhooks/vapi', { config: { rawBody: true } }, async (request, reply) => {
        const payload = request.body as any;
        const event = payload?.message || payload;

        if (!event || !event.type) {
            return reply.status(400).send({ success: false, error: 'Invalid payload' });
        }

        try {
            if (event.type === 'end-of-call-report') {
                const callData = event.call;

                // Try to find the org from the assistant ID or fallback to first org (for single-tenant demo)
                let org;
                if (callData.assistantId) {
                    // In a real system we'd map assistantId to agentId to orgId. 
                    // For our single-tenant demo, we just grab the first org.
                    org = await prisma.organization.findFirst();
                } else {
                    org = await prisma.organization.findFirst();
                }

                if (!org) {
                    return reply.status(404).send({ success: false, error: 'Organization not found' });
                }

                const totalCost = (event.costs || []).reduce((acc: number, cost: any) => acc + (cost.cost || 0), 0);

                // Create the call record
                const newCall = await prisma.call.create({
                    data: {
                        orgId: org.id,
                        direction: 'inbound', // VAPI calls are typically inbound or web
                        status: 'completed',
                        durationSeconds: Math.floor((new Date(callData.endedAt).getTime() - new Date(callData.startedAt).getTime()) / 1000) || 0,
                        totalCostUsd: totalCost,
                        recordingUrl: event.recordingUrl || null,
                        fromNumber: callData.customer?.number || 'Web',
                        toNumber: callData.phoneNumberId || 'Agent',
                    }
                });

                // Create transcript segments
                const transcript = event.transcript || [];
                if (transcript.length > 0) {
                    await prisma.transcriptSegment.createMany({
                        data: transcript.map((entry: any) => ({
                            callId: newCall.id,
                            role: entry.role === 'bot' ? 'assistant' : entry.role,
                            content: entry.transcript || entry.text || '',
                            isFinal: true,
                        }))
                    });
                }

                return reply.send({ success: true, message: 'Call synced to database' });
            }

            // Acknowledge other events
            return reply.send({ success: true, message: `Ignored event: ${event.type}` });
        } catch (err: any) {
            request.log.error(err);
            return reply.status(500).send({ success: false, error: err.message });
        }
    });
}
