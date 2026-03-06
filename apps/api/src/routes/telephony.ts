import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database';
import { SessionManager } from '../orchestration/session-manager';
import twilio from 'twilio';

const outboundSchema = z.object({
    toNumber: z.string(),
    agentId: z.string().uuid(),
});

// Initialize Twilio Client
const twilioClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

/**
 * Telephony Routes — handles Twilio webhooks and media stream setup
 */
export async function telephonyRoutes(fastify: FastifyInstance) {

    // -------- Twilio Inbound Webhook --------
    // Twilio calls this when a provisioned number receives a call
    fastify.all('/v1/telephony/inbound', async (request, reply) => {
        const body = request.body as Record<string, string>;
        const toNumber = body?.To || body?.to || '';
        const fromNumber = body?.From || body?.from || '';
        const callSid = body?.CallSid || body?.callSid || '';

        console.log(`[Telephony] Inbound call: ${fromNumber} → ${toNumber} (SID: ${callSid})`);

        // Normalize number by ensuring it starts with +
        const normalizedToNumber = toNumber.startsWith('+') ? toNumber : `+${toNumber.trim()}`;

        // Find the phone number and associated agent
        const phoneNumber = await prisma.phoneNumber.findFirst({
            where: { number: normalizedToNumber, releasedAt: null },
            include: { agent: true },
        });

        if (!phoneNumber || !phoneNumber.agent) {
            // No agent assigned — reject call
            reply.type('text/xml');
            return reply.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say>Sorry, this number is not currently configured. Please try again later.</Say>
  <Hangup/>
</Response>`);
        }

        // Create call record
        const call = await prisma.call.create({
            data: {
                orgId: phoneNumber.orgId,
                agentId: phoneNumber.agentId!,
                phoneNumberId: phoneNumber.id,
                direction: 'inbound',
                fromNumber,
                toNumber,
                status: 'in-progress',
                metadata: JSON.stringify({ twilioCallSid: callSid }),
            },
        });

        // Create session
        const session = SessionManager.create(call.id, phoneNumber.agentId!, phoneNumber.orgId);

        // Respond with TwiML to establish WebSocket media stream
        const wsUrl = `${(process.env.WS_URL || 'wss://localhost:3001').trim()}/v1/media-stream/${session.sessionId}`;

        reply.type('text/xml');
        return reply.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="${wsUrl}">
      <Parameter name="session_id" value="${session.sessionId}"/>
      <Parameter name="org_id" value="${phoneNumber.orgId}"/>
      <Parameter name="agent_id" value="${phoneNumber.agentId}"/>
      <Parameter name="call_id" value="${call.id}"/>
    </Stream>
  </Connect>
</Response>`);
    });

    // -------- Twilio Status Callback --------
    fastify.post('/v1/telephony/status', async (request, reply) => {
        const body = request.body as Record<string, string>;
        const callSid = body?.CallSid || '';
        const callStatus = body?.CallStatus || '';

        console.log(`[Telephony] Status update: ${callSid} → ${callStatus}`);

        // Update call status in DB if needed
        if (callStatus === 'completed' || callStatus === 'failed' || callStatus === 'no-answer') {
            // Find call by Twilio SID in metadata and update
            // This is a simplified version
        }

        return reply.send({ success: true });
    });

    // -------- Health check for telephony --------
    fastify.get('/v1/telephony/health', async (_request, reply) => {
        return reply.send({
            success: true,
            data: {
                activeCalls: SessionManager.getActiveCount(),
                status: 'operational',
            },
        });
    });

    // -------- Outbound Calling API --------
    fastify.post('/v1/telephony/outbound', async (request, reply) => {
        // Here we ideally verify the user with fastify.authenticate hook
        // Since this route isn't currently protected by jwtAuth in the global hook, we should do basic validation.

        try {
            const body = outboundSchema.parse(request.body);

            // Find the agent to make sure it exists
            const agent = await prisma.agent.findUnique({
                where: { id: body.agentId }
            });

            if (!agent) {
                return reply.status(404).send({ success: false, error: 'Agent not found' });
            }

            // Find a Twilio number belonging to this agent
            let phoneNumber = await prisma.phoneNumber.findFirst({
                where: { agentId: agent.id, provider: 'twilio', releasedAt: null }
            });

            // Fallback: Use ANY Twilio number in the organization
            if (!phoneNumber) {
                phoneNumber = await prisma.phoneNumber.findFirst({
                    where: { orgId: agent.orgId, provider: 'twilio', releasedAt: null }
                });
            }

            if (!phoneNumber) {
                return reply.status(400).send({ success: false, error: 'No phone number available in your account to use as Caller ID.' });
            }

            // Public backend URL
            const publicUrl = process.env.WS_URL ? process.env.WS_URL.replace('wss://', 'https://').replace('ws://', 'http://') : 'https://localhost:3001';

            // Note: ngrok/localtunnel URLs should be https:// format
            const twimlWebhookUrl = `${publicUrl}/v1/telephony/outbound/twiml?agentId=${agent.id}&orgId=${agent.orgId}`;

            console.log(`[Telephony] Initiating outbound call to ${body.toNumber} from ${phoneNumber.number}`);

            // Initiate the call via Twilio
            const call = await twilioClient.calls.create({
                url: twimlWebhookUrl,
                to: body.toNumber,
                from: phoneNumber.number,
            });

            console.log(`[Telephony] Outbound call created successfully. Twilio SID: ${call.sid}`);

            return reply.send({ success: true, data: { callSid: call.sid } });
        } catch (error: any) {
            console.error('[Telephony] Outbound call failed:', error);
            return reply.status(500).send({ success: false, error: error.message || 'Failed to initiate outbound call' });
        }
    });

    // -------- Outbound TwiML Webhook --------
    fastify.all('/v1/telephony/outbound/twiml', async (request, reply) => {
        const query = request.query as Record<string, string>;
        const body = request.body as Record<string, string>;

        const agentId = query.agentId;
        const orgId = query.orgId;
        const callSid = body?.CallSid || '';
        const toNumber = body?.To || '';
        const fromNumber = body?.From || '';

        console.log(`[Telephony] Outbound call answered by ${toNumber} (SID: ${callSid})`);

        if (!agentId || !orgId) {
            reply.type('text/xml');
            return reply.send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say>Agent configuration missing.</Say><Hangup/></Response>`);
        }

        // If we reach here, the user has pressed a digit and the trial prompt is cleared.
        // OR we've bypassed the gather. Time to connect the AI stream!

        console.log(`[Telephony] Trial prompt cleared. Connecting stream for SID: ${callSid}`);

        // Find phone number to link back to the call record
        let phoneNumber = await prisma.phoneNumber.findFirst({
            where: { number: fromNumber, agentId }
        });

        // Create call record in our DB
        const call = await prisma.call.create({
            data: {
                orgId: orgId,
                agentId: agentId,
                phoneNumberId: phoneNumber?.id,
                direction: 'outbound',
                fromNumber,
                toNumber,
                status: 'in-progress',
                metadata: JSON.stringify({ twilioCallSid: callSid }),
            },
        });

        // Create session
        const session = SessionManager.create(call.id, agentId, orgId);

        const wsUrl = `${(process.env.WS_URL || 'wss://localhost:3001').trim()}/v1/media-stream/${session.sessionId}`;

        reply.type('text/xml');
        return reply.send(`<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="${wsUrl}">
      <Parameter name="session_id" value="${session.sessionId}"/>
      <Parameter name="org_id" value="${orgId}"/>
      <Parameter name="agent_id" value="${agentId}"/>
      <Parameter name="call_id" value="${call.id}"/>
    </Stream>
  </Connect>
</Response>`);
    });
}
