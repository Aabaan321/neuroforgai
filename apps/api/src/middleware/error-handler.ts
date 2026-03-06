import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { randomUUID } from 'crypto';

// Structured error codes
export const ErrorCodes = {
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    NOT_FOUND: 'NOT_FOUND',
    UNAUTHORIZED: 'UNAUTHORIZED',
    FORBIDDEN: 'FORBIDDEN',
    RATE_LIMITED: 'RATE_LIMITED',
    CONFLICT: 'CONFLICT',
    INTERNAL_ERROR: 'INTERNAL_ERROR',
    SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
    BAD_REQUEST: 'BAD_REQUEST',
} as const;

export class AppError extends Error {
    statusCode: number;
    code: string;
    details?: Record<string, unknown>;

    constructor(statusCode: number, code: string, message: string, details?: Record<string, unknown>) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.name = 'AppError';
    }
}

export function errorHandler(error: FastifyError, request: FastifyRequest, reply: FastifyReply) {
    const correlationId = (request.headers['x-correlation-id'] as string) || randomUUID();

    // Known application error
    if (error instanceof AppError) {
        return reply.status(error.statusCode).send({
            success: false,
            error: {
                code: error.code,
                message: error.message,
                details: error.details,
                correlationId,
            },
        });
    }

    // Fastify validation error
    if (error.validation) {
        return reply.status(400).send({
            success: false,
            error: {
                code: ErrorCodes.VALIDATION_ERROR,
                message: 'Request validation failed',
                details: { validation: error.validation },
                correlationId,
            },
        });
    }

    // Rate limit error
    if (error.statusCode === 429) {
        return reply.status(429).send({
            success: false,
            error: {
                code: ErrorCodes.RATE_LIMITED,
                message: 'Too many requests. Please slow down.',
                correlationId,
            },
        });
    }

    // Unexpected error
    console.error(`[${correlationId}] Unhandled error:`, error);
    return reply.status(500).send({
        success: false,
        error: {
            code: ErrorCodes.INTERNAL_ERROR,
            message: process.env.NODE_ENV === 'production'
                ? 'An internal error occurred'
                : error.message,
            correlationId,
        },
    });
}
