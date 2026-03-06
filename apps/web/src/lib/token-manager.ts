// Token Manager — Client-side token-based access system
// Supports: Standard (1hr), Master (unlimited), Limited ($1 cap)

export type TokenType = 'standard' | 'master' | 'limited';
export type TokenStatus = 'unused' | 'active' | 'expired' | 'revoked' | 'exhausted';

export interface TokenRecord {
    key: string;
    type: TokenType;
    status: TokenStatus;
    createdAt: number;
    activatedAt?: number;
    expiresAt?: number;
    usageCount: number;
    costUsed: number;      // in dollars
    maxCost?: number;      // for limited keys
    ttlMs?: number;        // for standard keys
    lastUsedAt?: number;
    usageLog: { ts: number; action: string; cost: number }[];
}

interface RateLimitRecord {
    failedAttempts: number;
    lockedUntil: number;
}

// ─── Constants ───────────────────────────────────────────────────
const STORAGE_KEY = 'nf_tokens';
const RATE_LIMIT_KEY = 'nf_rate_limit';
const ACTIVE_TOKEN_KEY = 'nf_active_token';
const MASTER_KEY = 'NFAI-MASTER-9X7K2M4P';
const STANDARD_TTL = 60 * 60 * 1000; // 1 hour
const LIMITED_MAX_COST = 1.00; // $1
const COST_PER_ACTION = 0.02; // ~$0.02 per API call
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION = 30 * 1000; // 30 seconds
const STANDARD_KEY_COUNT = 100;

// ─── Generate Deterministic Standard Keys ────────────────────────
function generateStandardKeys(): TokenRecord[] {
    const keys: TokenRecord[] = [];
    for (let i = 0; i < STANDARD_KEY_COUNT; i++) {
        // Deterministic hex key from seed
        const seed = `nfai-std-${i.toString().padStart(3, '0')}`;
        let hash = 0;
        for (let j = 0; j < seed.length; j++) {
            hash = ((hash << 5) - hash) + seed.charCodeAt(j);
            hash |= 0;
        }
        const hex = Math.abs(hash).toString(16).padStart(8, '0');
        const key = `STD-${hex.slice(0, 4).toUpperCase()}-${hex.slice(4, 8).toUpperCase()}-${(i + 1).toString().padStart(3, '0')}`;
        keys.push({
            key,
            type: 'standard',
            status: 'unused',
            createdAt: Date.now(),
            usageCount: 0,
            costUsed: 0,
            ttlMs: STANDARD_TTL,
            usageLog: [],
        });
    }
    return keys;
}

// ─── Generate Limited Keys ───────────────────────────────────────
function generateLimitedKey(): TokenRecord {
    const id = Date.now().toString(36).toUpperCase();
    return {
        key: `LTD-${id.slice(0, 4)}-${id.slice(4, 8)}`,
        type: 'limited',
        status: 'unused',
        createdAt: Date.now(),
        usageCount: 0,
        costUsed: 0,
        maxCost: LIMITED_MAX_COST,
        usageLog: [],
    };
}

// ─── Storage Helpers ─────────────────────────────────────────────
function loadTokens(): TokenRecord[] {
    if (typeof window === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
        // Initialize with standard keys + 5 limited keys
        const initial = [...generateStandardKeys()];
        for (let i = 0; i < 5; i++) initial.push(generateLimitedKey());
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
    }
    return JSON.parse(raw);
}

function saveTokens(tokens: TokenRecord[]): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
}

function loadRateLimit(): RateLimitRecord {
    if (typeof window === 'undefined') return { failedAttempts: 0, lockedUntil: 0 };
    const raw = localStorage.getItem(RATE_LIMIT_KEY);
    return raw ? JSON.parse(raw) : { failedAttempts: 0, lockedUntil: 0 };
}

function saveRateLimit(rl: RateLimitRecord): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(RATE_LIMIT_KEY, JSON.stringify(rl));
}

// ─── Token Manager API ──────────────────────────────────────────
export const tokenManager = {
    /** Check if rate limited */
    isRateLimited(): { limited: boolean; remainingMs: number } {
        const rl = loadRateLimit();
        if (rl.lockedUntil > Date.now()) {
            return { limited: true, remainingMs: rl.lockedUntil - Date.now() };
        }
        return { limited: false, remainingMs: 0 };
    },

    /** Validate and activate a key */
    validateKey(inputKey: string): { valid: boolean; type: TokenType | null; error?: string } {
        // Rate limit check
        const { limited, remainingMs } = this.isRateLimited();
        if (limited) {
            return { valid: false, type: null, error: `Too many attempts. Try again in ${Math.ceil(remainingMs / 1000)}s` };
        }

        // Master key check
        if (inputKey === MASTER_KEY) {
            this.setActiveToken(inputKey, 'master');
            this.resetRateLimit();
            return { valid: true, type: 'master' };
        }

        // Legacy 15-digit key support
        if (inputKey === '483920174835261') {
            this.setActiveToken(inputKey, 'master');
            this.resetRateLimit();
            return { valid: true, type: 'master' };
        }

        // Standard / Limited key check
        const tokens = loadTokens();
        const token = tokens.find(t => t.key === inputKey);

        if (!token) {
            this.recordFailedAttempt();
            return { valid: false, type: null, error: 'Invalid access key' };
        }

        if (token.status === 'revoked') {
            this.recordFailedAttempt();
            return { valid: false, type: null, error: 'This key has been revoked' };
        }

        if (token.status === 'expired') {
            return { valid: false, type: null, error: 'This key has expired' };
        }

        if (token.status === 'exhausted') {
            return { valid: false, type: null, error: 'This key has reached its usage limit' };
        }

        // Activate if unused
        if (token.status === 'unused') {
            token.status = 'active';
            token.activatedAt = Date.now();
            if (token.type === 'standard' && token.ttlMs) {
                token.expiresAt = Date.now() + token.ttlMs;
            }
        }

        // Check expiry for standard keys
        if (token.type === 'standard' && token.expiresAt && Date.now() > token.expiresAt) {
            token.status = 'expired';
            saveTokens(tokens);
            return { valid: false, type: null, error: 'This key has expired (1-hour limit reached)' };
        }

        // Check cost limit for limited keys
        if (token.type === 'limited' && token.maxCost && token.costUsed >= token.maxCost) {
            token.status = 'exhausted';
            saveTokens(tokens);
            return { valid: false, type: null, error: 'This key has reached its $1 usage limit' };
        }

        saveTokens(tokens);
        this.setActiveToken(inputKey, token.type);
        this.resetRateLimit();
        return { valid: true, type: token.type };
    },

    /** Record usage for active token */
    recordUsage(action: string, cost: number = COST_PER_ACTION): void {
        const activeKey = this.getActiveTokenKey();
        if (!activeKey || activeKey === MASTER_KEY || activeKey === '483920174835261') return;

        const tokens = loadTokens();
        const token = tokens.find(t => t.key === activeKey);
        if (!token) return;

        token.usageCount++;
        token.costUsed += cost;
        token.lastUsedAt = Date.now();
        token.usageLog.push({ ts: Date.now(), action, cost });

        // Check limits
        if (token.type === 'standard' && token.expiresAt && Date.now() > token.expiresAt) {
            token.status = 'expired';
        }
        if (token.type === 'limited' && token.maxCost && token.costUsed >= token.maxCost) {
            token.status = 'exhausted';
        }

        saveTokens(tokens);
    },

    /** Check if current session is valid */
    isSessionValid(): boolean {
        const activeKey = this.getActiveTokenKey();
        if (!activeKey) return false;
        if (activeKey === MASTER_KEY || activeKey === '483920174835261') return true;

        const tokens = loadTokens();
        const token = tokens.find(t => t.key === activeKey);
        if (!token || token.status === 'revoked') return false;

        // Re-check expiry
        if (token.type === 'standard' && token.expiresAt && Date.now() > token.expiresAt) {
            token.status = 'expired';
            saveTokens(tokens);
            return false;
        }
        if (token.type === 'limited' && token.maxCost && token.costUsed >= token.maxCost) {
            token.status = 'exhausted';
            saveTokens(tokens);
            return false;
        }

        return token.status === 'active';
    },

    /** Get time remaining for active standard key */
    getTimeRemaining(): number | null {
        const activeKey = this.getActiveTokenKey();
        if (!activeKey || activeKey === MASTER_KEY || activeKey === '483920174835261') return null;
        const tokens = loadTokens();
        const token = tokens.find(t => t.key === activeKey);
        if (!token || !token.expiresAt) return null;
        return Math.max(0, token.expiresAt - Date.now());
    },

    /** Get active token info */
    getActiveTokenType(): TokenType | null {
        if (typeof window === 'undefined') return null;
        const raw = localStorage.getItem(ACTIVE_TOKEN_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed.type || null;
    },

    // ── Internal helpers ──
    setActiveToken(key: string, type: TokenType): void {
        localStorage.setItem(ACTIVE_TOKEN_KEY, JSON.stringify({ key, type }));
        localStorage.setItem('unlock_key', '483920174835261'); // backward compat
    },

    getActiveTokenKey(): string | null {
        if (typeof window === 'undefined') return null;
        const raw = localStorage.getItem(ACTIVE_TOKEN_KEY);
        if (!raw) return null;
        return JSON.parse(raw).key || null;
    },

    recordFailedAttempt(): void {
        const rl = loadRateLimit();
        rl.failedAttempts++;
        if (rl.failedAttempts >= MAX_FAILED_ATTEMPTS) {
            rl.lockedUntil = Date.now() + LOCKOUT_DURATION;
            rl.failedAttempts = 0;
        }
        saveRateLimit(rl);
    },

    resetRateLimit(): void {
        saveRateLimit({ failedAttempts: 0, lockedUntil: 0 });
    },

    logout(): void {
        localStorage.removeItem(ACTIVE_TOKEN_KEY);
        localStorage.removeItem('unlock_key');
        localStorage.removeItem('voicex_feature_lock');
    },

    // ── Admin API ──
    getAllTokens(): TokenRecord[] {
        return loadTokens();
    },

    isMasterKeyHolder(): boolean {
        const key = this.getActiveTokenKey();
        return key === MASTER_KEY || key === '483920174835261';
    },

    revokeToken(key: string): void {
        const tokens = loadTokens();
        const token = tokens.find(t => t.key === key);
        if (token) { token.status = 'revoked'; saveTokens(tokens); }
    },

    generateNewStandardKey(): string {
        const tokens = loadTokens();
        const id = Date.now().toString(36).toUpperCase();
        const newToken: TokenRecord = {
            key: `STD-${id.slice(0, 4)}-${id.slice(4, 8)}-NEW`,
            type: 'standard',
            status: 'unused',
            createdAt: Date.now(),
            usageCount: 0,
            costUsed: 0,
            ttlMs: STANDARD_TTL,
            usageLog: [],
        };
        tokens.push(newToken);
        saveTokens(tokens);
        return newToken.key;
    },

    generateNewLimitedKey(): string {
        const tokens = loadTokens();
        const newToken = generateLimitedKey();
        tokens.push(newToken);
        saveTokens(tokens);
        return newToken.key;
    },

    getStats(): { total: number; active: number; expired: number; revoked: number; exhausted: number; unused: number; totalCost: number; totalUsage: number } {
        const tokens = loadTokens();
        return {
            total: tokens.length,
            active: tokens.filter(t => t.status === 'active').length,
            expired: tokens.filter(t => t.status === 'expired').length,
            revoked: tokens.filter(t => t.status === 'revoked').length,
            exhausted: tokens.filter(t => t.status === 'exhausted').length,
            unused: tokens.filter(t => t.status === 'unused').length,
            totalCost: tokens.reduce((sum, t) => sum + t.costUsed, 0),
            totalUsage: tokens.reduce((sum, t) => sum + t.usageCount, 0),
        };
    },
};
