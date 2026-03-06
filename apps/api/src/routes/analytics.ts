import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database';

const dateRangeSchema = z.object({
    from: z.string().optional(),
    to: z.string().optional(),
    agentId: z.string().uuid().optional(),
});

export async function analyticsRoutes(fastify: FastifyInstance) {
    fastify.addHook('preHandler', fastify.authenticate);

    // -------- Call Metrics --------
    fastify.get('/v1/analytics/calls', async (request, reply) => {
        const orgId = request.orgId!;
        const query = dateRangeSchema.parse(request.query);

        const where: Record<string, unknown> = { orgId };
        if (query.agentId) where.agentId = query.agentId;
        if (query.from || query.to) {
            where.startedAt = {};
            if (query.from) (where.startedAt as Record<string, unknown>).gte = new Date(query.from);
            if (query.to) (where.startedAt as Record<string, unknown>).lte = new Date(query.to);
        }

        const [totalCalls, completedCalls, failedCalls, allCalls] = await Promise.all([
            prisma.call.count({ where }),
            prisma.call.count({ where: { ...where, status: 'completed' } }),
            prisma.call.count({ where: { ...where, status: 'failed' } }),
            prisma.call.findMany({
                where,
                select: {
                    durationSeconds: true,
                    latencyP50Ms: true,
                    latencyP95Ms: true,
                    totalCostUsd: true,
                    startedAt: true,
                },
            }),
        ]);

        const durations = allCalls.map((c) => c.durationSeconds || 0).filter((d) => d > 0);
        const latencies = allCalls.map((c) => c.latencyP50Ms || 0).filter((l) => l > 0);
        const totalCost = allCalls.reduce((sum, c) => sum + c.totalCostUsd, 0);

        const avgDuration = durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : 0;
        const avgLatency = latencies.length > 0 ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0;

        // Group by day for chart data
        const dailyData: Record<string, { calls: number; duration: number; cost: number }> = {};
        for (const call of allCalls) {
            const day = call.startedAt.toISOString().split('T')[0];
            if (!dailyData[day]) dailyData[day] = { calls: 0, duration: 0, cost: 0 };
            dailyData[day].calls++;
            dailyData[day].duration += call.durationSeconds || 0;
            dailyData[day].cost += call.totalCostUsd;
        }

        return reply.send({
            success: true,
            data: {
                summary: {
                    totalCalls,
                    completedCalls,
                    failedCalls,
                    successRate: totalCalls > 0 ? ((completedCalls / totalCalls) * 100).toFixed(1) : '0',
                    avgDurationSeconds: Math.round(avgDuration),
                    avgLatencyMs: Math.round(avgLatency),
                    totalCostUsd: Math.round(totalCost * 100) / 100,
                },
                daily: Object.entries(dailyData)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([date, stats]) => ({ date, ...stats })),
            },
        });
    });

    // -------- Cost Breakdown --------
    fastify.get('/v1/analytics/costs', async (request, reply) => {
        const orgId = request.orgId!;
        const query = dateRangeSchema.parse(request.query);

        const where: Record<string, unknown> = { orgId };
        if (query.from || query.to) {
            where.recordedAt = {};
            if (query.from) (where.recordedAt as Record<string, unknown>).gte = new Date(query.from);
            if (query.to) (where.recordedAt as Record<string, unknown>).lte = new Date(query.to);
        }

        const records = await prisma.usageRecord.findMany({ where });

        const breakdown: Record<string, { quantity: number; cost: number }> = {
            stt_seconds: { quantity: 0, cost: 0 },
            llm_tokens: { quantity: 0, cost: 0 },
            tts_chars: { quantity: 0, cost: 0 },
            call_minutes: { quantity: 0, cost: 0 },
        };

        for (const r of records) {
            if (breakdown[r.metricType]) {
                breakdown[r.metricType].quantity += r.quantity;
                breakdown[r.metricType].cost += r.quantity * r.unitCostUsd;
            }
        }

        const totalCost = Object.values(breakdown).reduce((sum, b) => sum + b.cost, 0);

        return reply.send({
            success: true,
            data: { breakdown, totalCost: Math.round(totalCost * 100) / 100 },
        });
    });

    // -------- Agent Performance --------
    fastify.get('/v1/analytics/agents', async (request, reply) => {
        const orgId = request.orgId!;

        const agents = await prisma.agent.findMany({
            where: { orgId },
            include: {
                _count: { select: { calls: true } },
                calls: {
                    select: {
                        durationSeconds: true,
                        latencyP50Ms: true,
                        totalCostUsd: true,
                        status: true,
                    },
                },
            },
        });

        const agentMetrics = agents.map((agent) => {
            const completed = agent.calls.filter((c) => c.status === 'completed');
            const durations = completed.map((c) => c.durationSeconds || 0);
            const latencies = completed.map((c) => c.latencyP50Ms || 0).filter((l) => l > 0);

            return {
                id: agent.id,
                name: agent.name,
                totalCalls: agent._count.calls,
                completedCalls: completed.length,
                successRate: agent._count.calls > 0 ? ((completed.length / agent._count.calls) * 100).toFixed(1) : '0',
                avgDurationSeconds: durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0,
                avgLatencyMs: latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0,
                totalCostUsd: Math.round(agent.calls.reduce((sum, c) => sum + c.totalCostUsd, 0) * 100) / 100,
            };
        });

        return reply.send({ success: true, data: agentMetrics });
    });
}
