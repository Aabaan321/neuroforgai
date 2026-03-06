import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database';
import { hashPassword, verifyPassword, generateToken } from '../middleware/auth';

const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    name: z.string().min(1),
    orgName: z.string().min(1),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});

export async function authRoutes(fastify: FastifyInstance) {
    // -------- Sign Up --------
    fastify.post('/v1/auth/register', async (request, reply) => {
        const body = registerSchema.parse(request.body);

        // Check if email exists
        const existing = await prisma.user.findUnique({ where: { email: body.email } });
        if (existing) {
            return reply.status(409).send({
                success: false,
                error: { code: 'CONFLICT', message: 'Email already registered' },
            });
        }

        // Create organization
        const slug = body.orgName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
        const org = await prisma.organization.create({
            data: {
                name: body.orgName,
                slug: `${slug}-${Date.now().toString(36)}`,
                plan: 'free',
            },
        });

        // Create user
        const passwordHash = await hashPassword(body.password);
        const user = await prisma.user.create({
            data: {
                orgId: org.id,
                email: body.email,
                name: body.name,
                passwordHash,
                role: 'admin',
            },
        });

        const token = generateToken({
            userId: user.id,
            orgId: org.id,
            role: user.role,
        });

        return reply.status(201).send({
            success: true,
            data: {
                token,
                user: { id: user.id, email: user.email, name: user.name, role: user.role },
                organization: { id: org.id, name: org.name, slug: org.slug, plan: org.plan },
            },
        });
    });

    // -------- Sign In --------
    fastify.post('/v1/auth/login', async (request, reply) => {
        const body = loginSchema.parse(request.body);

        const user = await prisma.user.findUnique({
            where: { email: body.email },
            include: { organization: true },
        });

        if (!user) {
            return reply.status(401).send({
                success: false,
                error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
            });
        }

        const valid = await verifyPassword(body.password, user.passwordHash);
        if (!valid) {
            return reply.status(401).send({
                success: false,
                error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' },
            });
        }

        const token = generateToken({
            userId: user.id,
            orgId: user.orgId,
            role: user.role,
        });

        return reply.send({
            success: true,
            data: {
                token,
                user: { id: user.id, email: user.email, name: user.name, role: user.role },
                organization: {
                    id: user.organization.id,
                    name: user.organization.name,
                    slug: user.organization.slug,
                    plan: user.organization.plan,
                },
            },
        });
    });

    // -------- Get Current User --------
    fastify.get('/v1/auth/me', { preHandler: [fastify.authenticate] }, async (request, reply) => {
        const user = await prisma.user.findUnique({
            where: { id: request.user!.userId },
            include: { organization: true },
        });

        if (!user) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: 'User not found' },
            });
        }

        return reply.send({
            success: true,
            data: {
                user: { id: user.id, email: user.email, name: user.name, role: user.role },
                organization: {
                    id: user.organization.id,
                    name: user.organization.name,
                    slug: user.organization.slug,
                    plan: user.organization.plan,
                },
            },
        });
    });
}
