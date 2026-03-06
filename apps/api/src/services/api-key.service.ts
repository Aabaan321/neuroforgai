import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { prisma } from '../config/database';

const API_KEY_LENGTH = 64;

export class ApiKeyService {
    /**
     * Generate a new API key
     * Returns the raw key (only shown once) and creates the hashed record in DB
     */
    static async create(orgId: string, name: string, permissions = 'all', expiresAt?: Date) {
        const isTest = name.toLowerCase().includes('test');
        const prefix = isTest ? 'vx_test_' : 'vx_live_';
        const randomPart = crypto.randomBytes(API_KEY_LENGTH / 2).toString('hex');
        const rawKey = `${prefix}${randomPart}`;
        const keyHash = await bcrypt.hash(rawKey, 10);

        const apiKey = await prisma.apiKey.create({
            data: {
                orgId,
                name,
                keyPrefix: rawKey.slice(0, 12),
                keyHash,
                permissions,
                expiresAt,
            },
        });

        return {
            id: apiKey.id,
            name: apiKey.name,
            key: rawKey, // Only returned on creation
            prefix: apiKey.keyPrefix,
            permissions: apiKey.permissions,
            expiresAt: apiKey.expiresAt,
            createdAt: apiKey.createdAt,
        };
    }

    /**
     * List all API keys for an organization (masked)
     */
    static async list(orgId: string) {
        const keys = await prisma.apiKey.findMany({
            where: { orgId, revoked: false },
            select: {
                id: true,
                name: true,
                keyPrefix: true,
                permissions: true,
                lastUsedAt: true,
                expiresAt: true,
                createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
        });

        return keys.map((k) => ({
            ...k,
            maskedKey: `${k.keyPrefix}${'•'.repeat(20)}`,
        }));
    }

    /**
     * Revoke an API key
     */
    static async revoke(orgId: string, keyId: string) {
        return prisma.apiKey.updateMany({
            where: { id: keyId, orgId },
            data: { revoked: true },
        });
    }
}
