<![CDATA[# VoiceX — Documentation

> **Programmable Real-Time Voice AI Platform**
> Version 1.0.0

---

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture](#2-architecture)
3. [Project Structure](#3-project-structure)
4. [Getting Started](#4-getting-started)
5. [Configuration & Environment Variables](#5-configuration--environment-variables)
6. [Database Schema](#6-database-schema)
7. [API Reference](#7-api-reference)
8. [Orchestration Engine](#8-orchestration-engine)
9. [Streaming Pipeline](#9-streaming-pipeline)
10. [WebSocket Protocols](#10-websocket-protocols)
11. [Authentication & Security](#11-authentication--security)
12. [Shared Types](#12-shared-types)
13. [Web Dashboard](#13-web-dashboard)
14. [Pricing Tiers & Limits](#14-pricing-tiers--limits)

---

## 1. Overview

**VoiceX** is a full-stack, programmable, real-time Voice AI platform built as a monorepo. It enables developers and businesses to create, configure, and deploy AI-powered voice agents that can handle phone calls (inbound/outbound) and browser-based conversations with sub-second latency.

### Key Capabilities

| Capability | Description |
|---|---|
| **AI Voice Agents** | Fully configurable agents with custom system prompts, voices, LLM models, and behavior settings |
| **Real-Time Streaming** | Sub-500ms first-byte response via sentence-level TTS streaming |
| **Telephony Integration** | Twilio-powered inbound/outbound calling with bi-directional WebSocket audio |
| **Browser Calls** | WebSocket-based browser voice widget for web applications |
| **Barge-In Detection** | Configurable interrupt handling so callers can naturally interrupt the AI |
| **Tool Calling** | Mid-conversation webhooks, CRM lookups, knowledge base queries, and call transfers |
| **Multi-Tenant** | Organization-based isolation with API keys, RBAC, and tiered plans |
| **Analytics** | Call metrics, cost breakdown, agent performance, and latency tracking |
| **Conversation Memory** | Session-scoped and persistent memory with entity extraction |

### Tech Stack

| Layer | Technology |
|---|---|
| **API Server** | Fastify (Node.js) + TypeScript |
| **Database** | SQLite via Prisma ORM |
| **Web Frontend** | Next.js 14 + React 18 + TailwindCSS |
| **State Management** | Zustand (web), In-memory Map (API sessions) |
| **Telephony** | Twilio (Voice + Media Streams) |
| **Speech-to-Text** | Deepgram (Nova-2/Nova-3) |
| **LLM** | OpenAI GPT-4o / GPT-4o-mini (pluggable: Groq, Anthropic, Together) |
| **Text-to-Speech** | OpenAI TTS / ElevenLabs (pluggable: Cartesia) |
| **Queue (optional)** | BullMQ + Redis |
| **Validation** | Zod |
| **Auth** | JWT + bcrypt + API Keys |
| **Charts** | Recharts |

---

## 2. Architecture

### High-Level Architecture

```
┌──────────────────────────────┐
│        Web Dashboard         │  (Next.js — port 3000)
│   Login, Agents, Calls, etc. │
└────────────┬─────────────────┘
             │ REST API + WebSocket
             ▼
┌──────────────────────────────────────────────────────────────────┐
│                        VoiceX API Server                         │
│                    (Fastify — port 3001)                         │
│                                                                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  ┌─────────────┐ │
│  │  Routes   │  │Middleware │  │  WebSocket    │  │   Config    │ │
│  │ (REST)    │  │(Auth,Err) │  │  Handlers     │  │ (Env, DB)   │ │
│  └─────┬────┘  └──────────┘  └──────┬───────┘  └─────────────┘ │
│        │                            │                            │
│        ▼                            ▼                            │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │               Orchestration Engine                        │   │
│  │  CallEngine → StateMachine → InterruptHandler             │   │
│  │  SessionManager → MemoryManager → ToolCaller              │   │
│  └──────────────────────┬───────────────────────────────────┘   │
│                         │                                        │
│                         ▼                                        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │               Streaming Pipeline                          │   │
│  │  Audio In → STT (Deepgram) → LLM (OpenAI) → TTS → Out   │   │
│  │            PipelineController manages the full chain       │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
└──────────────────┬───────────────────────────────────────────────┘
                   │
        ┌──────────┼──────────┐
        ▼          ▼          ▼
   ┌────────┐ ┌────────┐ ┌────────┐
   │ Twilio │ │Deepgram│ │ OpenAI │
   │ (PSTN) │ │ (STT)  │ │(LLM+   │
   │        │ │        │ │  TTS)  │
   └────────┘ └────────┘ └────────┘
```

### Call Flow (Inbound)

```
1. Caller dials Twilio number
2. Twilio sends webhook → POST /v1/telephony/inbound
3. Server creates Call record + Session
4. Server responds with TwiML → <Connect><Stream url="ws://..."/></Connect>
5. Twilio opens WebSocket media stream to /v1/media-stream/:sessionId
6. CallEngine + PipelineController are instantiated
7. Audio flows: Twilio → STT → LLM → TTS → Twilio (bidirectional)
8. Call ends → Session persisted to DB (transcripts, tool calls, duration)
```

### Call State Machine

```
INITIALIZING → GREETING → LISTENING → PROCESSING → SPEAKING → LISTENING (loop)
                                                                ↓
                                                         TRANSFERRING / ENDING → ENDED
```

Valid state transitions are enforced atomically:

| From | Allowed Transitions |
|---|---|
| `initializing` | `greeting`, `ending` |
| `greeting` | `speaking`, `listening`, `ending` |
| `listening` | `processing`, `ending`, `transferring` |
| `processing` | `speaking`, `ending`, `transferring` |
| `speaking` | `listening`, `ending`, `transferring` |
| `transferring` | `ended` |
| `ending` | `ended` |
| `ended` | *(terminal)* |

---

## 3. Project Structure

```
voicex/                           # Root monorepo
├── package.json                  # Workspace config, root scripts
├── apps/
│   ├── api/                      # Backend API server
│   │   ├── package.json          # @voicex/api
│   │   ├── prisma/
│   │   │   ├── schema.prisma     # Database schema (12 models)
│   │   │   ├── seed.ts           # Seed data
│   │   │   └── dev.db            # SQLite database
│   │   ├── src/
│   │   │   ├── server.ts         # Fastify entry point
│   │   │   ├── config/
│   │   │   │   ├── index.ts      # Environment config (Zod validated)
│   │   │   │   └── database.ts   # Prisma client singleton
│   │   │   ├── middleware/
│   │   │   │   ├── auth.ts       # JWT + API Key authentication
│   │   │   │   └── error-handler.ts
│   │   │   ├── routes/
│   │   │   │   ├── auth.ts       # Register, Login, Me
│   │   │   │   ├── agents.ts     # CRUD for AI agents
│   │   │   │   ├── calls.ts      # Call management
│   │   │   │   ├── phone-numbers.ts
│   │   │   │   ├── webhooks.ts
│   │   │   │   ├── analytics.ts  # Metrics & cost breakdown
│   │   │   │   ├── api-keys.ts   # API key management
│   │   │   │   └── telephony.ts  # Twilio inbound/outbound
│   │   │   ├── orchestration/
│   │   │   │   ├── call-engine.ts       # Main call orchestrator
│   │   │   │   ├── session-manager.ts   # In-memory session store
│   │   │   │   ├── state-machine.ts     # Call state transitions
│   │   │   │   ├── interrupt-handler.ts # Barge-in detection
│   │   │   │   ├── tool-caller.ts       # External tool execution
│   │   │   │   └── memory-manager.ts    # Short/long-term memory
│   │   │   ├── streaming/
│   │   │   │   ├── pipeline-controller.ts  # Full audio chain
│   │   │   │   ├── stt-module.ts           # Deepgram STT
│   │   │   │   ├── llm-module.ts           # OpenAI LLM streaming
│   │   │   │   └── tts-module.ts           # OpenAI/ElevenLabs TTS
│   │   │   ├── websocket/
│   │   │   │   ├── media-stream.ts   # Twilio + browser WS handlers
│   │   │   │   └── test-call.ts      # Ultra-low-latency test call
│   │   │   └── services/
│   │   │       └── api-key.service.ts
│   │   └── tsconfig.json
│   │
│   └── web/                      # Frontend dashboard
│       ├── package.json          # @voicex/web
│       ├── next.config.js
│       ├── tailwind.config.js
│       └── src/
│           ├── app/
│           │   ├── page.tsx           # Login / Register
│           │   ├── layout.tsx
│           │   ├── globals.css
│           │   └── dashboard/
│           │       ├── layout.tsx     # Sidebar navigation
│           │       ├── page.tsx       # Dashboard overview
│           │       ├── agents/        # Agent management UI
│           │       ├── calls/         # Call logs
│           │       ├── analytics/     # Charts & metrics
│           │       ├── phone-numbers/ # Number management
│           │       ├── api-keys/      # API key management
│           │       ├── webhooks/      # Webhook configuration
│           │       ├── test-call/     # Browser-based test call
│           │       ├── billing/       # Usage & billing
│           │       └── settings/      # Organization settings
│           └── lib/
│               └── api.ts         # API client helper
│
└── packages/
    └── shared/                   # Shared types & constants
        └── src/
            └── index.ts          # TypeScript interfaces, enums, tier limits
```

---

## 4. Getting Started

### Prerequisites

- **Node.js** 18+
- **npm** 9+ (workspace support)

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd voicex

# Install all dependencies (root + workspaces)
npm install

# Generate Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Seed demo data
npm run db:seed
```

### Running in Development

```bash
# Start both API and Web concurrently
npm run dev

# Or start individually:
npm run dev:api    # API on http://localhost:3001
npm run dev:web    # Web on http://localhost:3000
```

### Environment Setup

Copy the `.env` file in `apps/api/` and configure your API keys:

```env
DATABASE_URL=file:./dev.db
PORT=3001
HOST=0.0.0.0
NODE_ENV=development
JWT_SECRET=your-jwt-secret
PLATFORM_URL=http://localhost:3000
API_URL=http://localhost:3001
WS_URL=ws://localhost:3001

# External services (optional — falls back to mock mode)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
DEEPGRAM_API_KEY=
OPENAI_API_KEY=
ELEVENLABS_API_KEY=
```

> **Note:** All external services gracefully degrade to **mock mode** when API keys are not provided, allowing development without any third-party accounts.

---

## 5. Configuration & Environment Variables

All environment variables are validated at startup using **Zod**. If any required variable is missing or invalid, the server exits with a descriptive error.

| Variable | Type | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | string | `file:./dev.db` | Prisma database connection string |
| `REDIS_URL` | string | `redis://localhost:6379` | Redis connection for BullMQ queues |
| `PORT` | number | `3001` | API server port |
| `HOST` | string | `0.0.0.0` | API server host |
| `NODE_ENV` | enum | `development` | `development` \| `production` \| `test` |
| `JWT_SECRET` | string | `voicex-dev-jwt-secret` | Secret for JWT token signing |
| `JWT_EXPIRES_IN` | string | `7d` | JWT token expiration |
| `TWILIO_ACCOUNT_SID` | string | `""` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | string | `""` | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | string | `""` | Default Twilio phone number |
| `DEEPGRAM_API_KEY` | string | `""` | Deepgram API key for STT |
| `OPENAI_API_KEY` | string | `""` | OpenAI API key for LLM + TTS |
| `ELEVENLABS_API_KEY` | string | `""` | ElevenLabs API key for TTS |
| `PLATFORM_URL` | string | `http://localhost:3000` | Frontend URL (for CORS) |
| `API_URL` | string | `http://localhost:3001` | Public API URL |
| `WS_URL` | string | `ws://localhost:3001` | Public WebSocket URL |

### Service Status Detection

At startup, the server auto-detects which services are available based on the presence of API keys:

```
🔌 Service Status:
  Twilio:      ✅ Connected / ⚠️  Mock mode
  Deepgram:    ✅ Connected / ⚠️  Mock mode
  OpenAI:      ✅ Connected / ⚠️  Mock mode
  ElevenLabs:  ✅ Connected / ⚠️  Mock mode
  Redis:       ✅ Available  / ⚠️  In-memory fallback
```

---

## 6. Database Schema

VoiceX uses **Prisma ORM** with **SQLite** (easily swappable to PostgreSQL for production). The schema contains **12 models** organized into logical groups:

### Entity Relationship Diagram

```mermaid
erDiagram
    Organization ||--o{ User : has
    Organization ||--o{ ApiKey : has
    Organization ||--o{ Agent : has
    Organization ||--o{ PhoneNumber : has
    Organization ||--o{ Call : has
    Organization ||--o{ Webhook : has
    Organization ||--o{ UsageRecord : has
    Agent ||--o{ PhoneNumber : assigned
    Agent ||--o{ Call : handles
    PhoneNumber ||--o{ Call : receives
    Call ||--o{ TranscriptSegment : contains
    Call ||--o{ ToolCall : triggers
    Call ||--o{ UsageRecord : generates
    Webhook ||--o{ WebhookDelivery : delivers
```

### Models

#### Organization
Multi-tenant root entity. All resources are scoped to an organization.

| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary key |
| `name` | String | Organization name |
| `slug` | String | Unique URL slug |
| `plan` | String | `free` \| `starter` \| `pro` \| `business` \| `enterprise` |
| `settings` | JSON String | Flexible configuration |

#### User
Dashboard users within an organization.

| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary key |
| `orgId` | UUID | FK → Organization |
| `email` | String | Unique email |
| `name` | String | Display name |
| `passwordHash` | String | bcrypt hash |
| `role` | String | `admin` \| `developer` \| `viewer` |

#### Agent
AI voice agent configuration — the core entity.

| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary key |
| `orgId` | UUID | FK → Organization |
| `name` | String | Agent name |
| `description` | String | Agent description |
| `systemPrompt` | String | LLM system prompt (up to 10,000 chars) |
| `language` | String | Language code (default: `en-US`) |
| `voiceConfig` | JSON | `{ provider, voiceId, speed, pitch }` |
| `behaviorConfig` | JSON | `{ interruptEnabled, sensitivity, silenceTimeout, maxDuration, fallbackMessage, endConditions }` |
| `llmConfig` | JSON | `{ model, temperature, maxTokens, provider }` |
| `sttConfig` | JSON | `{ model, language, provider }` |
| `ttsConfig` | JSON | `{ provider, voiceId }` |
| `toolsConfig` | JSON | Array of tool definitions |
| `memoryConfig` | JSON | `{ type, retentionDays }` |
| `active` | Boolean | Whether the agent is active |

#### ApiKey
API keys for programmatic access (prefixed `vx_live_` or `vx_test_`).

| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary key |
| `orgId` | UUID | FK → Organization |
| `name` | String | Key name |
| `keyPrefix` | String | First 8 chars of key |
| `keyHash` | String | bcrypt hash of full key |
| `permissions` | String | `all` \| `read` \| `write` |
| `revoked` | Boolean | Whether the key has been revoked |
| `expiresAt` | DateTime? | Optional expiration |

#### PhoneNumber
Provisioned phone numbers linked to agents.

| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary key |
| `orgId` | UUID | FK → Organization |
| `agentId` | UUID? | FK → Agent (nullable) |
| `number` | String | E.164 format phone number (unique) |
| `country` | String | Country code |
| `provider` | String | Telephony provider (default: `twilio`) |
| `providerSid` | String? | Provider reference ID |

#### Call
Every voice interaction (inbound, outbound, or web).

| Field | Type | Description |
|---|---|---|
| `id` | UUID | Primary key |
| `orgId` | UUID | FK → Organization |
| `agentId` | UUID? | FK → Agent |
| `phoneNumberId` | UUID? | FK → PhoneNumber |
| `direction` | String | `inbound` \| `outbound` \| `web` |
| `fromNumber` | String? | Caller number |
| `toNumber` | String? | Called number |
| `status` | String | `initiated` \| `ringing` \| `in-progress` \| `completed` \| `failed` |
| `durationSeconds` | Int? | Call duration |
| `endReason` | String? | `completed` \| `caller-hangup` \| `agent-hangup` \| `error` \| `timeout` \| `transferred` |
| `latencyP50Ms` | Int? | Median response latency |
| `latencyP95Ms` | Int? | 95th percentile latency |
| `totalCostUsd` | Float | Total cost of the call |
| `recordingUrl` | String? | URL to call recording |

#### TranscriptSegment
Individual lines of conversation within a call.

| Field | Type | Description |
|---|---|---|
| `callId` | UUID | FK → Call |
| `role` | String | `user` \| `assistant` \| `system` |
| `content` | String | Text content |
| `startedAtMs` | Int? | Millisecond offset from call start |
| `endedAtMs` | Int? | End offset |
| `confidence` | Float? | STT confidence score |
| `isFinal` | Boolean | Whether this is a final transcript |

#### ToolCall
Tools invoked during a conversation (webhooks, CRM, KB).

| Field | Type | Description |
|---|---|---|
| `callId` | UUID | FK → Call |
| `toolName` | String | Name of the tool |
| `input` | JSON | Tool input parameters |
| `output` | JSON | Tool response |
| `latencyMs` | Int? | Tool execution time |
| `status` | String | `pending` \| `success` \| `failed` \| `timeout` |

#### Webhook & WebhookDelivery
Customer-configured webhooks for event notifications.

#### UsageRecord
Billing and usage tracking per metric type: `stt_seconds`, `llm_tokens`, `tts_chars`, `call_minutes`.

---

## 7. API Reference

All API endpoints are prefixed with `/v1`. Responses follow a consistent format:

```json
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "limit": 20, "total": 100 },
  "error": { "code": "NOT_FOUND", "message": "Resource not found" }
}
```

### Authentication Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/auth/register` | 🔓 Public | Create account + organization |
| `POST` | `/v1/auth/login` | 🔓 Public | Sign in, returns JWT token |
| `GET` | `/v1/auth/me` | 🔒 JWT | Get current user info |

#### POST `/v1/auth/register`

**Body:**
```json
{
  "email": "user@example.com",
  "password": "securepass123",
  "name": "John Doe",
  "orgName": "Acme Inc."
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOi...",
    "user": { "id": "...", "email": "...", "name": "...", "role": "admin" },
    "organization": { "id": "...", "name": "Acme Inc.", "slug": "acme-inc-abc123", "plan": "free" }
  }
}
```

#### POST `/v1/auth/login`

**Body:**
```json
{
  "email": "user@example.com",
  "password": "securepass123"
}
```

### Agent Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/agents` | 🔒 JWT/API Key | Create a new agent |
| `GET` | `/v1/agents` | 🔒 JWT/API Key | List all agents |
| `GET` | `/v1/agents/:id` | 🔒 JWT/API Key | Get agent details |
| `PATCH` | `/v1/agents/:id` | 🔒 JWT/API Key | Update agent |
| `DELETE` | `/v1/agents/:id` | 🔒 JWT/API Key | Delete agent |

#### POST `/v1/agents` — Create Agent

**Body (all fields optional except `name`):**
```json
{
  "name": "Sales Assistant",
  "description": "Handles inbound sales inquiries",
  "systemPrompt": "You are a helpful sales assistant for Acme Inc...",
  "language": "en-US",
  "voiceConfig": {
    "provider": "openai",
    "voiceId": "alloy",
    "speed": 1.0
  },
  "behaviorConfig": {
    "interruptEnabled": true,
    "interruptSensitivity": 50,
    "silenceTimeoutMs": 5000,
    "maxDurationSeconds": 1800,
    "fallbackMessage": "Sorry, could you repeat that?",
    "endConditions": [
      { "type": "keyword", "value": "goodbye" }
    ]
  },
  "llmConfig": {
    "provider": "openai",
    "model": "gpt-4o",
    "temperature": 0.7,
    "maxTokens": 1000
  },
  "sttConfig": {
    "provider": "deepgram",
    "model": "nova-2",
    "language": "en-US"
  },
  "ttsConfig": {
    "provider": "openai",
    "voiceId": "alloy"
  },
  "toolsConfig": [
    {
      "name": "lookup_order",
      "type": "webhook",
      "description": "Look up customer order status",
      "config": { "url": "https://api.example.com/orders", "method": "POST" }
    }
  ],
  "memoryConfig": {
    "type": "session",
    "retentionDays": 30
  }
}
```

**Supported provider values:**

| Config | Supported Providers |
|---|---|
| `voiceConfig.provider` | `openai`, `elevenlabs`, `cartesia` |
| `llmConfig.provider` | `openai`, `groq`, `anthropic`, `together` |
| `sttConfig.provider` | `deepgram`, `assemblyai`, `whisper` |
| `ttsConfig.provider` | `openai`, `elevenlabs`, `cartesia` |
| `toolsConfig[].type` | `webhook`, `knowledge_base`, `crm`, `transfer`, `database` |
| `memoryConfig.type` | `none`, `session`, `persistent` |

### Call Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/calls/outbound` | 🔒 JWT/API Key | Initiate outbound call |
| `GET` | `/v1/calls` | 🔒 JWT/API Key | List calls (paginated, filterable) |
| `GET` | `/v1/calls/:id` | 🔒 JWT/API Key | Get call details with transcript |
| `GET` | `/v1/calls/:id/transcript` | 🔒 JWT/API Key | Get call transcript |
| `POST` | `/v1/calls/:id/end` | 🔒 JWT/API Key | Force-end an active call |

#### GET `/v1/calls` — Query Parameters

| Param | Type | Description |
|---|---|---|
| `agentId` | UUID | Filter by agent |
| `status` | String | Filter by status |
| `direction` | String | `inbound` \| `outbound` \| `web` |
| `page` | Number | Page number (default: 1) |
| `limit` | Number | Items per page (1–100, default: 20) |

### Phone Number Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/phone-numbers` | 🔒 JWT | Provision a new number |
| `GET` | `/v1/phone-numbers` | 🔒 JWT | List phone numbers |
| `PATCH` | `/v1/phone-numbers/:id` | 🔒 JWT | Assign/unassign agent |
| `DELETE` | `/v1/phone-numbers/:id` | 🔒 JWT | Release a number |

### Telephony Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `ALL` | `/v1/telephony/inbound` | 🔓 Twilio | Inbound call webhook |
| `POST` | `/v1/telephony/status` | 🔓 Twilio | Call status callback |
| `GET` | `/v1/telephony/health` | 🔓 Public | Telephony health check |
| `POST` | `/v1/telephony/outbound` | 🔒 JWT | Initiate outbound call via Twilio |
| `ALL` | `/v1/telephony/outbound/twiml` | 🔓 Twilio | Outbound TwiML webhook |

### Analytics Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/v1/analytics/calls` | 🔒 JWT | Call metrics (total, success rate, avg duration, avg latency, cost, daily breakdown) |
| `GET` | `/v1/analytics/costs` | 🔒 JWT | Cost breakdown by metric type (STT, LLM, TTS, call minutes) |
| `GET` | `/v1/analytics/agents` | 🔒 JWT | Per-agent performance metrics |

#### GET `/v1/analytics/calls` — Query Parameters

| Param | Type | Description |
|---|---|---|
| `from` | ISO date | Start date filter |
| `to` | ISO date | End date filter |
| `agentId` | UUID | Filter by agent |

### Webhook Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/webhooks` | 🔒 JWT | Register a webhook |
| `GET` | `/v1/webhooks` | 🔒 JWT | List webhooks |
| `PATCH` | `/v1/webhooks/:id` | 🔒 JWT | Update webhook |
| `DELETE` | `/v1/webhooks/:id` | 🔒 JWT | Delete webhook |

**Supported webhook events:** `call.started`, `call.ended`, `call.transferred`, `tool.called`, `transcript.updated`, `agent.updated`

### API Key Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/v1/api-keys` | 🔒 JWT | Generate API key |
| `GET` | `/v1/api-keys` | 🔒 JWT | List API keys |

### Health & Info

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Server health + active call count |
| `GET` | `/v1` | API info + available endpoints |

---

## 8. Orchestration Engine

The orchestration engine is the core runtime that manages each live call. It coordinates session state, audio processing, interrupts, tool execution, and memory.

### CallEngine (`orchestration/call-engine.ts`)

The main orchestrator for each call. Extends `EventEmitter` and coordinates all sub-components.

**Lifecycle:**

```
constructor(callId, agentId, orgId)
  → Creates session via SessionManager
  → Initializes StateMachine, InterruptHandler, ToolCaller, MemoryManager
  → Sets up internal event handlers

initialize()
  → Loads agent config from database
  → Configures interrupt sensitivity
  → Sets max duration timer
  → Transitions to 'greeting' state
  → Emits 'ready'

onStreamReady()
  → Triggers auto-greeting (for outbound calls)
  → Emits 'processWithLLM' with initial greeting prompt

onAudioReceived(audioData)
  → Checks for barge-in interrupt
  → Forwards audio to STT
  → Resets silence timer

onTranscriptReceived(text, isFinal, confidence)
  → Adds to session transcript
  → Extracts entities (name, email, phone)
  → If final: transitions to 'processing', emits 'processWithLLM'

onLLMToken(token) → Transitions to 'speaking', forwards to TTS
onLLMComplete(response) → Saves assistant response to transcript
onTTSComplete() → Transitions back to 'listening'

end(reason)
  → Clears timers
  → Persists session to database
  → Cleans up listeners
```

**Events emitted:**
- `ready` — Call engine initialized
- `processWithLLM` — Request LLM generation
- `interrupt` — User barge-in detected
- `stopTTS` — Stop current TTS playback
- `audioForSTT` — Raw audio for speech-to-text
- `tokenForTTS` — LLM token for text-to-speech
- `stateChange` — State machine transition
- `silenceTimeout` — No speech detected
- `callEnded` — Call ended

### SessionManager (`orchestration/session-manager.ts`)

In-memory session store (would use Redis in production). Provides static methods for CRUD operations on call sessions.

**Key methods:**
- `create(callId, agentId, orgId)` → Creates a new session
- `get(sessionId)` / `getByCallId(callId)` → Retrieve sessions
- `updateState(sessionId, state)` → Atomic state update
- `addTranscript(sessionId, entry)` → Append transcript
- `addToolCall(sessionId, entry)` → Log tool invocation
- `updateMemory(sessionId, key, value)` → Store extracted entity
- `persist(sessionId)` → Saves transcripts, tool calls, and call duration to database
- `getActiveSessions()` / `getActiveCount()` → Monitor active calls
- `destroy(sessionId)` → Remove without persisting

### InterruptHandler (`orchestration/interrupt-handler.ts`)

Detects **barge-in** — when the caller speaks while the AI agent is still speaking.

**Configuration:**
- `sensitivity` (0–100): Higher = easier to interrupt
  - 0 = threshold 1.0 (almost impossible to interrupt)
  - 100 = threshold 0.0 (any speech interrupts)
- `gracePeriodMs` (default: 2000ms): Time after agent starts speaking where interrupts are ignored
- `interruptCooldownMs` (default: 500ms): Minimum time between consecutive interrupts

**Logic:** When user speech is detected (`confidence >= threshold`), the handler emits an `interrupt` event, which causes the CallEngine to stop TTS playback and transition to `listening`.

### ToolCaller (`orchestration/tool-caller.ts`)

Executes external tools mid-conversation with a configurable timeout (default: 2s).

**Supported tool types:**

| Type | Description | Implementation Status |
|---|---|---|
| `webhook` | HTTP request to external URL | ✅ Implemented |
| `knowledge_base` | Vector DB query for RAG | 🔧 Mock (TODO: Pinecone/Qdrant) |
| `transfer` | Transfer call to number/agent | 🔧 Mock (TODO: Twilio transfer) |
| `crm` | CRM contact lookup | 🔧 Mock (TODO: HubSpot/Salesforce) |

**Webhook execution:** Sends HTTP request with `AbortController` timeout, returns `{ statusCode, data }`.

### MemoryManager (`orchestration/memory-manager.ts`)

Manages short-term and long-term memory for context-aware conversations.

**Memory types:**
- `none` — No memory
- `session` — Full transcript + extracted entities (session lifetime)
- `persistent` — Cross-call memory via vector DB (TODO: RAG)

**Entity extraction** (regex-based, production would use NLP/LLM):
- Caller name (e.g., "My name is John")
- Email addresses
- Phone numbers

---

## 9. Streaming Pipeline

The streaming pipeline processes the full audio chain in real-time:

```
Telephony Audio In → STT → LLM → TTS → Audio Out
```

### PipelineController (`streaming/pipeline-controller.ts`)

Orchestrates the full pipeline by wiring STT, LLM, TTS, and CallEngine together.

**Internal wiring:**
1. **STT result** → `CallEngine.onTranscriptReceived()`
2. **CallEngine** emits `processWithLLM` → `LLMModule.generateStream()`
3. **LLM tokens** → `CallEngine.onLLMToken()` + `TTSModule.feedToken()`
4. **TTS audio chunks** → emitted as `audioOutput`
5. **TTS complete** → `CallEngine.onTTSComplete()`
6. **Interrupt** → `TTSModule.stop()`

**Latency tracking:** Every step is timed and stored (max 100 recent metrics).

### STTModule (`streaming/stt-module.ts`)

Speech-to-Text via Deepgram WebSocket streaming.

**Deepgram configuration:**
| Parameter | Value | Purpose |
|---|---|---|
| `encoding` | `mulaw` | Telephony audio format |
| `sample_rate` | `8000` | Telephony sample rate |
| `model` | `nova-2` (configurable) | STT model |
| `interim_results` | `true` | Stream partial transcripts |
| `utterance_end_ms` | `1000` | Silence detection |
| `vad_events` | `true` | Voice activity detection |
| `smart_format` | `true` | Auto-punctuation |

**Events emitted:** `result` (transcript text, isFinal, confidence), `speechStarted`, `utteranceEnd`, `connected`, `disconnected`

### LLMModule (`streaming/llm-module.ts`)

Streaming LLM completions via OpenAI.

**Default config:** GPT-4o, temperature 0.7, max 1000 tokens.

**Message construction:**
1. System prompt
2. Memory context (if available)
3. Last 20 conversation messages
4. Current user text

**Events emitted:** `complete` (full response, latency, estimated token counts)

### TTSModule (`streaming/tts-module.ts`)

Text-to-Speech with sentence-boundary buffering for natural speech rhythm.

**Key optimization:** Buffers text tokens until a sentence boundary (`.`, `!`, `?` followed by space) is detected, then synthesizes just that sentence. This allows the first sentence to start playing while the LLM is still generating the rest of the response.

**OpenAI TTS pipeline:**
1. POST to `/v1/audio/speech` (model: `tts-1`, format: `pcm`)
2. Receives 24kHz 16-bit PCM audio
3. Resamples to 8kHz using WaveFile library
4. Encodes to µ-law (mulaw) for telephony
5. Chunks into 160-byte packets (20ms at 8kHz)
6. Streams chunks with 20ms spacing

**Interrupt support:** `stop()` immediately clears the buffer and halts streaming.

---

## 10. WebSocket Protocols

### Twilio Media Stream (`/v1/media-stream/:sessionId`)

**Protocol:** Twilio Media Streams JSON protocol

**Inbound messages from Twilio:**
```json
{ "event": "connected", "protocol": "Call" }
{ "event": "start", "start": { "streamSid": "..." } }
{ "event": "media", "media": { "payload": "<base64 audio>" } }
{ "event": "stop" }
```

**Outbound messages to Twilio:**
```json
{
  "event": "media",
  "streamSid": "...",
  "media": { "payload": "<base64 mulaw audio>" }
}
```

### Browser Web Call (`/v1/web-call/:agentId`)

**Protocol:** Binary WebSocket (raw audio frames)

- **Inbound:** Browser sends raw audio buffers
- **Outbound:** Server sends raw audio buffers
- **Query param:** `apiKey` for authentication

### Dashboard WebSocket (`/v1/ws/dashboard`)

**Protocol:** JSON messages for real-time dashboard updates

**Inbound (on connect):**
```json
{
  "type": "init",
  "data": {
    "activeCalls": 5,
    "sessions": [
      { "sessionId": "...", "agentId": "...", "state": "speaking", "startedAt": "..." }
    ]
  }
}
```

**Periodic updates (every 5 seconds):**
```json
{ "type": "update", "data": { "activeCalls": 5, "timestamp": "..." } }
```

### Test Call (`/v1/test-call/:agentId`)

Ultra-low-latency browser-based test call with optimized pipeline.

**Protocol flow:**
```
Browser                           Server
  │                                  │
  ├──{ type: "start" }──────────────►│  Connect to Deepgram STT
  │                                  │
  │◄──{ type: "stt_ready" }─────────┤  STT connected
  │                                  │
  ├──[binary audio]──────────────────►│  Stream to Deepgram
  │                                  │
  │◄──{ type: "user_speaking" }──────┤  Speech detected
  │◄──{ type: "status", "thinking" }─┤  Processing with LLM
  │◄──{ type: "status", "speaking" }─┤  Generating response
  │◄──{ type: "latency", ms: 380 }──┤  First-byte latency
  │◄──{ type: "audio", base64, mp3 }┤  TTS audio chunk
  │                                  │
  ├──{ type: "interrupt" }───────────►│  User barge-in
  ├──{ type: "end" }─────────────────►│  End call
```

**Latency optimizations:**
- Deepgram `utterance_end_ms: 1000` and `endpointing: 300ms`
- LLM streaming with `max_tokens: 150` for short responses
- Sentence-level TTS — synthesizes first sentence before LLM finishes
- Direct binary audio streaming (no intermediate JSON wrapping)

---

## 11. Authentication & Security

### Dual Authentication

VoiceX supports two authentication methods, both sent via the `Authorization: Bearer <token>` header:

#### 1. JWT Tokens (Dashboard Users)

- Generated on login/register
- Contains: `userId`, `orgId`, `role`
- Default expiration: 7 days
- Signed with `JWT_SECRET`

#### 2. API Keys (Programmatic Access)

- Prefixed with `vx_live_` or `vx_test_`
- Stored as bcrypt hash in database
- Support permissions: `all`, `read`, `write`
- Have optional expiration dates
- Can be revoked

**Auto-detection:** The middleware checks if the token starts with `vx_` to route to API key authentication; otherwise, it's treated as a JWT.

### Security Features

| Feature | Implementation |
|---|---|
| **Password hashing** | bcrypt with salt rounds = 12 |
| **Rate limiting** | 100 requests/minute per client (keyed by API key, JWT prefix, or IP) |
| **CORS** | Restricted to `PLATFORM_URL` in production; open in development |
| **Input validation** | Zod schemas on all endpoints |
| **Multi-tenant isolation** | All queries scoped to `orgId` |
| **API key rotation** | Keys can be revoked without disabling the account |
| **Webhook signing** | HMAC secret per webhook for payload verification |
| **Graceful shutdown** | SIGTERM/SIGINT handlers for clean connection teardown |

---

## 12. Shared Types

The `@voicex/shared` package provides TypeScript types and constants used across the API and web frontend.

### Key Type Definitions

```typescript
// Call lifecycle
type CallState = 'initializing' | 'greeting' | 'listening' | 'processing'
               | 'speaking' | 'transferring' | 'ending' | 'ended';

type CallStatus = 'initiated' | 'ringing' | 'in-progress' | 'completed' | 'failed';
type CallDirection = 'inbound' | 'outbound' | 'web';
type EndReason = 'completed' | 'caller-hangup' | 'agent-hangup' | 'error' | 'timeout' | 'transferred';

// Provider options
type LLMProvider = 'openai' | 'groq' | 'anthropic' | 'together';
type STTProvider = 'deepgram' | 'assemblyai' | 'whisper';
type TTSProvider = 'elevenlabs' | 'openai' | 'cartesia';
type ToolType = 'webhook' | 'knowledge_base' | 'crm' | 'transfer' | 'database';

// Webhook events
type WebhookEventType = 'call.started' | 'call.ended' | 'call.transferred'
                      | 'tool.called' | 'transcript.updated' | 'agent.updated';
```

### Constants

```typescript
const API_VERSION = 'v1';
const API_KEY_PREFIX_LIVE = 'vx_live_';
const API_KEY_PREFIX_TEST = 'vx_test_';
```

---

## 13. Web Dashboard

The web frontend is a **Next.js 14** application with the App Router and TailwindCSS.

### Pages

| Route | Description |
|---|---|
| `/` | Login / Register page |
| `/dashboard` | Overview with stats cards & charts |
| `/dashboard/agents` | Create & manage AI voice agents |
| `/dashboard/calls` | Call history and logs |
| `/dashboard/analytics` | Performance charts and metrics |
| `/dashboard/phone-numbers` | Phone number provisioning |
| `/dashboard/api-keys` | API key management |
| `/dashboard/webhooks` | Webhook configuration |
| `/dashboard/test-call` | Browser-based voice test call |
| `/dashboard/billing` | Usage & cost tracking |
| `/dashboard/settings` | Organization settings |

### Key Dependencies

| Package | Purpose |
|---|---|
| `next` 14 | React framework with App Router |
| `react` 18 | UI library |
| `recharts` | Chart components for analytics |
| `lucide-react` | Icon library |
| `zustand` | Lightweight state management |
| `tailwindcss` 3 | Utility-first CSS |

### Design System

The dashboard uses a dark theme with glass-morphism effects:
- **Colors:** Custom brand palette with gradient accents
- **Components:** Glass cards (`glass-card`), custom input fields (`input-field`), gradient buttons (`btn-primary`)
- **Animations:** `animate-fade-in`, `animate-slide-up` for smooth transitions
- **Demo credentials:** `demo@voicex.io` / `demo1234`

---

## 14. Pricing Tiers & Limits

| Feature | Free | Starter | Pro | Business | Enterprise |
|---|---|---|---|---|---|
| Concurrent Calls | 10 | 20 | 50 | 200 | Unlimited |
| API Requests/min | 100 | 500 | 1,000 | 5,000 | Unlimited |
| Call Minutes/month | 100 | 1,000 | 5,000 | 20,000 | Unlimited |
| Phone Numbers | 0 | 1 | 5 | 20 | Unlimited |

---

## Quick Reference

### NPM Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start API + Web concurrently |
| `npm run dev:api` | Start API server only |
| `npm run dev:web` | Start web dashboard only |
| `npm run build:api` | Build API for production |
| `npm run build:web` | Build web for production |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push schema to database |
| `npm run db:seed` | Seed demo data |

### Default Ports

| Service | Port |
|---|---|
| API Server | `3001` |
| Web Dashboard | `3000` |
| Redis (optional) | `6379` |
]]>
