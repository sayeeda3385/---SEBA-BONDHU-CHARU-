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
  ProviderCandidate,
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
  providerCandidates?: ProviderCandidate[];
  bookings: Booking[];
  reviews: Review[];
  messages: ConversationMessage[];
  complaints: ComplaintTicket[];
  auditLogs: AuditLogEntry[];
  notices: NoticeItem[];
  passwordResetRequests: PasswordResetRequest[];
  recoveryCodes?: Array<{ id: string; userId: string; salt: string; codeHash: string; createdAt: string; usedAt?: string; revokedAt?: string }>;
  systemConfig: SystemConfig;
  creatorSetupClaimed?: boolean;
  privateNotes?: Array<{ id: string; ownerUserId: string; iv: string; tag: string; ciphertext: string; createdAt: string; updatedAt: string }>;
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
      providerCandidates: [],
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
    providerCandidates: structuredClone(UTTARA_PROVIDER_CANDIDATES),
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

const UTTARA_PROVIDER_CANDIDATES: ProviderCandidate[] = [
  { id: 'cand-uttara-future-net', displayName: 'Future Net Solution', entityKind: 'shop', phone: '09658005000', categoryLabel: 'ইন্টারনেট ও ব্রডব্যান্ড সেবা', address: 'A1 (Lift-3), Plot-31, Garib-E-Newaz Avenue, Sector-11, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Official business website', sourceUrl: 'https://www.futurenet-bd.com/', status: 'pending_review', notes: 'Uttara sectors 1–18, Diabari, Abdullahpur, Uttarkhan, Dakshinkhan ও Turag-এ সেবা দেওয়ার কথা উল্লেখ আছে। মালিকানা/তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttara-max-enterprise', displayName: 'Max Enterprise Uttara', entityKind: 'shop', phone: '01735217167', categoryLabel: 'ক্লিনিং, পেস্ট কন্ট্রোল ও ম্যানপাওয়ার', address: 'House-26, Road-16, Sector-14, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Public business directory', sourceUrl: 'https://bdtalika.com/details/cleaning-services-company-in-bangladesh', status: 'pending_review', notes: 'Deep cleaning, sofa/carpet cleaning, termite control ও manpower service তালিকাভুক্ত। মালিকানা/তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-dakshinkhan-rainbow-events', displayName: 'Rainbow Events BD', entityKind: 'shop', phone: '01674444359', categoryLabel: 'ইভেন্ট ও অনুষ্ঠান ব্যবস্থাপনা', address: 'Ashkona Bazar, Dakshinkhan, Dhaka, Bangladesh', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Public business directory', sourceUrl: 'https://findinbd.com/dhaka/dakshinkhan', status: 'pending_review', notes: '২০১৩ সাল থেকে ইভেন্ট আয়োজনের তথ্য তালিকাভুক্ত। সুনির্দিষ্ট দোকান GPS পাওয়া যায়নি; মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttara-ac-fridge-azampur', displayName: 'Uttara AC/Fridge Service Center', entityKind: 'shop', categoryLabel: 'এসি ও ফ্রিজ মেরামত', address: '218, Moddho Azampur, Dakshinkhan, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Public business listing', sourceUrl: 'https://www.bizlaza.com/BD/Dhaka/16327-48/genre/187133811318958/Business%2BServices/130', status: 'pending_review', notes: 'প্রকাশ্য তালিকায় সেবা ও ঠিকানা পাওয়া গেছে; ফোন ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttarkhan-seba-enterprise', displayName: 'Seba Enterprise', entityKind: 'shop', phone: '01621307302', categoryLabel: 'কম্পিউটার ও মোবাইল মেরামত', address: 'Balurmath, Uttarkhan, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Local business listing', status: 'pending_review', notes: 'কম্পিউটার ও মোবাইল ফোন মেরামতের দোকান; প্রকাশ্য তালিকায় ৫.০ রেটিং ও ১১৫টি রিভিউ উল্লেখ আছে। মালিকানা ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-dakshinkhan-nishat-electric', displayName: 'Nishat Electric & Hardware', entityKind: 'shop', phone: '01712607566', categoryLabel: 'ইলেকট্রিক্যাল/হার্ডওয়্যার/প্লাম্বিং', address: '68 Dewanbari Road, Dewan Para More, Azampur, Dakshin Khan, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Local business listing', status: 'pending_review', notes: 'হার্ডওয়্যার, ইলেকট্রিক্যাল ও বাথরুম সাপ্লাই; ইলেকট্রিশিয়ান ও প্লাম্বার সেবাও তালিকাভুক্ত। মালিকানা ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-rs-electric', displayName: 'R.S. Electric', entityKind: 'shop', phone: '01912054947', categoryLabel: 'ইউপিএস ও ইলেকট্রিক মেরামত', address: 'Bonomala Road, Tongi-1710, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Local business listing', status: 'pending_review', notes: 'ইউপিএস মেরামত/সার্ভিসিংয়ের উল্লেখ আছে। প্লাস কোড লোকেশনকে এখানে GPS হিসেবে ব্যবহার করা হয়নি; মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttarkhan-al-amin-refrigeration', displayName: 'Al-Amin Refrigeration & Electric', entityKind: 'shop', phone: '01927812002', categoryLabel: 'ফ্রিজ/রেফ্রিজারেশন ও ইলেকট্রিক মেরামত', address: 'College Taltola, Mazar, Uttarkhan, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Local business listing', status: 'pending_review', notes: 'অ্যাপ্লায়েন্স রিপেয়ার সার্ভিস হিসেবে তালিকাভুক্ত; মালিকানা ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }
];

let cachedState: DatabaseState | null = null;
const databaseUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
let neonSql: ReturnType<typeof neon> | null = null;
let persistenceQueue: Promise<void> = Promise.resolve();
let persistenceFailure: unknown = null;
let persistenceRevision = 0;

function getNeonSql() {
  if (!databaseUrl) throw new Error('DATABASE_URL is required for persistent Preview storage.');
  if (!neonSql) neonSql = neon(databaseUrl);
  return neonSql;
}

export async function initializePersistentStore(): Promise<void> {
  const sql = getNeonSql();
  const rows = await sql`SELECT state, revision FROM public.app_state WHERE id = 1` as unknown as Array<Record<string, any>>;
  if (rows.length > 0) {
    cachedState = rows[0].state as DatabaseState;
    persistenceRevision = Number(rows[0].revision || 0);
    if (!cachedState || !Array.isArray(cachedState.users) || !Array.isArray(cachedState.locations)) throw new Error('Neon app_state contains invalid application state; refusing to start.');
    const existingCategoryIds = new Set(cachedState.categories.map((category) => category.id));
    const missingSeedCategories = SEED_CATEGORIES.filter((category) => !existingCategoryIds.has(category.id));
    if (missingSeedCategories.length > 0) {
      cachedState.categories.push(...structuredClone(missingSeedCategories));
      persistDb();
      await flushPersistentStore();
      console.log(`Added ${missingSeedCategories.length} new built-in service categories to PostgreSQL.`);
    }
    if (!isProductionCleanMode()) {
      // Additive candidate inbox migration: never modifies existing provider/category records.
      let candidateStateChanged = false;
      if (!Array.isArray(cachedState.providerCandidates)) {
        cachedState.providerCandidates = [];
        candidateStateChanged = true;
      }
      const knownCandidateIds = new Set(cachedState.providerCandidates.map((item) => item.id));
      for (const candidate of UTTARA_PROVIDER_CANDIDATES) {
        if (!knownCandidateIds.has(candidate.id)) {
          cachedState.providerCandidates.push(structuredClone(candidate));
          candidateStateChanged = true;
        }
      }
      if (candidateStateChanged) {
        persistDb();
        await flushPersistentStore();
        console.log('Added new local provider candidates to the admin review inbox.');
      }
  
    }
    console.log(`Neon PostgreSQL state loaded (revision ${persistenceRevision}).`);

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

export async function flushPersistentStore(): Promise<void> {
  await persistenceQueue;
  if (persistenceFailure) {
    const failure = persistenceFailure;
    persistenceFailure = null;
    throw failure;
  }
}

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
      // Recover the queue after a failed write so one transient DB error does not
      // permanently block every later save. The newest full-state snapshot heals
      // an earlier failed snapshot when its write succeeds.
      persistenceQueue = persistenceQueue
        .catch((error) => {
          persistenceFailure = error;
        })
        .then(async () => {
          const sql = getNeonSql();
          const nextRevision = persistenceRevision + 1;
          await sql`INSERT INTO public.app_state (id, state, revision, updated_at) VALUES (1, ${snapshot}::jsonb, ${nextRevision}, NOW()) ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, revision = EXCLUDED.revision, updated_at = NOW()`;
          persistenceRevision = nextRevision;
          persistenceFailure = null;
        })
        .catch((error) => {
          persistenceFailure = error;
          throw error;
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
  // Keep a substantially longer operational history; never silently truncate at 500.
  if (db.auditLogs.length > 10000) {
    db.auditLogs.length = 10000;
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
