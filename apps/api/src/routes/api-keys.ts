import { FastifyInstance } from 'fastify';
import { ApiKeyService } from '../services/api-key.service';
import { z } from 'zod';

const createKeySchema = z.object({
    name: z.string().min(1).max(100),
    permissions: z.enum(['all', 'read', 'write']).optional().default('all'),
    expiresInDays: z.number().min(1).max(365).optional(),
});

export async function apiKeyRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', fastify.authenticate);

    // -------- Generate API Key --------
    fastify.post('/v1/api-keys', async (request, reply) => {
        const orgId = request.orgId!;
        const body = createKeySchema.parse(request.body);

        const expiresAt = body.expiresInDays
            ? new Date(Date.now() + body.expiresInDays * 24 * 60 * 60 * 1000)
            : undefined;

        const result = await ApiKeyService.create(orgId, body.name, body.permissions, expiresAt);

        return reply.status(201).send({
            success: true,
            data: result,
        });
    });

    // -------- List API Keys --------
    fastify.get('/v1/api-keys', async (request, reply) => {
        const orgId = request.orgId!;
        const keys = await ApiKeyService.list(orgId);
        return reply.send({ success: true, data: keys });
    });

    // -------- Revoke API Key --------
    fastify.delete('/v1/api-keys/:id', async (request, reply) => {
        const { id } = request.params as { id: string };
        const orgId = request.orgId!;

        await ApiKeyService.revoke(orgId, id);
        return reply.send({ success: true, data: { id, revoked: true } });
    });
}
