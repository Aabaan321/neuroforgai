import { prisma } from '../src/config/database';
import bcrypt from 'bcrypt';
import crypto from 'crypto';

/**
 * Seed the database with demo data
 */
async function seed() {
    console.log('🌱 Seeding database...');

    // Create demo organization
    const org = await prisma.organization.upsert({
        where: { slug: 'voicex-demo' },
        update: {},
        create: {
            name: 'VoiceX Demo',
            slug: 'voicex-demo',
            plan: 'pro',
            settings: JSON.stringify({
                maxConcurrentCalls: 50,
                recordingEnabled: true,
            }),
        },
    });

    // Create demo user
    const passwordHash = await bcrypt.hash('demo1234', 12);
    const user = await prisma.user.upsert({
        where: { email: 'demo@voicex.io' },
        update: {},
        create: {
            orgId: org.id,
            email: 'demo@voicex.io',
            name: 'Demo User',
            passwordHash,
            role: 'admin',
        },
    });

    // Create demo API key
    const rawKey = `vx_live_${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = await bcrypt.hash(rawKey, 10);
    await prisma.apiKey.create({
        data: {
            orgId: org.id,
            name: 'Demo API Key',
            keyPrefix: rawKey.slice(0, 12),
            keyHash,
            permissions: 'all',
        },
    });

    // Create demo agents
    const agents = [
        {
            name: 'Customer Support Agent',
            description: 'Handles general customer inquiries and support tickets',
            systemPrompt: 'You are a friendly and professional customer support agent for VoiceX. Help callers with their questions about our platform, billing, and technical issues. Be concise, empathetic, and solution-oriented.',
            language: 'en-US',
        },
        {
            name: 'Sales Qualifier',
            description: 'Qualifies inbound sales leads and books demos',
            systemPrompt: 'You are a professional sales development representative for VoiceX. Your goal is to qualify leads by understanding their needs, company size, and use case. Ask relevant questions and offer to book a demo with our sales team.',
            language: 'en-US',
        },
        {
            name: 'Appointment Scheduler',
            description: 'Books and manages appointments',
            systemPrompt: 'You are a friendly appointment scheduling assistant. Help callers book, reschedule, or cancel appointments. Be efficient and confirm all details before finalizing.',
            language: 'en-US',
        },
    ];

    for (const agentData of agents) {
        await prisma.agent.create({
            data: {
                orgId: org.id,
                ...agentData,
                voiceConfig: JSON.stringify({ provider: 'openai', voiceId: 'alloy', speed: 1.0 }),
                behaviorConfig: JSON.stringify({
                    interruptEnabled: true,
                    interruptSensitivity: 50,
                    silenceTimeoutMs: 5000,
                    maxDurationSeconds: 1800,
                    fallbackMessage: "I'm sorry, could you repeat that?",
                    endConditions: [],
                }),
                llmConfig: JSON.stringify({ provider: 'openai', model: 'gpt-4o', temperature: 0.7, maxTokens: 1000 }),
                sttConfig: JSON.stringify({ provider: 'deepgram', model: 'nova-2', language: 'en-US' }),
                ttsConfig: JSON.stringify({ provider: 'openai', voiceId: 'alloy' }),
                toolsConfig: JSON.stringify([]),
                memoryConfig: JSON.stringify({ type: 'session', retentionDays: 30 }),
            },
        });
    }

    // Create demo calls with transcripts
    const agent = await prisma.agent.findFirst({ where: { orgId: org.id } });
    if (agent) {
        for (let i = 0; i < 15; i++) {
            const startDate = new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000);
            const duration = Math.floor(30 + Math.random() * 300);
            const endDate = new Date(startDate.getTime() + duration * 1000);

            const call = await prisma.call.create({
                data: {
                    orgId: org.id,
                    agentId: agent.id,
                    direction: Math.random() > 0.3 ? 'inbound' : 'outbound',
                    fromNumber: `+1415555${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`,
                    toNumber: `+1650555${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`,
                    status: Math.random() > 0.1 ? 'completed' : 'failed',
                    durationSeconds: duration,
                    startedAt: startDate,
                    endedAt: endDate,
                    endReason: 'completed',
                    latencyP50Ms: Math.floor(200 + Math.random() * 300),
                    latencyP95Ms: Math.floor(400 + Math.random() * 400),
                    totalCostUsd: Math.round(duration * 0.001 * 100) / 100,
                },
            });

            // Add transcript segments
            const exchanges = Math.floor(2 + Math.random() * 6);
            for (let j = 0; j < exchanges; j++) {
                await prisma.transcriptSegment.create({
                    data: {
                        callId: call.id,
                        role: j % 2 === 0 ? 'user' : 'assistant',
                        content: j % 2 === 0
                            ? ['Hi, I need help with my account.', 'Can you check my billing?', 'I want to upgrade my plan.', 'What features are included?'][Math.floor(Math.random() * 4)]
                            : ['Of course! I\'d be happy to help. Let me look into that for you.', 'Sure, let me pull up your account details.', 'I can help you with that. Let me check the available options.'][Math.floor(Math.random() * 3)],
                        startedAtMs: j * 5000,
                        endedAtMs: j * 5000 + 3000,
                        confidence: 0.9 + Math.random() * 0.1,
                        isFinal: true,
                    },
                });
            }

            // Add usage records
            await prisma.usageRecord.create({
                data: {
                    orgId: org.id,
                    callId: call.id,
                    metricType: 'call_minutes',
                    quantity: duration / 60,
                    unitCostUsd: 0.01,
                    recordedAt: endDate,
                },
            });

            await prisma.usageRecord.create({
                data: {
                    orgId: org.id,
                    callId: call.id,
                    metricType: 'stt_seconds',
                    quantity: duration * 0.6,
                    unitCostUsd: 0.0001,
                    recordedAt: endDate,
                },
            });

            await prisma.usageRecord.create({
                data: {
                    orgId: org.id,
                    callId: call.id,
                    metricType: 'llm_tokens',
                    quantity: Math.floor(200 + Math.random() * 800),
                    unitCostUsd: 0.00003,
                    recordedAt: endDate,
                },
            });
        }
    }

    console.log('✅ Database seeded successfully!');
    console.log(`\n📋 Demo Credentials:`);
    console.log(`   Email:    demo@voicex.io`);
    console.log(`   Password: demo1234`);
    console.log(`   API Key:  ${rawKey}`);
    console.log('');
}

seed()
    .catch((err) => {
        console.error('❌ Seed failed:', err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
