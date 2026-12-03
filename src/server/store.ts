import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';
import type {
  AuditLogEntry,
  BangladeshLocation,
  Booking,
  ComplaintTicket,
  ConversationMessage,
  NoticeItem,
  PasswordResetRequest,
  ProviderProfile,
  Review,
  ServiceCategory,
  ServiceItem,
  SystemConfig,
  UserAccount,
  UserRole,
} from '../lib/types';
import {
  createSeedUsers,
  DEFAULT_SYSTEM_CONFIG,
  SEED_AUDIT_LOGS,
  SEED_BOOKINGS,
  SEED_CATEGORIES,
  SEED_COMPLAINTS,
  SEED_LOCATIONS,
  SEED_MESSAGES,
  SEED_NOTICES,
  SEED_PROVIDERS,
  SEED_REVIEWS,
  SEED_SERVICES,
  type StoredUserRecord,
} from './seedData';

export interface DatabaseState {
  users: StoredUserRecord[];
  locations: BangladeshLocation[];
  categories: ServiceCategory[];
  services: ServiceItem[];
  providers: ProviderProfile[];
  bookings: Booking[];
  reviews: Review[];
  messages: ConversationMessage[];
  complaints: ComplaintTicket[];
  auditLogs: AuditLogEntry[];
  notices: NoticeItem[];
  passwordResetRequests: PasswordResetRequest[];
  systemConfig: SystemConfig;
  creatorSetupClaimed?: boolean;
  sessions: Record<
    string,
    {
      userId: string;
      role: UserRole;
      refreshTokenHash: string;
      expiresAt: number;
      revokedAt?: number;
    }
  >;
}

function resolveWritableDataDir(): string {
  const candidates = [
    process.env.DATA_DIR,
    path.resolve(process.cwd(), '.data'),
    path.join(os.tmpdir(), 'seba-bondhu-charu-data'),
  ].filter((p): p is string => Boolean(p));

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next candidate
    }
  }
  return os.tmpdir();
}

export function isProductionCleanMode(): boolean {
  return process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_DATA !== 'true';
}

const DATA_DIR = resolveWritableDataDir();
const DB_PATH = path.join(
  DATA_DIR,
  isProductionCleanMode() ? 'seba_bondhu_prod_db.json' : 'seba_bondhu_db.json'
);

const configuredSessionSecret = process.env.SESSION_SECRET?.trim();
if (process.env.NODE_ENV === 'production' && (!configuredSessionSecret || configuredSessionSecret.length < 32)) {
  throw new Error('SESSION_SECRET must be configured with at least 32 characters in production.');
}
const RUNTIME_SECRET = configuredSessionSecret || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function signAccessToken(payload: {
  sessionId: string;
  userId: string;
  role: UserRole;
  exp: number;
}): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAccessToken(token: string): {
  sessionId: string;
  userId: string;
  role: UserRole;
  exp: number;
} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', RUNTIME_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!data || typeof data.userId !== 'string' || typeof data.exp !== 'number') return null;
    if (Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function createInitialDbForEnv(productionClean = isProductionCleanMode()): DatabaseState {
  if (productionClean) {
    return {
      users: [],
      locations: structuredClone(SEED_LOCATIONS),
      categories: structuredClone(SEED_CATEGORIES),
      services: structuredClone(SEED_SERVICES),
      providers: [],
      bookings: [],
      reviews: [],
      messages: [],
      complaints: [],
      auditLogs: [],
      notices: [],
      passwordResetRequests: [],
      systemConfig: structuredClone(DEFAULT_SYSTEM_CONFIG),
      creatorSetupClaimed: false,
      sessions: {},
    };
  }

  return {
    users: createSeedUsers(hashPassword),
    locations: structuredClone(SEED_LOCATIONS),
    categories: structuredClone(SEED_CATEGORIES),
    services: structuredClone(SEED_SERVICES),
    providers: structuredClone(SEED_PROVIDERS),
    bookings: structuredClone(SEED_BOOKINGS),
    reviews: structuredClone(SEED_REVIEWS),
    messages: structuredClone(SEED_MESSAGES),
    complaints: structuredClone(SEED_COMPLAINTS),
    auditLogs: structuredClone(SEED_AUDIT_LOGS),
    notices: structuredClone(SEED_NOTICES),
    passwordResetRequests: [],
    systemConfig: structuredClone(DEFAULT_SYSTEM_CONFIG),
    creatorSetupClaimed: false,
    sessions: {},
  };
}

let cachedState: DatabaseState | null = null;
const databaseUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
let neonSql: ReturnType<typeof neon> | null = null;
let persistenceQueue: Promise<void> = Promise.resolve();
let persistenceRevision = 0;

function getNeonSql() {
  if (!databaseUrl) throw new Error('DATABASE_URL is required for persistent Preview storage.');
  if (!neonSql) neonSql = neon(databaseUrl);
  return neonSql;
}

export async function initializePersistentStore(): Promise<void> {
  const sql = getNeonSql();
  await sql`CREATE TABLE IF NOT EXISTS public.app_state_backups (id BIGSERIAL PRIMARY KEY, state JSONB NOT NULL, revision BIGINT NOT NULL DEFAULT 0, backup_reason TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`ALTER TABLE public.app_state_backups ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`;
  const rows = await sql`SELECT state, revision FROM public.app_state WHERE id = 1` as unknown as Array<Record<string, any>>;
  if (rows.length > 0) {
    cachedState = rows[0].state as DatabaseState;
    persistenceRevision = Number(rows[0].revision || 0);
    if (!cachedState || !Array.isArray(cachedState.users) || !Array.isArray(cachedState.locations)) throw new Error('Neon app_state contains invalid application state; refusing to start.');
    // Confirmed owner-name backfill for the existing Khwaja Garibia Electronics shop profile.
    const khwajaShop = cachedState.providers.find((provider) => provider.id === 'prv-54273470' && provider.entityKind === 'shop');
    if (khwajaShop && khwajaShop.ownerName !== 'পেয়ার মোহাম্মদ') {
      khwajaShop.ownerName = 'পেয়ার মোহাম্মদ';
      khwajaShop.updatedAt = new Date().toISOString();
      persistDb();
      await flushPersistentStore();
      console.log('Backfilled confirmed owner name for provider prv-54273470.');
    }
    console.log(`Neon PostgreSQL state loaded (revision ${persistenceRevision}).`);

    // Restore the known disputed booking ticket if it is missing from the canonical Preview state.
    // This startup migration is idempotent and preserves all existing booking/customer history.
    const disputedBooking = cachedState.bookings.find((booking) => booking.id === 'bk-7c90d7' && booking.status === 'disputed');
    const existingDisputeTicket = cachedState.complaints.find((ticket) => ticket.id === 'cmp-dispute-bk-7c90d7');
    if (disputedBooking && !existingDisputeTicket) {
      const customer = cachedState.users.find((user) => user.id === disputedBooking.customerId);
      const now = new Date().toISOString();
      cachedState.complaints.unshift({
        id: 'cmp-dispute-bk-7c90d7',
        ticketNo: 'SBC-2026-DISPUTE-7C90D7',
        customerName: customer?.fullName || 'গ্রাহক',
        phoneNormalized: customer?.phoneNormalized || '',
        bookingId: disputedBooking.id,
        subject: 'বুকিং বিরোধ নিষ্পত্তি — ইলেকট্রিক ওয়ারিং',
        message: 'বুকিংটি বিরোধপূর্ণ (disputed) অবস্থায় রয়েছে। গ্রাহকের অভিযোগ: ওয়ারিংয়ের লাইন ঠিক করতে হবে। বুকিংয়ের বর্তমান অবস্থা ও সংশ্লিষ্ট কোটেশন/কাজের ইতিহাস যাচাই করে প্রশাসনিক সিদ্ধান্ত দেওয়ার অনুরোধ করা হচ্ছে।',
        status: 'open',
        replies: [],
        createdAt: now,
        updatedAt: now,
      });
      persistDb();
      await flushPersistentStore();
      console.log('Restored missing dispute ticket SBC-2026-DISPUTE-7C90D7.');
    }

    // Add newly introduced built-in locations to an existing Preview database.
    // This is deliberately additive: existing/admin-managed locations are never overwritten or deleted.
    const existingLocationIds = new Set(cachedState.locations.map((location) => location.id));
    const missingSeedLocations = SEED_LOCATIONS.filter((location) => !existingLocationIds.has(location.id));
    if (missingSeedLocations.length > 0) {
      cachedState.locations.push(...structuredClone(missingSeedLocations));
      persistDb();
      await flushPersistentStore();
      console.log(`Added ${missingSeedLocations.length} new built-in locations to PostgreSQL.`);
    }
    return;
  }
  let initialState: DatabaseState;
  if (fs.existsSync(DB_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8')) as DatabaseState;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.locations)) throw new Error('Existing JSON database is invalid; refusing to import or replace it.');
    initialState = parsed;
    await sql`INSERT INTO public.app_state_backups (state, revision, backup_reason) VALUES (${JSON.stringify(parsed)}::jsonb, 0, 'pre-neon-json-import')`;
    console.log('Existing JSON database backed up in Neon before import.');
  } else initialState = createInitialDbForEnv();
  await sql`INSERT INTO public.app_state (id, state, revision, updated_at) VALUES (1, ${JSON.stringify(initialState)}::jsonb, 1, NOW()) ON CONFLICT (id) DO NOTHING`;
  const confirmed = await sql`SELECT state, revision FROM public.app_state WHERE id = 1` as unknown as Array<Record<string, any>>;
  if (!confirmed.length) throw new Error('Neon initial state write could not be verified.');
  cachedState = confirmed[0].state as DatabaseState;
  persistenceRevision = Number(confirmed[0].revision || 1);
  console.log(`Neon PostgreSQL initialized (revision ${persistenceRevision}).`);
}

export async function flushPersistentStore(): Promise<void> { await persistenceQueue; }

export function getDb(): DatabaseState {
  if (cachedState) return cachedState;
  if (databaseUrl) throw new Error('Persistent store has not been initialized; startup must await initializePersistentStore().');
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.locations)) {
        throw new Error('Database file has an invalid structure.');
      }
      if (!Array.isArray(parsed.notices)) {
        parsed.notices = isProductionCleanMode() ? [] : structuredClone(SEED_NOTICES);
      }
      cachedState = parsed;
      return cachedState;
    } catch (err) {
      console.error('Existing database could not be loaded. Refusing to replace it with an empty database.', err);
      throw new Error('Database load failed. Existing data was preserved; restore or repair the database file before restarting.');
    }
  }
  cachedState = createInitialDbForEnv();
  persistDb();
  return cachedState;
}

export async function backupCurrentDatabaseState(reason: string): Promise<{ revision: number; createdAt: string }> {
  const snapshot = getDb();
  const createdAt = new Date().toISOString();
  if (databaseUrl) {
    const sql = getNeonSql();
    await flushPersistentStore();
    const rows = await sql`SELECT revision FROM public.app_state WHERE id = 1` as unknown as Array<Record<string, any>>;
    const revision = Number(rows[0]?.revision || persistenceRevision || 0);
    await sql`INSERT INTO public.app_state_backups (state, revision, backup_reason, created_at) VALUES (${JSON.stringify(snapshot)}::jsonb, ${revision}, ${reason.slice(0,120)}, ${createdAt}::timestamptz)`;
    return { revision, createdAt };
  }
  const backupDir = path.join(DATA_DIR, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const safeName = `seba-preview-${createdAt.replace(/[:.]/g,'-')}.json`;
  const backupPath = path.join(backupDir, safeName);
  fs.writeFileSync(backupPath, JSON.stringify(snapshot), { encoding:'utf8', flag:'wx', mode:0o600 });
  return { revision: persistenceRevision, createdAt };
}

export function replaceDatabaseState(nextState: DatabaseState): void {
  if (!nextState || !Array.isArray(nextState.users) || !Array.isArray(nextState.locations) || !Array.isArray(nextState.providers) || !Array.isArray(nextState.bookings) || !Array.isArray(nextState.sessions)) throw new Error('Backup file has an invalid database structure.');
  cachedState = nextState;
  persistDb();
}

export function persistDb(): void {
  if (!cachedState) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(cachedState, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
    if (databaseUrl) {
      const snapshot = JSON.stringify(cachedState);
      persistenceQueue = persistenceQueue.then(async () => {
        const sql = getNeonSql();
        const nextRevision = persistenceRevision + 1;
        await sql`INSERT INTO public.app_state (id, state, revision, updated_at) VALUES (1, ${snapshot}::jsonb, ${nextRevision}, NOW()) ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, revision = EXCLUDED.revision, updated_at = NOW()`;
        persistenceRevision = nextRevision;
      });
    }
  } catch (err) {
    console.error('CRITICAL: Failed to persist DB file:', err);
    throw new Error('Database write failed. The operation was not safely persisted.');
  }
}

export function sanitizeUser(user: StoredUserRecord): UserAccount {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}

export function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const db = getDb();
  const fullEntry: AuditLogEntry = {
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(fullEntry);
  if (db.auditLogs.length > 500) {
    db.auditLogs.length = 500;
  }
  persistDb();
  return fullEntry;
}

// Login brute-force protection
const loginAttempts = new Map<string, { count: number; lockUntil: number }>();

export function checkLoginRateLimit(phoneKey: string): { allowed: boolean; retryAfterSec?: number } {
  const rec = loginAttempts.get(phoneKey);
  if (!rec) return { allowed: true };
  if (rec.lockUntil && Date.now() < rec.lockUntil) {
    return { allowed: false, retryAfterSec: Math.ceil((rec.lockUntil - Date.now()) / 1000) };
  }
  if (rec.lockUntil && Date.now() >= rec.lockUntil) {
    loginAttempts.delete(phoneKey);
  }
  return { allowed: true };
}

export function recordLoginFailure(phoneKey: string): void {
  const prev = loginAttempts.get(phoneKey) || { count: 0, lockUntil: 0 };
  const nextCount = prev.count + 1;
  const lockMs = nextCount >= 5 ? Math.min(300_000, 15_000 * Math.pow(2, nextCount - 5)) : 0;
  loginAttempts.set(phoneKey, {
    count: nextCount,
    lockUntil: lockMs > 0 ? Date.now() + lockMs : 0,
  });
}

export function clearLoginFailures(phoneKey: string): void {
  loginAttempts.delete(phoneKey);
}
