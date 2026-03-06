import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
    DATABASE_URL: z.string().default('file:./dev.db'),
    REDIS_URL: z.string().default('redis://localhost:6379'),
    PORT: z.coerce.number().default(3001),
    HOST: z.string().default('0.0.0.0'),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    JWT_SECRET: z.string().default('voicex-dev-jwt-secret'),
    JWT_EXPIRES_IN: z.string().default('7d'),
    SECRET_UNLOCK_KEY: z.string().default('483920174835261'),
    TWILIO_ACCOUNT_SID: z.string().default(''),
    TWILIO_AUTH_TOKEN: z.string().default(''),
    TWILIO_PHONE_NUMBER: z.string().default(''),
    DEEPGRAM_API_KEY: z.string().default(''),
    OPENAI_API_KEY: z.string().default(''),
    ELEVENLABS_API_KEY: z.string().default(''),
    PLATFORM_URL: z.string().default('http://localhost:3000'),
    API_URL: z.string().default('http://localhost:3001'),
    WS_URL: z.string().default('ws://localhost:3001'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
    process.exit(1);
}

export const config = parsed.data;

// Check which services are available
export const services = {
    twilio: !!(config.TWILIO_ACCOUNT_SID && config.TWILIO_AUTH_TOKEN),
    deepgram: !!config.DEEPGRAM_API_KEY,
    openai: !!config.OPENAI_API_KEY,
    elevenlabs: !!config.ELEVENLABS_API_KEY,
    redis: !!config.REDIS_URL,
};

export function logServiceStatus() {
    console.log('\n🔌 Service Status:');
    console.log(`  Twilio:      ${services.twilio ? '✅ Connected' : '⚠️  Mock mode'}`);
    console.log(`  Deepgram:    ${services.deepgram ? '✅ Connected' : '⚠️  Mock mode'}`);
    console.log(`  OpenAI:      ${services.openai ? '✅ Connected' : '⚠️  Mock mode'}`);
    console.log(`  ElevenLabs:  ${services.elevenlabs ? '✅ Connected' : '⚠️  Mock mode'}`);
    console.log(`  Redis:       ${services.redis ? '✅ Available' : '⚠️  In-memory fallback'}`);
    console.log('');
}
