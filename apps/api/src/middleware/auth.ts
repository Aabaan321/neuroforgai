import { FastifyRequest, FastifyReply } from 'fastify';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { config } from '../config';
import { prisma } from '../config/database';

// ---------- Types ----------
interface JWTPayload {
    userId: string;
    orgId: string;
    role: string;
}

declare module 'fastify' {
    interface FastifyRequest {
        user?: JWTPayload;
        orgId?: string;
        apiKey?: { id: string; orgId: string; permissions: string };
    }
}

// ---------- JWT Auth (Dashboard Users) ----------
export async function jwtAuth(request: FastifyRequest, reply: FastifyReply) {
    try {
        const authHeader = request.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            return reply.status(401).send({
                success: false,
                error: { code: 'UNAUTHORIZED', message: 'Missing or invalid authorization header' },
            });
        }

        const token = authHeader.slice(7);

        // Check if it's an API key (starts with vx_)
        if (token.startsWith('vx_')) {
            return apiKeyAuth(request, reply, token);
        }

        // JWT token
        const payload = jwt.verify(token, config.JWT_SECRET) as JWTPayload;
        request.user = payload;
        request.orgId = payload.orgId;
    } catch (err) {
        return reply.status(401).send({
            success: false,
            error: { code: 'UNAUTHORIZED', message: 'Invalid or expired token' },
        });
    }
}

// ---------- API Key Auth ----------
async function apiKeyAuth(request: FastifyRequest, reply: FastifyReply, key: string) {
    try {
        // Find all non-revoked keys and check hash
        const apiKeys = await prisma.apiKey.findMany({
            where: {
                revoked: false,
                OR: [
                    { expiresAt: null },
                    { expiresAt: { gt: new Date() } },
                ],
            },
        });

        let matchedKey = null;
        for (const ak of apiKeys) {
            const isMatch = await bcrypt.compare(key, ak.keyHash);
            if (isMatch) {
                matchedKey = ak;
                break;
            }
        }

        if (!matchedKey) {
            return reply.status(401).send({
                success: false,
                error: { code: 'INVALID_API_KEY', message: 'Invalid or expired API key' },
            });
        }

        // Update last used
        await prisma.apiKey.update({
            where: { id: matchedKey.id },
            data: { lastUsedAt: new Date() },
        });

        request.apiKey = {
            id: matchedKey.id,
            orgId: matchedKey.orgId,
            permissions: matchedKey.permissions,
        };
        request.orgId = matchedKey.orgId;
    } catch (err) {
        return reply.status(500).send({
            success: false,
            error: { code: 'AUTH_ERROR', message: 'Authentication failed' },
        });
    }
}

// ---------- Generate JWT ----------
export function generateToken(payload: JWTPayload): string {
    return jwt.sign(payload, config.JWT_SECRET, {
        expiresIn: config.JWT_EXPIRES_IN,
    });
}

// ---------- Hash Password ----------
export async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
}

// ---------- Verify Password ----------
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
}

// ---------- Optional Auth (some routes allow unauthenticated) ----------
export async function optionalAuth(request: FastifyRequest, _reply: FastifyReply) {
    try {
        const authHeader = request.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) return;

        const token = authHeader.slice(7);
        if (token.startsWith('vx_')) return; // Skip API key for optional

        const payload = jwt.verify(token, config.JWT_SECRET) as JWTPayload;
        request.user = payload;
        request.orgId = payload.orgId;
    } catch {
        // Silently ignore for optional auth
    }
}
