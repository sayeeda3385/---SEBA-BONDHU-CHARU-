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
    if (!Array.isArray(cachedState.systemConfig.aiTrainingEntries)) {
      const trainedAt = new Date().toISOString();
      const starterKnowledge = [
        { id:'ait-starter-account', topic:'গ্রাহক অ্যাকাউন্ট ও প্রোফাইল', question:'অ্যাকাউন্ট খুলব বা প্রোফাইলের তথ্য কীভাবে পরিবর্তন করব?', answer:'মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলুন বা লগইন করুন। এই সফটওয়্যারে OTP ব্যবহার করা হয় না এবং ফোন নম্বর যাচাই না হওয়া পর্যন্ত সেটি Unverified দেখাতে পারে। প্রোফাইল থেকে নিজের নাম, যোগাযোগের তথ্য ও ঠিকানা সঠিক রাখুন। কখনো পাসওয়ার্ড কাউকে দেবেন না।', keywords:['অ্যাকাউন্ট','লগইন','নিবন্ধন','প্রোফাইল','পাসওয়ার্ড','OTP'] },
        { id:'ait-starter-provider', topic:'কর্মী ও প্রতিষ্ঠান নিবন্ধন', question:'কর্মী বা দোকান/প্রতিষ্ঠান কীভাবে নিবন্ধন করব?', answer:'নিবন্ধনের সময় ব্যক্তি কর্মী অথবা দোকান/প্রতিষ্ঠান নির্বাচন করুন। নাম, মোবাইল, সেবার ক্যাটাগরি, দক্ষতা, ছবি এবং বিভাগ থেকে বিস্তারিত ঠিকানা দিন। জমা দেওয়ার পর প্রোফাইল যাচাইয়ের অপেক্ষায় থাকবে। অনুমোদন হলে সেটি অনুসন্ধানে দেখা যাবে।', keywords:['কর্মী','প্রতিষ্ঠান','দোকান','প্রোভাইডার','যাচাই','অনুমোদন'] },
        { id:'ait-starter-search', topic:'ক্যাটাগরি ও সেবা অনুসন্ধান', question:'কীভাবে প্রয়োজনীয় সেবাদাতা খুঁজব?', answer:'ক্যাটাগরি থেকে প্রয়োজনীয় সেবা নির্বাচন করুন—যেমন AC ও Refrigeration, ইলেকট্রিক্যাল বা প্লাম্বিং। এরপর এলাকা এবং বাসায় নাকি দোকানে সেবা প্রয়োজন তা নির্বাচন করুন। প্রোফাইলে প্রকাশিত দক্ষতা, ঠিকানা, মূল্য ও যোগাযোগের তথ্য দেখে সিদ্ধান্ত নিন।', keywords:['সেবা খোঁজা','সার্চ','ক্যাটাগরি','এসি','রেফ্রিজারেশন','ইলেকট্রিক','প্লাম্বিং'] },
        { id:'ait-starter-location', topic:'এলাকা ও ঠিকানা নির্বাচন', question:'ঠিকানা কীভাবে নির্বাচন করতে হয়?', answer:'ঠিকানা ধাপে ধাপে নির্বাচন করুন: বিভাগ → জেলা → উপজেলা/থানা/সিটি কর্পোরেশন → ইউনিয়ন/পৌরসভা/ওয়ার্ড → গ্রাম → বিস্তারিত ঠিকানা। প্রতিটি পরের তালিকা আগের ধাপ নির্বাচনের পর সক্রিয় হয়। সঠিক এলাকা নির্বাচন করলে কাছাকাছি সেবা খুঁজতে সুবিধা হয়।', keywords:['ঠিকানা','লোকেশন','বিভাগ','জেলা','উপজেলা','থানা','ইউনিয়ন','গ্রাম'] },
        { id:'ait-starter-map', topic:'ম্যাপ ও নিকটবর্তী সেবাদাতা', question:'ম্যাপে কাছাকাছি কর্মী বা দোকান কীভাবে দেখব?', answer:'ম্যাপ বা নিকটবর্তী সেবা অংশ খুলে প্রয়োজনীয় ক্যাটাগরি ও এলাকা নির্বাচন করুন। নিজের বর্তমান অবস্থান শেয়ার করতে ডিভাইসের Location permission দিন। কোনো সেবাদাতার GPS বন্ধ থাকলেও তার সংরক্ষিত ঠিকানা থেকে অবস্থান দেখানো যেতে পারে; ম্যাপের পিনকে আনুমানিক মনে হলে প্রোফাইলের ঠিকানা যাচাই করুন।', keywords:['ম্যাপ','GPS','নিকটবর্তী','লোকেশন পারমিশন','অবস্থান'] },
        { id:'ait-starter-booking', topic:'বুকিং, কোটেশন ও কাজের অগ্রগতি', question:'বুকিং ও কোটেশন কীভাবে করব?', answer:'পছন্দের সেবাদাতার প্রোফাইল দেখে বুকিং অনুরোধ পাঠান এবং কাজের বিবরণ, সময় ও ঠিকানা দিন। সেবাদাতা আইটেম, পরিমাণ ও মূল্যসহ কোটেশন পাঠাতে পারেন। কোটেশন যাচাই করে অ্যাপের নির্দেশনা অনুযায়ী গ্রহণ বা প্রত্যাখ্যান করুন। বুকিংয়ের অবস্থা গ্রহণ, নিশ্চিত, কাজ শুরু, চলমান ও সম্পন্ন—এভাবে আপডেট হতে পারে। কাজ সম্পন্ন হলে উভয় পক্ষ রিভিউ দিতে পারেন।', keywords:['বুকিং','কোটেশন','quote','quotation','কাজের অগ্রগতি','স্ট্যাটাস'] },
        { id:'ait-starter-notifications', topic:'বার্তা ও নোটিফিকেশন', question:'নতুন বুকিং বা বার্তার নোটিফিকেশন কোথায় পাব?', answer:'অ্যাপের নোটিফিকেশন সেন্টার ও সংশ্লিষ্ট বুকিংয়ের বার্তা অংশ দেখুন। নতুন বুকিং, বার্তা, অভিযোগ, রিভিউ এবং সফটওয়্যার নোটিশের আপডেট সেখানে পাওয়া যেতে পারে। নোটিফিকেশন না এলে অ্যাপের ভেতরের তালিকা রিফ্রেশ করে দেখুন।', keywords:['নোটিফিকেশন','বার্তা','মেসেজ','আপডেট','নোটিশ'] },
        { id:'ait-starter-complaints', topic:'রিভিউ, অভিযোগ ও বিরোধ', question:'অভিযোগ বা বিরোধ কীভাবে জানাব?', answer:'Customer Care বা অভিযোগ অংশ থেকে সমস্যার বিবরণ দিয়ে টিকিট খুলুন। টিকিট নম্বর সংরক্ষণ করুন; মোবাইল নম্বর ও টিকিট নম্বর দিয়ে অগ্রগতি অনুসরণ করতে পারবেন। বুকিং ও যোগাযোগের প্রমাণ থাকলে তা দিন। প্রশাসক বিষয়টি পর্যালোচনা করে উত্তর দেবেন।', keywords:['অভিযোগ','বিরোধ','রিভিউ','Customer Care','টিকিট','সমস্যা'] },
        { id:'ait-starter-charu', topic:'চারু AI সহকারী', question:'চারু AI সহকারীকে কীভাবে প্রশ্ন করব?', answer:'বাংলা, ইংরেজি বা প্রচলিত Banglish-এ প্রশ্ন লিখুন। সেবা ও এলাকার নাম বললে উপযুক্ত ক্যাটাগরি ও যাচাইকৃত সেবাদাতা খুঁজতে সাহায্য করতে পারি। সফটওয়্যার ব্যবহারবিধি, বুকিং ও কোটেশন সম্পর্কেও প্রশ্ন করতে পারেন। বর্তমান ডেটাবেসে তথ্য না থাকলে আমি তা নিশ্চিত নয় বলে জানাব; বানানো তথ্য দেব না।', keywords:['চারু','AI','সহকারী','কীভাবে প্রশ্ন','Banglish'] },
        { id:'ait-starter-safety', topic:'নিরাপত্তা, ব্যাকআপ ও সহায়তা', question:'আমার তথ্য ও অ্যাকাউন্ট কীভাবে নিরাপদ রাখব?', answer:'শক্তিশালী পাসওয়ার্ড ব্যবহার করুন এবং কাউকে পাসওয়ার্ড বা OTP দেবেন না। প্রয়োজন ছাড়া ব্যক্তিগত তথ্য প্রকাশ করবেন না এবং সঠিক তথ্য দিন। ডেটাবেস ব্যাকআপ ও পুনরুদ্ধার কেবল অনুমোদিত প্রশাসক করতে পারবেন। কারিগরি সমস্যায় যোগাযোগ ও সহায়তা পেজ, কল, WhatsApp বা Customer Care টিকিট ব্যবহার করুন।', keywords:['নিরাপত্তা','ব্যাকআপ','পাসওয়ার্ড','গোপনীয়তা','সহায়তা','WhatsApp'] },
      ].map((entry) => ({ ...entry, status:'published' as const, createdAt:trainedAt, updatedAt:trainedAt, createdByUserId:'system', createdByName:'SEBA BONDHU CHARU Knowledge Base' }));
      cachedState.systemConfig.aiTrainingEntries = starterKnowledge;
      persistDb();
      await flushPersistentStore();
      console.log('Initialized 10 editable starter knowledge entries for Charu AI.');
    }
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
