import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';
import { normalizeBangladeshLocationHierarchy, remapLegacyProviderCategoryIds } from '../lib/domain';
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
  systemConfig: SystemConfig;
  creatorSetupClaimed?: boolean;
  privateNotes?: Array<{ id: string; ownerUserId: string; iv: string; tag: string; ciphertext: string; seedKey?: string; createdAt: string; updatedAt: string }>;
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

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const original = Buffer.from(originalHex, 'hex');
  if (original.length !== 64) return false;
  // Use Node's async crypto thread-pool instead of blocking the Express event loop.
  return new Promise<boolean>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derived) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(derived.length === original.length && crypto.timingSafeEqual(derived, original));
    });
  });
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

const UTTARA_PROVIDER_CANDIDATES: ProviderCandidate[] = [
  { id: 'cand-uttara-future-net', displayName: 'Future Net Solution', entityKind: 'shop', phone: '09658005000', categoryLabel: 'ইন্টারনেট ও ব্রডব্যান্ড সেবা', address: 'A1 (Lift-3), Plot-31, Garib-E-Newaz Avenue, Sector-11, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Official business website', sourceUrl: 'https://www.futurenet-bd.com/', status: 'pending_review', notes: 'Uttara sectors 1–18, Diabari, Abdullahpur, Uttarkhan, Dakshinkhan ও Turag-এ সেবা দেওয়ার কথা উল্লেখ আছে। মালিকানা/তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttara-max-enterprise', displayName: 'Max Enterprise Uttara', entityKind: 'shop', phone: '01735217167', categoryLabel: 'ক্লিনিং, পেস্ট কন্ট্রোল ও ম্যানপাওয়ার', address: 'House-26, Road-16, Sector-14, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Public business directory', sourceUrl: 'https://bdtalika.com/details/cleaning-services-company-in-bangladesh', status: 'pending_review', notes: 'Deep cleaning, sofa/carpet cleaning, termite control ও manpower service তালিকাভুক্ত। মালিকানা/তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-dakshinkhan-rainbow-events', displayName: 'Rainbow Events BD', entityKind: 'shop', phone: '01674444359', categoryLabel: 'ইভেন্ট ও অনুষ্ঠান ব্যবস্থাপনা', address: 'Ashkona Bazar, Dakshinkhan, Dhaka, Bangladesh', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Public business directory', sourceUrl: 'https://findinbd.com/dhaka/dakshinkhan', status: 'pending_review', notes: '২০১৩ সাল থেকে ইভেন্ট আয়োজনের তথ্য তালিকাভুক্ত। সুনির্দিষ্ট দোকান GPS পাওয়া যায়নি; মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttara-ac-fridge-azampur', displayName: 'Uttara AC/Fridge Service Center', entityKind: 'shop', categoryLabel: 'এসি ও ফ্রিজ মেরামত', address: '218, Moddho Azampur, Dakshinkhan, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Public business listing', sourceUrl: 'https://www.bizlaza.com/BD/Dhaka/16327-48/genre/187133811318958/Business%2BServices/130', status: 'pending_review', notes: 'প্রকাশ্য তালিকায় সেবা ও ঠিকানা পাওয়া গেছে; ফোন ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttarkhan-seba-enterprise', displayName: 'Seba Enterprise', entityKind: 'shop', phone: '01621307302', categoryLabel: 'কম্পিউটার ও মোবাইল মেরামত', address: 'Balurmath, Uttarkhan, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Local business listing', status: 'pending_review', notes: 'কম্পিউটার ও মোবাইল ফোন মেরামতের দোকান; প্রকাশ্য তালিকায় ৫.০ রেটিং ও ১১৫টি রিভিউ উল্লেখ আছে। মালিকানা ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-dakshinkhan-nishat-electric', displayName: 'Nishat Electric & Hardware', entityKind: 'shop', phone: '01712607566', categoryLabel: 'ইলেকট্রিক্যাল/হার্ডওয়্যার/প্লাম্বিং', address: '68 Dewanbari Road, Dewan Para More, Azampur, Dakshin Khan, Dhaka-1230', lat: 23.8710121, lng: 90.4093812, coordinateAccuracy: 'gps', source: 'Local business listing with published coordinates', sourceUrl: 'https://bd.near-place.com/hardware_store-nearby-nishat-electric-hardware-dewan-bari-road-dewan-para-more-azampur-dakshin-khan-uttara-dhaka', status: 'pending_review', notes: 'হার্ডওয়্যার, ইলেকট্রিক্যাল ও বাথরুম সাপ্লাই; ইলেকট্রিশিয়ান ও প্লাম্বার সেবাও তালিকাভুক্ত। প্রকাশ্য তালিকায় Latitude 23.8710121, Longitude 90.4093812 দেওয়া আছে; মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-rs-electric', displayName: 'R.S. Electric', entityKind: 'shop', phone: '01912054947', categoryLabel: 'ইউপিএস ও ইলেকট্রিক মেরামত', address: 'Bonomala Road, Tongi-1710, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Local business listing', status: 'pending_review', notes: 'ইউপিএস মেরামত/সার্ভিসিংয়ের উল্লেখ আছে। প্লাস কোড লোকেশনকে এখানে GPS হিসেবে ব্যবহার করা হয়নি; মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttarkhan-al-amin-refrigeration', displayName: 'Al-Amin Refrigeration & Electric', entityKind: 'shop', phone: '01927812002', categoryLabel: 'ফ্রিজ/রেফ্রিজারেশন ও ইলেকট্রিক মেরামত', address: 'College Taltola, Mazar, Uttarkhan, Uttara, Dhaka-1230', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Local business listing', status: 'pending_review', notes: 'অ্যাপ্লায়েন্স রিপেয়ার সার্ভিস হিসেবে তালিকাভুক্ত; মালিকানা ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-uttarkhan-ma-electric-hardware', displayName: 'Ma Electric & Hardware', entityKind: 'shop', phone: '01960403814', categoryLabel: 'ইলেকট্রিক্যাল ও হার্ডওয়্যার', address: 'Shaho Super Market, Balur Math, Uttarkhan, Dhaka', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Moumachi local business listing', sourceUrl: 'https://www.moumachi.com.bd/biz/ma-electronics-hardware-uttar-khan-shah-super-market', status: 'pending_review', notes: 'ইলেকট্রিক্যাল টুলস ও ইলেকট্রনিক্স অ্যাক্সেসরিজ দোকান; GPS/মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-tanha-auto-electric', displayName: 'Tanha Auto Electric', entityKind: 'shop', phone: '01836313370', categoryLabel: 'গাড়ি ও অটো ইলেকট্রিক মেরামত', address: 'Ledu Mollah Road, Dattapara, Tongi, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Moumachi electrical service directory', sourceUrl: 'https://www.moumachi.com.bd/gazipur/tongi/dattapara/electrical-service', status: 'pending_review', notes: 'স্থানীয় অটো ইলেকট্রিক সার্ভিস তালিকায় পাওয়া গেছে; GPS/মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-khaja-telecom', displayName: 'Khaja Telecom', entityKind: 'shop', phone: '01822586999', categoryLabel: 'মোবাইল ও টেলিকম সেবা', address: 'Bonomala Road, Dattapara, Tongi, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Moumachi electrical service directory', sourceUrl: 'https://www.moumachi.com.bd/gazipur/tongi/dattapara/electrical-service', status: 'pending_review', notes: 'স্থানীয় ডিরেক্টরিতে টেলিকম দোকান হিসেবে পাওয়া গেছে; GPS/মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-mayer-dowa-refrigeration', displayName: 'Mayer Dowa Refrigeration', entityKind: 'shop', phone: '01608273293', categoryLabel: 'ফ্রিজ ও রেফ্রিজারেশন মেরামত', address: 'Alom Market, Shomaj Kallyan Road, Dattapara, Tongi, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Moumachi electrical service directory', sourceUrl: 'https://www.moumachi.com.bd/gazipur/tongi/dattapara/electrical-service', status: 'pending_review', notes: 'স্থানীয় তালিকায় রেফ্রিজারেশন সার্ভিস; GPS/মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-bokul-refrigeration', displayName: 'Bokul Refrigeration', entityKind: 'shop', phone: '01914209756', categoryLabel: 'ফ্রিজ ও রেফ্রিজারেশন মেরামত', address: 'Alom Market, Shomaj Kallyan Road, Dattapara, Tongi, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Moumachi electrical service directory', sourceUrl: 'https://www.moumachi.com.bd/gazipur/tongi/dattapara/electrical-service', status: 'pending_review', notes: 'স্থানীয় তালিকায় রেফ্রিজারেশন সার্ভিস; GPS/মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-adiba-electric', displayName: 'Adiba Electric', entityKind: 'shop', phone: '0190804531', categoryLabel: 'ইলেকট্রিক্যাল মেরামত', address: 'Cherag Ali, Shomaj Kallyan Road, Dattapara, Tongi, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Moumachi electrical service directory', sourceUrl: 'https://www.moumachi.com.bd/gazipur/tongi/dattapara/electrical-service', status: 'pending_review', notes: 'স্থানীয় ডিরেক্টরিতে ইলেকট্রিক সার্ভিস; ফোন/মালিকানা ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tongi-ma-babar-doa-enterprise', displayName: 'Ma-Babar Doa Enterprise', entityKind: 'shop', phone: '01744141424', categoryLabel: 'ইলেকট্রিক্যাল ও সাধারণ মেরামত', address: 'Bonomala Road, Dattapara, Tongi, Gazipur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Moumachi electrical service directory', sourceUrl: 'https://www.moumachi.com.bd/gazipur/tongi/dattapara/electrical-service', status: 'pending_review', notes: 'স্থানীয় সেবা তালিকায় পাওয়া গেছে; নির্দিষ্ট কাজ/মালিকানা/GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }
  ,
  { id: 'cand-mirpur-mobile-fix-center', displayName: 'Mobile Fix Center', entityKind: 'shop', phone: '01966966066', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: 'Shop 12, Parbata Tower, Mirpur 10 Roundabout, Dhaka-1216', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'মোবাইল ফোন মেরামত; প্রকাশ্য তালিকায় ৫.০ রেটিং ও ১৮৬টি রিভিউ। সুনির্দিষ্ট GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-mirpur-carlcare', displayName: 'Carlcare TECNO Infinix itel Phone Repair Service Mirpur', entityKind: 'shop', phone: '01997320000', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: 'Shop 904, 9th Floor, Shah Ali Plaza, Mirpur-10, Dhaka-1216', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'TECNO, Infinix ও itel ফোনের সার্ভিস সেন্টার; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-mirpur-techcare-world', displayName: 'TechCare World', entityKind: 'shop', phone: '01712964747', categoryLabel: 'কম্পিউটার, প্রিন্টার ও আইটি সাপোর্ট', address: '6th Floor, Shah Ali Plaza, Mirpur-10, Dhaka-1216', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার/প্রিন্টার মেরামত ও আইটি সাপোর্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-savar-innovative-computer', displayName: 'Innovative Computer & Technologies', entityKind: 'shop', phone: '01728645130', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: 'Shop 49, Ground Floor, Savar New Market, Savar, Dhaka-1340', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার, নেটওয়ার্কিং ও আইটি সাপোর্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-savar-fast-it-services', displayName: 'Fast IT Services', entityKind: 'shop', phone: '01814095540', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: 'Savar Bus Stand, Savar, Dhaka-1340', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-gazipur-carlcare', displayName: 'Carlcare TECNO Infinix itel Phone Repair Service Gazipur', entityKind: 'shop', phone: '01844921470', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: '5th Floor, Anupam Super Market, Chandona Chowrasta, Gazipur-1700', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'TECNO, Infinix ও itel ফোনের সার্ভিস সেন্টার; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-gazipur-a1-laptop-service', displayName: 'A1 Laptop Service Gazipur', entityKind: 'shop', phone: '01775151891', categoryLabel: 'কম্পিউটার ও ল্যাপটপ মেরামত', address: 'Joydebpur Road, Gazipur-1700', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ল্যাপটপ মেরামত ও ট্রাবলশুটিং; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rangpur-smartphone-service-center', displayName: 'Smartphone Service Center', entityKind: 'shop', phone: '01735104940', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: 'Shop Gha-312, 2nd Floor, Zilla Parishad Super Market, Rangpur-5400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'স্মার্টফোন মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rangpur-1000fix', displayName: '1000FiX Service Ltd. Rangpur', entityKind: 'shop', phone: '01755606316', categoryLabel: 'কম্পিউটার ও ইলেকট্রনিক্স মেরামত', address: '123 Shah Bhaban, 2nd Floor, Station Road, Rangpur-5400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার, প্রিন্টার ও অন্যান্য ইলেকট্রনিক্স সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-babu-computer', displayName: 'Babu Computer and CC Camera-Saidpur', entityKind: 'shop', phone: '01791852212', categoryLabel: 'কম্পিউটার, সিসিটিভি ও আইটি সেবা', address: 'Shop D14, Chowdhury Tower, Sher-e-Bangla Road, Saidpur-5310, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার মেরামত, কম্পিউটার বিক্রি ও CCTV; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-emran-computer', displayName: 'Emran Computer Sales and Service', entityKind: 'shop', phone: '01792973105', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: 'Saidpur Plaza, Saidpur-5310, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি ও সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-bogura-xiaomi-service', displayName: 'Xiaomi Authorized Service Center Bogura', entityKind: 'shop', phone: '01730399127', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: '2nd Floor, Al Amin Complex, Nawabbari Road, Bogura-5800', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'Xiaomi স্মার্টফোন ও AIoT ডিভাইস সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-bogura-1000fix', displayName: '1000FiX Service Center Bogura', entityKind: 'shop', phone: '01730354890', categoryLabel: 'কম্পিউটার ও ইলেকট্রনিক্স মেরামত', address: '2nd Floor, Millat House, Romena Afaz Road, Bogura-5800', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার/ইলেকট্রনিক্স কাস্টমার সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-jashore-jaan-computer', displayName: 'Jaan Computer ISP', entityKind: 'shop', phone: '01971321743', categoryLabel: 'ইন্টারনেট, কম্পিউটার ও CCTV', address: 'RN Road, Jashore-7400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ISP, কম্পিউটার সার্ভিস ও CCTV সিস্টেম; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-jashore-unix-network', displayName: 'Unix Network', entityKind: 'shop', phone: '01715143685', categoryLabel: 'কম্পিউটার, প্রিন্টার ও আইটি সেবা', address: '4th Floor, Jess Tower, 524 M K Road, Jashore-7400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার/প্রিন্টার মেরামত, নেটওয়ার্কিং ও IT সাপোর্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-chattogram-cell-care', displayName: 'Cell Care Mobile Repair', entityKind: 'shop', phone: '01919110276', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: 'Bahar Lane, Chattogram', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'মোবাইল ফোন মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-chattogram-rim-telecom', displayName: 'Rim Telecom', entityKind: 'shop', phone: '01777209052', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: '145 & 160, 3rd Floor, Shah Amanat City Corporation Super Market, Jubilee Road, Chattogram-4000', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'মোবাইল ফোন মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }

  ,
  { id: 'cand-rajshahi-sedan-technology', displayName: 'Sedan Technology', entityKind: 'shop', phone: '01677188808', categoryLabel: 'কম্পিউটার ও ল্যাপটপ মেরামত', address: 'Tikapara, Opposite of Gorosthan, Rajshahi-6100', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ল্যাপটপ, ডেস্কটপ ও MacBook মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rajshahi-1000fix', displayName: '1000FiX Service Center Rajshahi', entityKind: 'shop', phone: '01730701968', categoryLabel: 'কম্পিউটার ও ইলেকট্রনিক্স মেরামত', address: '2nd Floor, Mobarak Tower, Ranibazar Road, Rajshahi-6100', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার ও ইলেকট্রনিক্স মেরামত/আফটার-সেলস সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-natore-laptop-gallery', displayName: 'Laptop Gallery & IT Solution', entityKind: 'shop', phone: '01887305310', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: '2nd Floor, Central Masjid Market, Natore-6400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার এক্সেসরিজ ও ল্যাপটপ সার্ভিসিং; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-natore-carlcare', displayName: 'Carlcare Service Center Natore (Ashik Enterprise)', entityKind: 'shop', phone: '01730016015', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: '2nd Floor, Kashem Plaza, N Kanaikhali Road, Natore-6400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'TECNO, Infinix ও itel ডিভাইসের অনুমোদিত সার্ভিস পয়েন্ট হিসেবে তালিকাভুক্ত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-khulna-one-computer', displayName: 'One Computer – Laptop & Desktop Repair Service', entityKind: 'shop', phone: '01832371313', categoryLabel: 'কম্পিউটার ও ল্যাপটপ মেরামত', address: 'Shop 2/7, 1st Floor, Jalil Tower, Khulna-9100', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ল্যাপটপ, ডেস্কটপ, মনিটর, টিভি, UPS ও রাউটার মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-khulna-robins-it-care', displayName: 'ROBINS IT CARE', entityKind: 'shop', phone: '01730752475', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: '3rd Floor, 4 KDA Avenue, Khulna-9100', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার সার্ভিস/রিপেয়ার, প্রিন্টার ও আইটি সাপোর্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-sylhet-fast-fix-it', displayName: 'Fast Fix IT', entityKind: 'shop', phone: '01887343636', categoryLabel: 'কম্পিউটার ও প্রিন্টার মেরামত', address: 'Osman Trade Center, Jhornarphar, Kumarpara Road, Sylhet-3100', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ল্যাপটপ, ডেস্কটপ ও প্রিন্টার মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-sylhet-unique-computer', displayName: 'Unique Computer', entityKind: 'shop', phone: '01630332244', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: 'Shops 91-93, 4th Floor, Karimullah Market, Sylhet-3100', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি, সার্ভিসিং ও আপগ্রেড; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-mymensingh-ryans', displayName: 'Ryans Computers Mymensingh', entityKind: 'shop', phone: '01755513954', categoryLabel: 'কম্পিউটার, ক্যামেরা ও আইটি সেবা', address: '11 CK Ghosh Road, Mymensingh-2200', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার/ক্যামেরা বিক্রি, সার্ভিসিং ও CCTV/নেটওয়ার্ক সাপোর্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-mymensingh-desh-enterprise', displayName: 'Desh Enterprise BD', entityKind: 'shop', phone: '01795378045', categoryLabel: 'কম্পিউটার ও ইলেকট্রনিক্স', address: 'Shop 106-107, Aloka Nodi Bangla Complex, Ganginapar, Mymensingh-2200', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি ও ল্যাপটপ/ইলেকট্রনিক্স সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }

  ,
  { id: 'cand-coxs-bazar-computer-clinic', displayName: 'Computer Clinic', entityKind: 'shop', phone: '01712847384', categoryLabel: 'কম্পিউটার, প্রিন্টার ও আইটি মেরামত', address: 'Jhawtola Main Road, in front of Radiant Fish World, Coxs Bazar-4700', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি, সার্ভিসিং ও প্রিন্টার মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-coxs-bazar-creative-computer', displayName: 'Creative Computer', entityKind: 'shop', phone: '01715065065', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: 'H.No 5-6, Asad Shopping Complex, Main Road, Coxs Bazar-4700', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি ও মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-coxs-bazar-xiaomi-service', displayName: 'Xiaomi Authorized Service Center Coxs Bazar', entityKind: 'shop', phone: '01313010217', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: 'Shop 303, 3rd Floor, Asad Complex, 425 Lal Dighir Par, Main Road, Coxs Bazar-4700', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'Xiaomi/Redmi/POCO ডিভাইসের সার্ভিস পয়েন্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-bandarban-bonatuli-printing', displayName: 'Bonatuli Printing Press', entityKind: 'shop', phone: '01558603066', categoryLabel: 'ডিজিটাল প্রিন্টিং ও প্রেস', address: 'Bandarban Town, Bandarban-4600', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ডিজিটাল প্রিন্টিং সেবা; নির্দিষ্ট রাস্তা/দোকান নম্বর, GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-bandarban-saikat-computer-printers', displayName: 'Saikat Computer & Printers', entityKind: 'shop', phone: '01840722912', categoryLabel: 'কম্পিউটার, গ্রাফিক ডিজাইন ও প্রিন্টিং', address: '56X9+HHV, Bandarban Town, Bandarban', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'গ্রাফিক ডিজাইন ও ডিজিটাল প্রিন্টিং; প্লাস কোডকে যাচাই করা GPS হিসেবে সেট করা হয়নি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-khagrachhari-mr-telecom', displayName: 'M R Telecom', entityKind: 'shop', phone: '01521488772', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: 'Municipal Eidgah Market, Shapla Chattar, Khagrachhari Bazar, Khagrachhari-4400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'মোবাইল ফোন মেরামত; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-khagrachhari-big-boss-mobile-surgery', displayName: 'Big Boss Mobile Surgery', entityKind: 'shop', phone: '01861186961', categoryLabel: 'মোবাইল মেরামত ও এক্সেসরিজ', address: 'Khagrachhari Town, Khagrachhari-4400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'মোবাইল ফোন মেরামত ও এক্সেসরিজ; নির্দিষ্ট ঠিকানা, GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rangamati-ikram-hossen-emon', displayName: 'Ikram Hossen Emon', entityKind: 'worker', phone: '01611748023', categoryLabel: 'মোবাইল ফোন মেরামতকারী', address: 'Banarupa Bazar, Rangamati-4500', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Public business profile', status: 'pending_review', notes: 'ব্যক্তিগত মোবাইল মেরামত সেবাদাতা হিসেবে প্রকাশ্য প্রোফাইলে তালিকাভুক্ত; পরিচয়/মালিকানা ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rangamati-pc-point', displayName: 'PC Point, The Computer Shop', entityKind: 'shop', phone: '01820704906', categoryLabel: 'কম্পিউটার ও এক্সেসরিজ', address: 'M53H+8H8, Banarupa Road, Rangamati-4500', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার এক্সেসরিজ ও প্রাথমিক সার্ভিসিং; প্লাস কোডকে GPS হিসেবে সেট করা হয়নি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-kaptai-computer-solution', displayName: 'Computer Solution Kaptai', entityKind: 'shop', phone: '01618136984', categoryLabel: 'কম্পিউটার ও এক্সেসরিজ', address: 'Chittagong–Kaptai Road, Kaptai, Rangamati', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার এক্সেসরিজ ও সহায়ক সেবা; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-kaptai-telecom-computers', displayName: 'Kaptai Telecom & Computers', entityKind: 'shop', phone: '01830734011', categoryLabel: 'কম্পিউটার ও টেলিকম সেবা', address: '172/F-1, Natun Bazar, Kaptai, Rangamati-4533', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার কনসালটেন্সি/টেলিকম; সীমিত অনলাইন তথ্য, GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }

  ,
  { id: 'cand-tangail-carlcare', displayName: 'Carlcare TECNO itel Infinix Service Center Tangail', entityKind: 'shop', phone: '01878104208', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: '2nd Floor, Haji Mainuddin Market, Club Road, Tangail-1900', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'TECNO, itel ও Infinix ফোনের সার্ভিস সেন্টার; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tangail-calling-ltd', displayName: 'Tangail Calling Ltd.', entityKind: 'shop', phone: '01817508012', categoryLabel: 'কম্পিউটার ও আইটি সাপোর্ট', address: 'Victoria Road, near Old Bus Stand, Tangail-1900', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার সাপোর্ট ও আইটি সেবা; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-tangail-perfect-computer', displayName: 'Perfect Computer', entityKind: 'shop', phone: '01716917754', categoryLabel: 'কম্পিউটার ও আইটি সেবা', address: 'Capsule Market, Victoria Road, Tangail-1900', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি, আপগ্রেড ও সার্ভিসিং; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-dinajpur-best-computer-lab', displayName: 'Best Computer Lab', entityKind: 'shop', phone: '01717290951', categoryLabel: 'কম্পিউটার ও ল্যাপটপ মেরামত', address: 'Modern More, Dinajpur-5200', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার মেরামত ও সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-dinajpur-silicon-computer', displayName: 'Silicon Computer', entityKind: 'shop', phone: '01707780202', categoryLabel: 'কম্পিউটার ও ইলেকট্রনিক্স', address: 'Nimtola–Modern Intersection, Dinajpur', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি ও আলাদা সার্ভিসিং ওয়ার্কশপ; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-barishal-pacific-computer', displayName: 'Pacific Computer', entityKind: 'shop', phone: '01711204512', categoryLabel: 'কম্পিউটার, ল্যাপটপ ও ল্যামিনেশন', address: 'Shop 101-103, Computer City Center, Adv. Shaheen Complex, Sadar Road, Barishal', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি/সার্ভিস ও ল্যামিনেশন; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-barishal-1000fix', displayName: '1000Fix Service Centre Barishal', entityKind: 'shop', phone: '01730354877', categoryLabel: 'কম্পিউটার ও আইটি মেরামত', address: 'Alif Tower, 3rd Floor, Bibir Pukur Par, 121 Sadar Road, Barishal-8200', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার/আইটি ডিভাইস মেরামত; প্রকাশ্য ডিরেক্টরিতে ঠিকানার ভিন্নতা আছে, তাই GPS ও বর্তমান ঠিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-lalmonirhat-green-technology', displayName: 'Green Technology Lalmonirhat', entityKind: 'shop', phone: '01712619324', categoryLabel: 'কম্পিউটার ও সফটওয়্যার সেবা', address: 'Stadium Road, near T&T More, Lalmonirhat-5500', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার বিক্রি, সার্ভিস ও সফটওয়্যার সাপোর্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-lalmonirhat-samiya-technology', displayName: 'Samiya Technology', entityKind: 'shop', phone: '01780562128', categoryLabel: 'কম্পিউটার, প্রিন্টার ও CCTV সেবা', address: 'College Bazar, Lalmonirhat-5500', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'কম্পিউটার/ল্যাপটপ/প্রিন্টার/CCTV সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-pabna-xiaomi-service', displayName: 'Xiaomi Authorized Service Center Pabna', entityKind: 'shop', phone: '01313010211', categoryLabel: 'মোবাইল ও ইলেকট্রনিক্স মেরামত', address: 'Shop F-9, 1st Floor, A.R Corner Market, Pabna-6600', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'Xiaomi/Redmi ডিভাইসের অনুমোদিত সার্ভিস পয়েন্ট; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-pabna-it-desk', displayName: 'IT DESK', entityKind: 'shop', phone: '01341725511', categoryLabel: 'কম্পিউটার, প্রিন্টার ও আইটি মেরামত', address: '142/A, A.R Plaza, 135 Abdul Hamid Road, Pabna-6600', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ল্যাপটপ, ডেস্কটপ, MacBook, প্রিন্টার ও স্ক্যানার সার্ভিস; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }

  ,
  { id: 'cand-ghatail-aalok-foundation-hospital', displayName: 'Aalok Foundation Hospital', entityKind: 'shop', categoryLabel: 'হাসপাতাল ও ক্লিনিক', address: 'Hospital Gate, Main Road, near Ghatail Upazila Health Complex, Ghatail, Tangail', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'বেসরকারি হাসপাতাল ও ডায়াগনস্টিক সেবা; ফোন নম্বর ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-ghatail-aalok-health-care', displayName: 'Aalok Health Care Ltd. Ghatail', entityKind: 'shop', phone: '01729930583', categoryLabel: 'ডায়াগনস্টিক ও ল্যাব', address: 'Hospital Gate, Ghatail, Tangail-1980', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ডায়াগনস্টিক সেন্টার; প্রকাশ্য তালিকায় ফোন/ঠিকানা আছে, GPS ও বর্তমান শাখা-তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-al-muakhkhir-diagnostic', displayName: 'Al Muakhkhir Consultation & Diagnostic Centre Ltd.', entityKind: 'shop', phone: '01614289717', categoryLabel: 'ডায়াগনস্টিক ও ল্যাব', address: 'Mahadi Business Complex, BSCIC Niyamotpur, Saidpur-5310, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ডায়াগনস্টিক, কনসালটেশন ও স্বাস্থ্যসেবা; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-green-life-hospital', displayName: 'Green Life Lab and Hospital', entityKind: 'shop', phone: '01733272270', categoryLabel: 'হাসপাতাল ও ক্লিনিক', address: 'Dinajpur–Rangpur Highway, Saidpur, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'বেসরকারি হাসপাতাল ও ল্যাব; GPS ও বর্তমান সেবা-তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-suraiya-hospital', displayName: 'Suraiya Hospital & Diagnostic Center', entityKind: 'shop', phone: '01712274614', categoryLabel: 'হাসপাতাল ও ক্লিনিক', address: 'Hospital Road, Saidpur-5310, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'হাসপাতাল ও ডায়াগনস্টিক সেবা; GPS ও বর্তমান শাখা-তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-nova-drugs', displayName: 'Nova Drugs', entityKind: 'shop', categoryLabel: 'ফার্মেসি ও মেডিসিন', address: 'Station Road, Saidpur-5310, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ফার্মেসি/ওষুধের দোকান; ফোন নম্বর ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-kamran-tailors', displayName: 'Kamran Tailors', entityKind: 'shop', phone: '01924103480', categoryLabel: 'দর্জি ও পোশাক', address: 'Kamal Road, Saidpur, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'দর্জির দোকান; পোশাক সেলাই ও অল্টারেশন হিসেবে তালিকাভুক্ত, GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-kazi-tailors', displayName: 'Kazi Tailors', entityKind: 'shop', categoryLabel: 'দর্জি ও পোশাক', address: 'Saidpur, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'দর্জি ও পোশাক অল্টারেশন সেবা; ফোন ও সুনির্দিষ্ট ঠিকানা/GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-tazir-uddin-grand-hotel', displayName: 'Tazir Uddin Grand Hotel', entityKind: 'shop', phone: '01339829782', categoryLabel: 'খাবার ও রেস্টুরেন্ট', address: 'Saidpur, Nilphamari (near Saidpur Station area)', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'বাংলাদেশি খাবারের রেস্টুরেন্ট; GPS ও বর্তমান যোগাযোগের তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-sattar-restaurant', displayName: 'Sattar Restaurant', entityKind: 'shop', categoryLabel: 'খাবার ও রেস্টুরেন্ট', address: 'Saidpur-5310, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'স্থানীয় রেস্টুরেন্ট; ফোন ও সুনির্দিষ্ট ঠিকানা/GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-saidpur-asha-motor-garage', displayName: 'Asha Motor Garage', entityKind: 'shop', phone: '01719539739', categoryLabel: 'গাড়ি ও বাইক মেরামত', address: 'Kamarpukur area, Saidpur, Nilphamari', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'মোটর/ট্রাক্টর মেরামতের গ্যারেজ; GPS ও মালিকানা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-ghatail-jemi-medical-center', displayName: 'Jemi Medical Center', entityKind: 'shop', categoryLabel: 'ফার্মেসি ও মেডিসিন', address: 'Saw Mill Road, Ghatail, Tangail', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ফার্মেসি/মেডিকেল হল; ফোন ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-ghatail-sinha-suraiya-tailors', displayName: 'Sinha Suraiya Tailors', entityKind: 'shop', categoryLabel: 'দর্জি ও পোশাক', address: 'Tepimadan, Ghatail, Tangail', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'দর্জির দোকান; ফোন ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-ghatail-onion-restaurant', displayName: 'Onion Restaurant', entityKind: 'shop', categoryLabel: 'খাবার ও রেস্টুরেন্ট', address: 'Tangail–Mymensingh Highway, near College More, Ghatail, Tangail', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'রেস্টুরেন্ট/টেকঅ্যাওয়ে; ফোন ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-ghatail-clean-touch-laundry', displayName: 'Clean Touch Laundry & Dry Wash Service', entityKind: 'shop', phone: '01335166467', categoryLabel: 'লন্ড্রি ও ড্রাই ক্লিনিং', address: 'Dr. Habibur Rahman Plaza, Bazar Road, Ghatail, Tangail', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'লন্ড্রি, ড্রাই ওয়াশ ও কাপড় পরিষ্কারের সেবা; GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-ghatail-emon-electric', displayName: 'Emon Electric Amtola Ghatail', entityKind: 'worker', phone: '01884089279', categoryLabel: 'ইলেকট্রিক্যাল সেবা', address: 'Bazar Road, Amtola, Ghatail-1980, Tangail', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ব্যক্তিগত ইলেকট্রিক্যাল ইঞ্জিনিয়ার/সেবাদাতা হিসেবে তালিকাভুক্ত; পরিচয় ও GPS যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-ghatail-service-center', displayName: 'Ghatail Service Center', entityKind: 'shop', phone: '029887074', categoryLabel: 'গাড়ি ও বাইক মেরামত', address: 'Joydevpur–Tangail–Jamalpur Highway, Gunogram area, Ghatail, Tangail', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'গাড়ি সার্ভিসিং ও মেরামত; প্রকাশ্য তালিকায় ফোন দেওয়া আছে, GPS ও শাখা-তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }

  ,
  { id: 'cand-rangpur-medical-college-hospital', displayName: 'Rangpur Medical College and Hospital', entityKind: 'shop', phone: '01840066020', categoryLabel: 'হাসপাতাল ও ক্লিনিক', address: 'Rangpur–Dinajpur Highway, Dhap area, near Central Jail, Rangpur-5400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'সরকারি মেডিকেল কলেজ ও হাসপাতাল; ফোন/GPS এবং প্রকাশ্য যোগাযোগের বর্তমানতা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rangpur-labaid-diagnostic', displayName: 'LABAID Limited Diagnostic Rangpur', entityKind: 'shop', phone: '01766663099', categoryLabel: 'ডায়াগনস্টিক ও ল্যাব', address: 'Setu Bandhan, House-69, Road-01, Rangpur–Dinajpur Highway, Rangpur-5400', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ডায়াগনস্টিক, চিকিৎসক পরামর্শ ও ইমেজিং সেবা; GPS ও শাখা-তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-coxs-bazar-sadar-hospital', displayName: '250 Bed District Sadar Hospital Coxs Bazar', entityKind: 'shop', phone: '09638382411', categoryLabel: 'হাসপাতাল ও ক্লিনিক', address: 'Hospital Road, Coxs Bazar, Bangladesh', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'সরকারি জেলা সদর হাসপাতাল; GPS ও প্রকাশ্য যোগাযোগের বর্তমানতা যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-coxs-bazar-fouad-hospital', displayName: 'Fouad Al-Khateeb Hospital', entityKind: 'shop', phone: '01790342233', categoryLabel: 'হাসপাতাল ও ক্লিনিক', address: 'Central Jame Mosque Road, Coxs Bazar, Bangladesh', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'বেসরকারি হাসপাতাল, ডায়াগনস্টিক ও ফিজিওথেরাপি সেবা; GPS ও বর্তমান সেবা-তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rangamati-general-hospital', displayName: 'Rangamati General Hospital', entityKind: 'shop', phone: '01710604020', categoryLabel: 'হাসপাতাল ও ক্লিনিক', address: 'Hospital Road, Rangamati-4500, Bangladesh', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'সরকারি জেলা হাসপাতাল; GPS ও বর্তমান যোগাযোগের তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' },
  { id: 'cand-rangamati-abc-diagnostic', displayName: 'ABC Diagnostic & Doctors Consultation Center', entityKind: 'shop', phone: '01885800383', categoryLabel: 'ডায়াগনস্টিক ও ল্যাব', address: '188 Hospital Road, Rangamati-4500, Bangladesh', lat: null, lng: null, coordinateAccuracy: 'unknown', source: 'Google Maps public business listing', status: 'pending_review', notes: 'ডায়াগনস্টিক ও চিকিৎসক কনসালটেশন; GPS ও বর্তমান চেম্বার-তথ্য যাচাই বাকি।', createdAt: '2026-12-05T00:00:00.000Z' }

];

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

let cachedState: DatabaseState | null = null;
const databaseUrl = process.env.DATABASE_URL || process.env.NEON_DATABASE_URL;
let neonSql: ReturnType<typeof neon> | null = null;
let persistenceQueue: Promise<void> = Promise.resolve();
let persistenceRevision = 0;
// Coalesce rapid mutations into the latest durable snapshot. This prevents a queue
// of large serialized database copies from exhausting the small Preview instance heap.
let persistenceFlushScheduled = false;
let persistenceDirty = false;

function schedulePersistentFlush(): void {
  if (persistenceFlushScheduled) return;
  persistenceFlushScheduled = true;
  persistenceQueue = persistenceQueue.catch((previousError) => {
    console.error('Previous PostgreSQL persistence attempt failed; retrying with the latest state.', previousError);
  }).then(async () => {
    try {
      while (persistenceDirty) {
        persistenceDirty = false;
        const snapshot = JSON.stringify(cachedState);
        const nextRevision = persistenceRevision + 1;
        const sql = getNeonSql();
        await sql`INSERT INTO public.app_state (id, state, revision, updated_at) VALUES (1, ${snapshot}::jsonb, ${nextRevision}, NOW()) ON CONFLICT (id) DO UPDATE SET state = EXCLUDED.state, revision = EXCLUDED.revision, updated_at = NOW()`;
        persistenceRevision = nextRevision;
        lastPersistenceError = null;
      }
    } finally {
      persistenceFlushScheduled = false;
      if (persistenceDirty) schedulePersistentFlush();
    }
  });
}
let lastPersistenceError: string | null = null;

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
    if (!Array.isArray(cachedState.categories)) cachedState.categories = [];

    // Durable, idempotent repair for legacy location rows. Keep every location
    // ID and relationship; only normalize aliases and reject unsupported points.
    const existingLocations = cachedState.locations;
    const hierarchyNormalization = normalizeBangladeshLocationHierarchy(existingLocations);
    const normalizedLocations = hierarchyNormalization.locations;
    const changedLocationRecords = normalizedLocations.reduce((count, location, index) =>
      count + (JSON.stringify(location) !== JSON.stringify(existingLocations[index]) ? 1 : 0), 0);
    if (changedLocationRecords > 0) {
      await sql`INSERT INTO public.app_state_backups (state, revision, backup_reason)
        SELECT state, revision, 'pre-location-normalization-migration'
        FROM public.app_state WHERE id = 1`;
      cachedState.locations = normalizedLocations;
      persistDb();
      await flushPersistentStore();
      console.log(`Normalized ${changedLocationRecords} legacy location records; repaired ${hierarchyNormalization.reparentedUnionCount} union parent links; preserved all location IDs.`);
    }

    let discoveryMigrationChanged = false;
    const knownCategoryIds = new Set(cachedState.categories.map((category) => category.id));
    for (const category of SEED_CATEGORIES.filter((item) => ['cat-internet', 'cat-events', 'cat-healthcare', 'cat-pharmacy', 'cat-diagnostics', 'cat-food', 'cat-tailoring', 'cat-laundry'].includes(item.id))) {
      if (!knownCategoryIds.has(category.id)) {
        cachedState.categories.push(structuredClone(category));
        discoveryMigrationChanged = true;
      }
    }
    // Candidate records are non-live review leads only; safe to add in Preview/production-clean
    // databases because they never create provider profiles, accounts, or public map listings.
    if (!Array.isArray(cachedState.providerCandidates)) cachedState.providerCandidates = [];
    const knownCandidateIds = new Set(cachedState.providerCandidates.map((candidate) => candidate.id));
    const isSeedBangladeshMobile = (value: unknown): value is string => {
      if (typeof value !== 'string') return false;
      const digits = value.replace(/\D/g, '');
      return /^(?:01[3-9]\d{8}|8801[3-9]\d{8})$/.test(digits);
    };
    const providerMobileForCandidate = (candidate: ProviderCandidate): string | undefined => {
      const linked = candidate.publishedProviderId
        ? cachedState!.providers.find((provider) => provider.id === candidate.publishedProviderId)
        : undefined;
      return [candidate.phone, linked?.phoneNormalized, linked?.altPhone, ...(linked?.phoneNumbers || [])]
        .find(isSeedBangladeshMobile);
    };
    for (const candidate of UTTARA_PROVIDER_CANDIDATES) {
      if (!knownCandidateIds.has(candidate.id)) {
        const mobile = providerMobileForCandidate(candidate);
        if (!mobile) continue;
        cachedState.providerCandidates.push({ ...structuredClone(candidate), phone: mobile });
        discoveryMigrationChanged = true;
      }
    }
    if (discoveryMigrationChanged) {
      persistDb();
      await flushPersistentStore();
      console.log('Added new service categories and local business candidates additively.');
    }

    // Repair the known incomplete Fuel & CNG category used by two existing
    // provider profiles. Keep its permanent ID and make it discoverable.
    const fuelCategory = cachedState.categories.find((category) => category.id === 'cat-fuel-station-2026');
    if (fuelCategory) {
      let fuelCategoryChanged = false;
      if (!fuelCategory.parentId) fuelCategory.parentId = null;
      if (!fuelCategory.descriptionBn) { fuelCategory.descriptionBn = 'জ্বালানি, পেট্রোল, ডিজেল, অকটেন ও CNG স্টেশন-সংক্রান্ত সেবা।'; fuelCategoryChanged = true; }
      if (!fuelCategory.descriptionEn) { fuelCategory.descriptionEn = 'Fuel, petrol, diesel, octane and CNG station services.'; fuelCategoryChanged = true; }
      if (!fuelCategory.slug) { fuelCategory.slug = 'fuel-cng-station'; fuelCategoryChanged = true; }
      if (!fuelCategory.icon) { fuelCategory.icon = 'fuel'; fuelCategoryChanged = true; }
      if (!fuelCategory.markerColor) { fuelCategory.markerColor = '#0F766E'; fuelCategoryChanged = true; }
      if (!Array.isArray(fuelCategory.allowedServiceModes) || fuelCategory.allowedServiceModes.length === 0) {
        fuelCategory.allowedServiceModes = ['shop'];
        fuelCategoryChanged = true;
      }
      if (!Number.isFinite(fuelCategory.sortOrder)) {
        fuelCategory.sortOrder = Math.max(0, ...cachedState.categories.filter((item) => item.id !== fuelCategory.id).map((item) => Number(item.sortOrder) || 0)) + 1;
        fuelCategoryChanged = true;
      }
      if (!Array.isArray(fuelCategory.customFields)) { fuelCategory.customFields = []; fuelCategoryChanged = true; }
      if (fuelCategory.status !== 'active' && fuelCategory.status !== 'inactive' && fuelCategory.status !== 'archived') {
        fuelCategory.status = 'active';
        fuelCategoryChanged = true;
      }
      if (fuelCategoryChanged) {
        await sql`INSERT INTO public.app_state_backups (state, revision, backup_reason)
          SELECT state, revision, 'pre-fuel-category-repair'
          FROM public.app_state WHERE id = 1`;
        const now = new Date().toISOString();
        if (!Array.isArray(cachedState.auditLogs)) cachedState.auditLogs = [];
        if (!cachedState.auditLogs.some((entry) => entry.id === 'aud-category-repair-fuel-20261206')) {
          cachedState.auditLogs.unshift({
            id: 'aud-category-repair-fuel-20261206',
            timestamp: now,
            actorId: 'system',
            actorName: 'System Migration',
            actorRole: 'super_admin',
            action: 'CATEGORY_REPAIRED',
            entity: 'category',
            entityId: fuelCategory.id,
            summary: 'Completed missing Fuel & CNG category fields and activated it because existing provider profiles reference it.',
          });
          cachedState.auditLogs = cachedState.auditLogs.slice(0, 500);
        }
        persistDb();
        await flushPersistentStore();
        console.log('Repaired the incomplete Fuel & CNG category; preserved its ID and provider links.');
      }
    }

    // Repair the one legacy provider category ID that predates the dynamic
    // Category Builder. Resolve the replacement by its stable slug, back up
    // the full state first, and keep this migration safe to run on every start.
    const laundryShopCategory = cachedState.categories.find((category) => category.slug === 'laundry-dry-cleaning' && category.status === 'active');
    if (laundryShopCategory && Array.isArray(cachedState.providers)) {
      const categoryRepair = remapLegacyProviderCategoryIds(
        cachedState.providers,
        'cat-laundry-shop',
        laundryShopCategory.id
      );
      if (categoryRepair.updatedCount > 0) {
        await sql`INSERT INTO public.app_state_backups (state, revision, backup_reason)
          SELECT state, revision, 'pre-laundry-category-reference-repair'
          FROM public.app_state WHERE id = 1`;
        cachedState.providers = categoryRepair.providers;
        persistDb();
        await flushPersistentStore();
        console.log(`Repaired ${categoryRepair.updatedCount} provider record(s) with the legacy Laundry Shop category ID.`);
      }
    }

    // Backfill session storage for Preview databases created before persistent login sessions were introduced.
    if (!cachedState.sessions || typeof cachedState.sessions !== 'object' || Array.isArray(cachedState.sessions)) {
      cachedState.sessions = {};
      persistDb();
      await flushPersistentStore();
      console.log('Initialized persistent session storage for the existing database.');
    }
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
    // Idempotently expand the editable published knowledge base; preserve all creator edits.
    const expandedTraining = [
      { id:'ait-guide-overview', topic:"সফটওয়্যার পরিচিতি", question:"সেবা বন্ধু চারু সফটওয়্যার কী?", answer:"সেবা বন্ধু (চারু) বাংলাদেশের স্থানীয় সেবা খোঁজা ও সেবাদাতা যুক্ত করার প্ল্যাটফর্ম। গ্রাহকরা ক্যাটাগরি ও এলাকা অনুযায়ী কর্মী/দোকান খুঁজতে, প্রোফাইল দেখতে, যোগাযোগ করতে, কোটেশন চাইতে, বুকিং ও কাজের অগ্রগতি অনুসরণ করতে পারেন। কর্মী ও প্রতিষ্ঠান প্রোফাইল যুক্ত করতে পারে। নোটিশ, বার্তা, নোটিফিকেশন, অভিযোগ/সহায়তা, অ্যাডমিন ব্যবস্থাপনা ও চারু AI-ও রয়েছে। কোন সুবিধা দেখা যাবে তা ব্যবহারকারীর ভূমিকা ও অনুমতির ওপর নির্ভর করে।", keywords:["সফটওয়্যার","অ্যাপ","প্ল্যাটফর্ম","সেবা বন্ধু","চারু","ফিচার","কাজ","পরিচিতি"] },
      { id:'ait-guide-home', topic:"পাবলিক হোমপেজ", question:"লগইন করার আগে হোমপেজে কী পাওয়া যায়?", answer:"পাবলিক হোমপেজে সফটওয়্যারের পরিচিতি, ব্যবহারবিধি ও প্রধান সুবিধা পড়া যায়। সেখান থেকে লগইন বা নতুন অ্যাকাউন্ট নিবন্ধনের পথে যাওয়া যায়। লগইন সফল হলে ভূমিকা অনুযায়ী অ্যাপের উপযুক্ত অংশ খুলবে।", keywords:["হোমপেজ","ল্যান্ডিং পেজ","প্রথম পৃষ্ঠা","লগইন","নিবন্ধন","গাইড"] },
      { id:'ait-guide-account', topic:"গ্রাহক নিবন্ধন ও লগইন", question:"গ্রাহক অ্যাকাউন্ট কীভাবে খুলব?", answer:"নিবন্ধন ফর্মে নাম, মোবাইল নম্বর, পাসওয়ার্ড ও ঠিকানার তথ্য দিন। একই মোবাইল নম্বর দিয়ে একাধিক অ্যাকাউন্ট খোলা ঠেকাতে ব্যবস্থা রয়েছে। এই সফটওয়্যারে OTP-ভিত্তিক যাচাই নেই; নম্বর যাচাই না থাকলে Unverified দেখাতে পারে। আগে অ্যাকাউন্ট থাকলে মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন। পাসওয়ার্ড কাউকে দেবেন না।", keywords:["গ্রাহক","কাস্টমার","নিবন্ধন","রেজিস্ট্রেশন","সাইন আপ","লগইন","password","মোবাইল","OTP"] },
      { id:'ait-guide-profile', topic:"প্রোফাইল সম্পাদনা", question:"নিজের প্রোফাইল, ছবি বা ঠিকানা কীভাবে পরিবর্তন করব?", answer:"লগইন করে নিজের প্রোফাইল অংশ খুলুন। যে তথ্য সম্পাদনার সুযোগ আছে তা পরিবর্তন করে সংরক্ষণ করুন। ছবি যোগে ক্যামেরা বা ফাইল নির্বাচন অনুমতি দিন। অন্যের প্রোফাইল নিজে পরিবর্তন করা যাবে না; প্রয়োজনে অনুমোদিত প্রশাসক বা Customer Care-এর সাহায্য নিন।", keywords:["প্রোফাইল","ছবি","ফটো","এডিট","সম্পাদনা","নাম","ঠিকানা পরিবর্তন"] },
      { id:'ait-guide-provider', topic:"কর্মী ও প্রতিষ্ঠান নিবন্ধন", question:"নতুন কর্মী বা দোকান কীভাবে যুক্ত করব?", answer:"কর্মী/প্রতিষ্ঠান ফর্মে ব্যক্তি কর্মী নাকি দোকান/প্রতিষ্ঠান তা নির্বাচন করুন। নাম, মোবাইল, ক্যাটাগরি, দক্ষতা, সেবার ধরন (বাসায় গিয়ে নাকি দোকানে), ছবি ও ঠিকানা দিন। জমা দিলে যাচাইয়ের অপেক্ষায় থাকতে পারে। প্রশাসনিক অনুমোদনের আগে সাধারণ অনুসন্ধানে নাও দেখা যেতে পারে।", keywords:["কর্মী","মিস্ত্রি","দোকান","প্রতিষ্ঠান","প্রোভাইডার","provider","worker","shop","যাচাই","অনুমোদন"] },
      { id:'ait-guide-mode', topic:"বাসায় বনাম দোকানে সেবা", question:"বাসায় সেবা এবং দোকানে সেবার পার্থক্য কী?", answer:"বাসায় সেবা (Home Service) মানে কর্মী গ্রাহকের ঠিকানায় গিয়ে কাজ করবেন। দোকানে সেবা (Shop Service) মানে গ্রাহক সেবাদাতার দোকান বা ওয়ার্কশপে যাবেন। কেউ কেউ উভয় সেবা দিতে পারেন। বুকিংয়ের আগে প্রোফাইলে সেবার ধরন, এলাকা, সময় ও যাতায়াত খরচ যাচাই করুন।", keywords:["বাসায়","বাড়িতে","হোম সার্ভিস","দোকানে","শপ সার্ভিস","ওয়ার্কশপ","home","shop"] },
      { id:'ait-guide-category', topic:"ক্যাটাগরি", question:"ক্যাটাগরি কীভাবে নির্বাচন করব?", answer:"ক্যাটাগরি হলো কাজ বা সেবার ধরন, যেমন ইলেকট্রিক্যাল, প্লাম্বিং, AC ও Refrigeration, কাঠের কাজ বা পরিবহন-সংক্রান্ত সেবা। অনুসন্ধান বা নিবন্ধনের সময় কাজের সঙ্গে মেলে এমন সক্রিয় ক্যাটাগরি বাছুন। ক্যাটাগরি না পেলে অনুমান করে ভুল তথ্য দেবেন না; Customer Care-এ জানান।", keywords:["ক্যাটাগরি","বিভাগ","সেবা নির্বাচন","AC","এসি","রেফ্রিজারেশন","ইলেকট্রিক্যাল","প্লাম্বিং"] },
      { id:'ait-guide-location', topic:"ঠিকানা ও লোকেশন নির্বাচন", question:"ঠিকানা কীভাবে নির্বাচন করতে হয়?", answer:"ঠিকানা ধাপে ধাপে নির্বাচন করুন: বিভাগ → জেলা → উপজেলা/থানা/সিটি কর্পোরেশন → ইউনিয়ন/পৌরসভা/ওয়ার্ড → গ্রাম → বিস্তারিত ঠিকানা। প্রথমে বিভাগ, তারপর তার অধীন জেলা, এরপর উপজেলা/থানা বা সিটি কর্পোরেশন, তারপর ইউনিয়ন/পৌরসভা/ওয়ার্ড এবং গ্রাম নির্বাচন করুন। কোনো তালিকা ফাঁকা থাকলে আগের ধাপ ঠিক আছে কি না দেখুন। বিস্তারিত ঠিকানায় বাড়ি, রোড, বাজার বা পরিচিত স্থানের বিবরণ লিখুন।", keywords:["ঠিকানা","লোকেশন","এলাকা","বিভাগ","জেলা","উপজেলা","থানা","সিটি কর্পোরেশন","ইউনিয়ন","পৌরসভা","ওয়ার্ড","গ্রাম","address"] },
      { id:'ait-guide-locationfix', topic:"ভুল ঠিকানা সংশোধন", question:"ঠিকানা ভুল নির্বাচন করলে কী করব?", answer:"ভুল হলে আগের ধাপে ফিরে সঠিক বিভাগ বা জেলা নির্বাচন করুন। প্যারেন্ট লোকেশন বদলালে অধীন পরের ধাপগুলোও নতুন করে নির্বাচন করুন, যাতে পুরোনো অসামঞ্জস্যপূর্ণ ইউনিয়ন বা গ্রাম থেকে না যায়। শেষে বিস্তারিত ঠিকানা যাচাই করে সংরক্ষণ করুন।", keywords:["ভুল ঠিকানা","লোকেশন ভুল","সংশোধন","প্যারেন্ট","নির্বাচন পরিবর্তন"] },
      { id:'ait-guide-search', topic:"কর্মী ও দোকান অনুসন্ধান", question:"কীভাবে এলাকার কর্মী বা দোকান খুঁজব?", answer:"সেবা অনুসন্ধান অংশে প্রয়োজনীয় ক্যাটাগরি নির্বাচন করুন এবং প্রাসঙ্গিক এলাকা দিন। বাসায় সেবা নাকি দোকানে যাবেন সেটিও নির্বাচন করুন। ফলাফলে প্রোফাইলের নাম, প্রকাশিত দক্ষতা, সেবার ধরন, ঠিকানা, রেটিং/রিভিউ ও প্রদর্শিত মূল্য যাচাই করুন।", keywords:["সার্চ","খুঁজব","কর্মী খোঁজা","দোকান খোঁজা","নিকটবর্তী","সেবাদাতা"] },
      { id:'ait-guide-map', topic:"ম্যাপ ও অবস্থান", question:"ম্যাপে কর্মী বা দোকানের অবস্থান কীভাবে দেখব?", answer:"ম্যাপ অংশ খুলে ক্যাটাগরি ও এলাকা অনুযায়ী ফলাফল দেখুন। নিজের অবস্থান ব্যবহার করতে ডিভাইসের Location permission দিন। পিনটি সংরক্ষিত ঠিকানা বা উপলব্ধ স্থানাঙ্কভিত্তিক হতে পারে; GPS বন্ধ থাকলে আনুমানিক হতে পারে। যাত্রার আগে প্রোফাইলের ঠিকানা ও সেবাদাতার সঙ্গে নিশ্চিত করুন। এটি ব্যক্তির লাইভ ট্র্যাকিং নয়।", keywords:["ম্যাপ","মানচিত্র","GPS","অবস্থান","লোকেশন পারমিশন","OpenStreetMap","Leaflet","পিন"] },
      { id:'ait-guide-booking', topic:"বুকিং", question:"কীভাবে বুকিং করব?", answer:"পছন্দের কর্মী বা প্রতিষ্ঠানের প্রোফাইল খুলে সেবার বিবরণ, কাজের স্থান, প্রয়োজনীয় সময় ও যোগাযোগের তথ্য যাচাই করুন। বুকিং অনুরোধের সুবিধা থাকলে ফর্ম পূরণ করে পাঠান। অনুরোধ পাঠানো মানেই কাজ নিশ্চিত নয়; প্রোভাইডারের গ্রহণ/নিশ্চিতকরণ ও অ্যাপের বর্তমান স্ট্যাটাস দেখুন।", keywords:["বুকিং","booking","অনুরোধ","কাজ বুক","নিশ্চিত"] },
      { id:'ait-guide-quote', topic:"কোটেশন ও মূল্য", question:"কোটেশন কীভাবে তৈরি বা গ্রহণ করব?", answer:"প্রোভাইডার কোটেশন পাঠালে প্রতিটি কাজের আইটেম, পরিমাণ, একক মূল্য, মোট মূল্য, যাতায়াত/অন্যান্য খরচ ও শর্ত যাচাই করুন। প্রয়োজন হলে ব্যাখ্যা বা সংশোধন চান। সম্মতি ছাড়া কোটেশনকে চূড়ান্ত চুক্তি বা পেমেন্ট মনে করবেন না। চারু কোনো মূল্য বানিয়ে বলতে পারে না; অ্যাপে প্রদর্শিত তথ্যই যাচাই করুন।", keywords:["কোটেশন","quotation","quote","দর","মূল্য","আইটেম","পরিমাণ","একক মূল্য","মোট"] },
      { id:'ait-guide-progress', topic:"কাজের অগ্রগতি", question:"বুকিংয়ের কাজের অগ্রগতি কোথায় দেখব?", answer:"আমার বুকিং বা সংশ্লিষ্ট বুকিংয়ের বিস্তারিত খুলে বর্তমান স্ট্যাটাস ও বার্তা দেখুন। প্রোভাইডার কাজ গ্রহণ, নিশ্চিত, শুরু, চলমান বা সম্পন্নের মতো স্ট্যাটাস আপডেট করতে পারেন। অ্যাপে যা দেখায় সেটিই বর্তমান তথ্য; চারু নিজে বুকিংয়ের অবস্থা বদলাতে পারে না।", keywords:["অগ্রগতি","কাজের অবস্থা","স্ট্যাটাস","চলমান","সম্পন্ন","আমার বুকিং"] },
      { id:'ait-guide-messages', topic:"বার্তা ও যোগাযোগ", question:"কর্মীর সঙ্গে বার্তা আদান-প্রদান কীভাবে করব?", answer:"সংশ্লিষ্ট বুকিংয়ের বার্তা বা ইনবক্স অংশ খুলুন। কাজের বিবরণ, সময় বা কোটেশন নিয়ে লিখিতভাবে কথা বলুন। পাসওয়ার্ড, OTP বা অপ্রয়োজনীয় সংবেদনশীল তথ্য পাঠাবেন না।", keywords:["বার্তা","মেসেজ","ইনবক্স","যোগাযোগ","চ্যাট","message"] },
      { id:'ait-guide-notice', topic:"নোটিশ ও নোটিফিকেশন", question:"নোটিশ এবং নোটিফিকেশন কোথায় দেখব?", answer:"নোটিশ বোর্ডে সফটওয়্যারের ঘোষণা, সতর্কতা ও আপডেট দেখুন। নোটিফিকেশন সেন্টারে বুকিং, বার্তা, অভিযোগ বা রিভিউ-সংক্রান্ত আপডেট আসতে পারে। নোটিফিকেশন না দেখালে অ্যাপের সংশ্লিষ্ট তালিকা খুলে রিফ্রেশ করুন।", keywords:["নোটিশ","নোটিফিকেশন","ঘোষণা","আপডেট","বিশেষ দৃষ্টি আকর্ষণ"] },
      { id:'ait-guide-review', topic:"রিভিউ ও রেটিং", question:"কাজ শেষে রিভিউ কীভাবে দেব?", answer:"কাজ সম্পন্ন হওয়ার পর সংশ্লিষ্ট বুকিং বা প্রোভাইডারের রিভিউ অংশে নিজের বাস্তব অভিজ্ঞতার ভিত্তিতে রেটিং ও মন্তব্য দিন। ভুয়া রিভিউ দেবেন না। কোনো রিভিউ নিয়ে সমস্যা হলে অভিযোগ/Customer Care-এ জানান।", keywords:["রিভিউ","রেটিং","মতামত","feedback","তারকা"] },
      { id:'ait-guide-complaint', topic:"অভিযোগ ও বিরোধ", question:"অভিযোগ বা কাজ নিয়ে বিরোধ হলে কী করব?", answer:"অভিযোগ/Customer Care অংশে সমস্যার ধরন, বুকিং নম্বর, ঘটনার বিবরণ ও প্রাসঙ্গিক প্রমাণ দিন। টিকিট বা রেফারেন্স থাকলে সংরক্ষণ করুন। প্রশাসনিক পর্যালোচনা অ্যাপে অনুসরণ করুন। চারু নিজে বিরোধের রায় দিতে পারে না।", keywords:["অভিযোগ","বিরোধ","সমস্যা","ডিসপিউট","টিকিট","Customer Care"] },
      { id:'ait-guide-contact', topic:"যোগাযোগ ও সহায়তা", question:"সফটওয়্যারের কারিগরি সমস্যা হলে কার সঙ্গে যোগাযোগ করব?", answer:"অ্যাপের যোগাযোগ ও সহায়তা পেজ খুলুন। সেখানে ক্রিয়েটরের প্রকাশিত পরিচিতি এবং উপলব্ধ কল/WhatsApp মাধ্যম ব্যবহার করুন। সমস্যা বোঝাতে কোন পেজে কী করেছেন, কী বার্তা এসেছে এবং সম্ভব হলে স্ক্রিনশট দিন। পাসওয়ার্ড বা OTP পাঠাবেন না।", keywords:["যোগাযোগ","সহায়তা","কারিগরি সমস্যা","টেকনিক্যাল","কল","হোয়াটসঅ্যাপ","WhatsApp","ক্রিয়েটর"] },
      { id:'ait-guide-phonebook', topic:"ফোনবুক থেকে যুক্ত করা", question:"মোবাইল ফোনবুক থেকে পরিচিত কর্মী বা দোকান কীভাবে যুক্ত করব?", answer:"যে অংশে ফোনবুক থেকে পরিচিত সেবাদাতা যুক্ত করার সুবিধা দেখায় সেখানে Contacts permission দিন এবং পরিচিত ব্যক্তির নাম/নম্বর নির্বাচন করুন। আগে সংশ্লিষ্ট ব্যক্তির সম্মতি নিন এবং তথ্য সঠিক কি না যাচাই করুন।", keywords:["ফোনবুক","কন্টাক্ট","contacts","মোবাইল নম্বর","পরিচিত কর্মী","দোকান যুক্ত"] },
      { id:'ait-guide-images', topic:"ছবি আপলোড", question:"প্রোফাইল বা ক্যাটাগরির ছবি কীভাবে আপলোড করব?", answer:"ছবি আপলোড ফর্মে ক্যামেরা বা ডিভাইসের ফাইল নির্বাচন সুবিধা থাকলে ব্যবহার করুন। Android-এ Camera/Photos/Files permission দিন। ছবি নির্বাচন করে প্রিভিউ দেখে সংরক্ষণ করুন। ফাইল না খুললে অনুমতি ও ফরম্যাট পরীক্ষা করুন; অনুমতিহীন ছবি ব্যবহার করবেন না।", keywords:["ছবি","ফটো","ইমেজ","আপলোড","ক্যামেরা","ফাইল ম্যানেজার","গ্যালারি"] },
      { id:'ait-guide-admin', topic:"অ্যাডমিন ড্যাশবোর্ড", question:"অ্যাডমিন ড্যাশবোর্ডে কী কী কাজ করা যায়?", answer:"অনুমতি অনুযায়ী অ্যাডমিন ড্যাশবোর্ডে ব্যবহারকারী, কর্মী/দোকান, ক্যাটাগরি, লোকেশন, বুকিং, অভিযোগ, রিভিউ, নোটিশ, নোটিফিকেশন, ইনবক্স, অডিট লগ ও AI ব্যবস্থাপনার অংশ থাকতে পারে। Admin ও Super Admin-এর অনুমতি আলাদা। সংবেদনশীল সেটিং বা ব্যাকআপ কেবল অনুমোদিত Super Admin করবেন।", keywords:["অ্যাডমিন","ড্যাশবোর্ড","Admin","Super Admin","কন্ট্রোল প্যানেল","মডিউল"] },
      { id:'ait-guide-approval', topic:"যাচাই ও অনুমোদন", question:"আমার যুক্ত করা কর্মী বা প্রতিষ্ঠান যাচাই অপেক্ষমাণ দেখালে কী করব?", answer:"যাচাই অপেক্ষমাণ মানে তথ্য জমা হয়েছে কিন্তু প্রশাসনিক যাচাই/অনুমোদন শেষ হয়নি। প্রোফাইলের তথ্য সঠিক কি না দেখুন এবং অ্যাপের অবস্থা/নোটিফিকেশন অনুসরণ করুন। অনুমোদনের আগে প্রোফাইল সাধারণ অনুসন্ধানে নাও আসতে পারে। ব্যবহারকারী নিজে যাচাই স্ট্যাটাস পরিবর্তন করতে পারবেন না।", keywords:["যাচাই অপেক্ষমাণ","pending review","অনুমোদন","ভেরিফিকেশন","রিভিউ ইনবক্স"] },
      { id:'ait-guide-backup', topic:"ব্যাকআপ ও পুনরুদ্ধার", question:"ডেটা ব্যাকআপ বা Restore কীভাবে হয়?", answer:"ব্যাকআপ ও Restore সংবেদনশীল প্রশাসনিক কাজ। অনুমোদিত Super Admin নির্দিষ্ট প্রশাসনিক অংশ থেকে ব্যাকআপ তৈরি বা যাচাইকৃত ব্যাকআপ পুনরুদ্ধার করবেন। Restore-এর আগে বর্তমান ডেটার নিরাপত্তা ব্যাকআপ এবং সঠিক Preview পরিবেশ নিশ্চিত করা জরুরি।", keywords:["ব্যাকআপ","backup","restore","পুনরুদ্ধার","ডেটা"] },
      { id:'ait-guide-training', topic:"চারু AI Training Center", question:"চারুকে কীভাবে নতুন বিষয় শেখাব বা Training করব?", answer:"Admin Dashboard-এর AI Management/Training অংশে বিষয়, নমুনা প্রশ্ন, সঠিক উত্তর এবং সম্পর্কিত Keywords লিখুন। পরীক্ষা করে উপযুক্ত হলে status Published করুন। Draft বা Disabled এন্ট্রি Published জ্ঞানভান্ডারে ব্যবহৃত হবে না। ভুল তথ্য Edit করে সংশোধন করুন। এটি চারুর জ্ঞানভান্ডার উন্নত করে; Gemini মডেলের মূল weights নিজে থেকে পরিবর্তন বা fine-tune করে না।", keywords:["AI Training","ট্রেনিং","শেখানো","জ্ঞানভান্ডার","Published","Draft","Disabled","Gemini"] },
      { id:'ait-guide-training-test', topic:"AI Training পরীক্ষা", question:"AI Training পরীক্ষা করলে কীভাবে বুঝব চারু Published জ্ঞান ব্যবহার করছে?", answer:"পরীক্ষার ঘরে Published এন্ট্রির নমুনা প্রশ্নের হুবহু কপি নয়, একই বিষয় বোঝায় এমন প্রশ্ন লিখুন। উত্তরটি এন্ট্রির মূল তথ্যের সঙ্গে মেলে কি না দেখুন। ভুল হলে প্রশ্ন, Keywords ও উত্তর স্পষ্ট করুন এবং status Published আছে কি না নিশ্চিত করুন।", keywords:["পরীক্ষা","টেস্ট","AI Training পরীক্ষা","Published জ্ঞান","উত্তর মিল"] },
      { id:'ait-guide-security', topic:"নিরাপত্তা ও গোপনীয়তা", question:"অ্যাকাউন্ট নিরাপদ রাখব কীভাবে?", answer:"শক্তিশালী আলাদা পাসওয়ার্ড ব্যবহার করুন, কাউকে পাসওয়ার্ড দেবেন না এবং কেউ OTP/PIN চাইলে দেবেন না। প্রয়োজন ছাড়া ব্যক্তিগত তথ্য বা অন্যের নম্বর প্রকাশ করবেন না। অনুমতি ছাড়া অন্যের অবস্থান অনুসরণ করবেন না।", keywords:["নিরাপত্তা","গোপনীয়তা","পাসওয়ার্ড","OTP","PIN","privacy","security"] },
      { id:'ait-guide-availability', topic:"মূল্য ও প্রাপ্যতা", question:"কোন কর্মী এখন ফ্রি বা কত টাকা নেবেন কীভাবে জানব?", answer:"প্রোফাইলে প্রকাশিত মূল্য, সময়সূচি বা Available Now তথ্য দেখুন এবং বুকিংয়ের আগে সরাসরি নিশ্চিত করুন। তথ্য না থাকলে চারু অনুমান করে মূল্য বা সময় বলতে পারে না। নির্দিষ্ট কাজের মূল্য ও শর্তের জন্য কোটেশন যাচাই করুন।", keywords:["মূল্য","দাম","চার্জ","ফ্রি","উপলব্ধ","available now","সময়","schedule","রেট"] },
      { id:'ait-guide-troubleshoot', topic:"সমস্যা সমাধান", question:"সফটওয়্যারে কোনো তথ্য ভুল বা পাওয়া না গেলে কী করব?", answer:"প্রথমে পেজ রিফ্রেশ করে সঠিক ক্যাটাগরি ও লোকেশন নির্বাচন করুন। তবুও সমস্যা থাকলে স্ক্রিনশট, পেজের নাম এবং কী তথ্য ভুল তা লিখে যোগাযোগ ও সহায়তা/Customer Care-এ জানান। অনুমতি ছাড়া তথ্য পরিবর্তন বা অনুমান করে সঠিক বলে ধরে নেবেন না।", keywords:["ভুল তথ্য","তথ্য নেই","খুঁজে পাচ্ছি না","সমস্যা","বাগ","ত্রুটি","error"] },
      { id:'ait-brand-overview', topic:"চারু ব্র্যান্ডের পরিচিতি ও লক্ষ্য", question:"চারু ব্র্যান্ড কী এবং এর মূল লক্ষ্য কী?", answer:"চারু ব্র্যান্ডের অধীনে ডিজিটাল সেবা ও ব্যবস্থাপনা-সংক্রান্ত উদ্যোগ গড়ে তোলা হয়। সেবা বন্ধু (চারু)-এর নির্দিষ্ট লক্ষ্য হলো বাংলাদেশের গ্রাহককে স্থানীয় কর্মী, মিস্ত্রি, দোকান ও সেবা প্রতিষ্ঠানের সঙ্গে ক্যাটাগরি ও এলাকার ভিত্তিতে যুক্ত করা। এটি তালিকা, প্রোফাইল, যোগাযোগ, কোটেশন ও বুকিংয়ের প্রক্রিয়া সহজ করে। তালিকাভুক্ত স্বাধীন সেবাদাতাকে চারু ব্র্যান্ডের কর্মচারী বা প্রতিনিধি বলা যাবে না, যদি তা স্পষ্টভাবে যাচাই করা না থাকে।", keywords:["চারু ব্র্যান্ড","Charu brand","ব্র্যান্ড পরিচিতি","লক্ষ্য","উদ্দেশ্য","সেবা বন্ধু"] },
      { id:'ait-brand-activities', topic:"চারু ব্র্যান্ডের চলমান কার্যক্রম ও আপডেট", question:"চারু ব্র্যান্ডে বর্তমানে কী কী কার্যক্রম চলছে?", answer:"চলমান কার্যক্রম, নতুন উদ্যোগ, প্রচার, অংশীদারিত্ব, উদ্বোধন বা অগ্রগতির তথ্য কেবল Creator/Admin কর্তৃক Published করা ব্র্যান্ড-জ্ঞানভান্ডার এন্ট্রি এবং সক্রিয় Public Notice থেকে জানাতে হবে। কোনো তথ্য সেখানে না থাকলে বলুন যে এই মুহূর্তে প্রকাশিত/যাচাইকৃত আপডেট পাওয়া যাচ্ছে না এবং Creator-এর প্রকাশিত যোগাযোগ বা Customer Care ব্যবহার করতে বলুন। GitHub branch, Preview deploy বা অভ্যন্তরীণ উন্নয়ন-তথ্য দেখে কোনো উদ্যোগ সম্পন্ন, চালু বা জনসাধারণের জন্য উন্মুক্ত বলে দাবি করবেন না।", keywords:["চলমান কার্যক্রম","বর্তমান কার্যক্রম","সর্বশেষ আপডেট","নতুন উদ্যোগ","প্রকল্পের অবস্থা","চারু কী করছে","brand activities","latest update"] },
      { id:'ait-brand-products-separation', topic:"চারু ব্র্যান্ডের বিভিন্ন সফটওয়্যারের পৃথক পরিচয়", question:"চারু ব্র্যান্ডের অন্য সফটওয়্যার ও সেবা বন্ধু চারু কি একই সিস্টেম?", answer:"একই ব্র্যান্ডের অধীনে একাধিক সফটওয়্যার বা উদ্যোগ থাকতে পারে, কিন্তু প্রতিটির ডেটাবেস, অ্যাকাউন্ট, ফিচার, অনুমতি ও কাজের ধারা আলাদা হতে পারে। সেবা বন্ধু (চারু)-এর প্রশ্নে এই অ্যাপের যাচাইকৃত তথ্যই ব্যবহার করুন। PRINT CHARU বা অন্য কোনো পণ্যের তথ্য জানতে হলে সেই পণ্যের অনুমোদিত নথি বা Published training entry ছাড়া কোনো ফিচার, ডেটা বা অবস্থা একটির সঙ্গে অন্যটিতে মিশিয়ে বলবেন না।", keywords:["PRINT CHARU","প্রিন্ট চারু","অন্য সফটওয়্যার","একই সিস্টেম","ডেটাবেস আলাদা","পণ্য","সেবা বন্ধু"] },
      { id:'ait-brand-official-support', topic:"চারু ব্র্যান্ডের অফিসিয়াল যোগাযোগ ও সহায়তা", question:"চারু ব্র্যান্ডের সঙ্গে অফিসিয়ালি যোগাযোগ করব কীভাবে?", answer:"এই অ্যাপে যোগাযোগ ও সহায়তা পেজে Creator-এর প্রকাশিত নাম, পরিচয় ও উপলব্ধ যোগাযোগ মাধ্যম দেখুন। সফটওয়্যার-সংক্রান্ত অভিযোগ বা কারিগরি সমস্যায় Customer Care ticket-ও ব্যবহার করা যায়। AI কেবল System Config-এ প্রকাশিত Creator contact এবং অ্যাপে প্রদর্শিত সহায়তা তথ্য জানাবে; কোনো ব্যক্তিগত বা অপ্রকাশিত নম্বর অনুমান করে দেবে না।", keywords:["অফিসিয়াল যোগাযোগ","ক্রিয়েটর","Creator","Customer Care","সহায়তা","যোগাযোগ নম্বর","WhatsApp"] },
      { id:'ait-brand-ai-reasoning', topic:"চারু AI-এর বুদ্ধিবৃত্তিক সহায়তা ও সীমা", question:"চারু AI কি যেকোনো প্রশ্নের উত্তর দিতে পারে?", answer:"চারু AI সাধারণ জ্ঞান, ব্যাখ্যা, শিক্ষা, প্রযুক্তি, ভাষা, গণিত, লেখালেখি ও দৈনন্দিন সমস্যা সমাধানে নিজের ভাষা-মডেলভিত্তিক যুক্তি ব্যবহার করে উত্তর দিতে পারে। সেবা বন্ধু (চারু) অ্যাপের প্রশ্নে Published training, বর্তমান ক্যাটাগরি, যাচাইকৃত প্রোফাইল, সক্রিয় নোটিশ ও প্রকাশিত Creator contact-এর মতো যাচাইকৃত তথ্যকে অগ্রাধিকার দিতে হবে। লাইভ রেকর্ড না থাকলে বুকিং, পেমেন্ট, অ্যাকাউন্ট, মূল্য, অফার বা কার্যক্রমের অবস্থা বানিয়ে বলা যাবে না; অনিশ্চয়তা স্পষ্ট করে জানাতে হবে।", keywords:["AI বুদ্ধিমত্তা","যেকোনো প্রশ্ন","সাধারণ জ্ঞান","যুক্তি","চারু AI","AI assistant","সীমাবদ্ধতা"] },
      { id:'ait-brand-trust', topic:"চারু ব্র্যান্ডের তথ্যের নির্ভরযোগ্যতা ও গোপনীয়তা", question:"চারু AI কীভাবে সঠিক ও নিরাপদ তথ্য দেবে?", answer:"প্রকাশিত অফিসিয়াল তথ্য, সক্রিয় Public Notice এবং অ্যাপের বর্তমান অনুমোদিত ডেটাকে অগ্রাধিকার দিন। তথ্যের উৎস বা সময় অনিশ্চিত হলে সেটি স্পষ্ট করুন। কোনো ব্যবহারকারীর পাসওয়ার্ড, ব্যক্তিগত নোট, গোপন প্রশাসনিক তথ্য, অন্যের ব্যক্তিগত ডেটা বা API secret প্রকাশ করবেন না। অনুমতি ছাড়া লোকেশন ট্র্যাকিং, অ্যাকাউন্ট পরিবর্তন, বুকিং বা পেমেন্ট সম্পন্ন হয়েছে বলে দাবি করবেন না।", keywords:["নির্ভরযোগ্য তথ্য","গোপনীয়তা","সঠিক উত্তর","privacy","security","তথ্য যাচাই","বিশ্বাস"] },
    ];
    const existingTrainingIds = new Set((cachedState.systemConfig.aiTrainingEntries || []).map((entry) => entry.id));
    const missingTraining = expandedTraining.filter((entry) => !existingTrainingIds.has(entry.id));
    if (missingTraining.length > 0) {
      const expandedAt = new Date().toISOString();
      const added = missingTraining.map((entry) => ({ ...entry, status:'published' as const, createdAt:expandedAt, updatedAt:expandedAt, createdByUserId:'system', createdByName:'SEBA BONDHU CHARU Knowledge Base' }));
      cachedState.systemConfig.aiTrainingEntries = [...(cachedState.systemConfig.aiTrainingEntries || []), ...added];
      persistDb();
      await flushPersistentStore();
      console.log('Expanded Charu published knowledge base with full platform guide topics.');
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
    // Idempotently attach the assistant-added Dhaka Cantonment directory providers
    // to the appropriate location hierarchy and service area. Never invent GPS coordinates.
    const dhakaDirectoryProviders = cachedState.providers.filter((provider) =>
      provider.id.startsWith('prv-dhk-') && provider.verificationStatus === 'pending_review'
    );
    let dhakaLocationBackfills = 0;
    for (const provider of dhakaDirectoryProviders) {
      const address = `${provider.addressBn || ''} ${provider.addressEn || ''}`.toLowerCase();
      let location: { upazilaId: string; areaId: string } | null = null;
      if (address.includes('bhashantek') || address.includes('ভাষানটেক')) {
        location = { upazilaId: 'bd-upz-515', areaId: 'bd-area-4632' };
      } else if (address.includes('ibrahimpur') || address.includes('ইব্রাহিমপুর')) {
        location = { upazilaId: 'bd-upz-512', areaId: 'bd-area-4622' };
      } else if (address.includes('north kafrul') || address.includes('kafrul') || address.includes('কাফরুল')) {
        location = { upazilaId: 'bd-upz-512', areaId: 'bd-area-4621' };
      } else if (
        address.includes('kachukhet') || address.includes('কচুক্ষেত') ||
        address.includes('matikata') || address.includes('মাতিকাটা') ||
        address.includes('manikdi') || address.includes('মানিকদী') ||
        address.includes('ecb') || address.includes('ক্যান্টনমেন্ট') ||
        address.includes('cantonment') || address.includes('1206')
      ) {
        location = { upazilaId: 'bd-upz-497', areaId: 'bd-area-4558' };
      }
      let changed = false;
      if (!provider.divisionId) { provider.divisionId = 'div-dhk'; changed = true; }
      if (!provider.districtId) { provider.districtId = 'dist-dhk'; changed = true; }
      if (location && !provider.upazilaId) { provider.upazilaId = location.upazilaId; changed = true; }
      if (location && !provider.unionOrAreaId) { provider.unionOrAreaId = location.areaId; changed = true; }
      const serviceAreaIds = Array.isArray(provider.serviceAreaIds) ? provider.serviceAreaIds : [];
      if (!serviceAreaIds.includes('bd-area-4558')) {
        provider.serviceAreaIds = [...serviceAreaIds, 'bd-area-4558'];
        changed = true;
      }
      if (changed) {
        provider.updatedAt = new Date().toISOString();
        dhakaLocationBackfills += 1;
      }
    }
    if (dhakaLocationBackfills > 0) {
      persistDb();
      await flushPersistentStore();
      console.log(`Backfilled location hierarchy/service area for ${dhakaLocationBackfills} assistant-added Dhaka directory providers; GPS coordinates were left unchanged.`);
    }


    // Idempotently add newly researched Dhaka Cantonment workers and shops.
    // Public listings do not expose phone numbers for every person; never fabricate them.
    const researchedDirectoryEntries: ProviderProfile[] = [
      { id:'prv-dhk-hasan-electric-nk', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'shop', displayName:'Hasan Electric', shopName:'Hasan Electric', phoneNormalized:'', phoneNumbers:[], bioBn:'উত্তর কাফরুলে ইলেকট্রিক সামগ্রী ও মেরামত সেবা।', bioEn:'Electrical equipment and repair shop in North Kafrul.', categoryIds:['cat-electric'], skills:['Electrical supplies','Repair & maintenance'], experienceYears:0, serviceMode:'shop', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-512', policeStationId:null, unionOrAreaId:'bd-area-4621', addressBn:'১১/১, বউ বাজার রোড, উত্তর কাফরুল, ঢাকা', addressEn:'11/1, Bou Bazar Road, North Kafrul, Dhaka', lat:null, lng:null, serviceAreaIds:['bd-area-4621'], maxTravelRadiusKm:0, travelFeeBase:0, travelFeePolicy:'দোকানে সেবা; মূল্য আগে নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'তালিকায় প্রকাশিত সময় যাচাই করুন।', appointmentRequired:false, availableNow:false, workingDays:[], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-ashraf-electric', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'shop', displayName:'M/S Ashraf Electric', shopName:'M/S Ashraf Electric', phoneNormalized:'', phoneNumbers:[], bioBn:'কচুক্ষেত রাজনীগন্ধা সুপার মার্কেটের ইলেকট্রিক কেবল ও ওয়্যারিং সামগ্রীর দোকান।', bioEn:'Electrical cable, wiring materials and accessories shop in Kachukhet.', categoryIds:['cat-electric'], skills:['Electrical cables','Wiring accessories','Electrical tools'], experienceYears:0, serviceMode:'shop', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-497', policeStationId:null, unionOrAreaId:'bd-area-4558', addressBn:'পার্ক-৪, রাজনীগন্ধা সুপার মার্কেট, কচুক্ষেত, ঢাকা সেনানিবাস', addressEn:'Park-4, Rajanigandha Super Market, Kachukhet, Dhaka Cantonment', lat:null, lng:null, serviceAreaIds:['bd-area-4558'], maxTravelRadiusKm:0, travelFeeBase:0, travelFeePolicy:'দোকানে সেবা; মূল্য আগে নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'তালিকায় প্রকাশিত সময় যাচাই করুন।', appointmentRequired:false, availableNow:false, workingDays:[], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-goni-electric-refrigeration', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'shop', displayName:'Goni Electric And Refrigeration Service', shopName:'Goni Electric And Refrigeration Service', phoneNormalized:'+8801745094896', phoneNumbers:['+8801745094896'], bioBn:'ইব্রাহিমপুর বাজার এলাকায় ইলেকট্রিক ও রেফ্রিজারেশন যন্ত্রপাতি মেরামত সেবা।', bioEn:'Electrical and refrigeration appliance repair service in Ibrahimpur Bazar.', categoryIds:['cat-electric','cat-ac'], skills:['Electrical repair','Refrigerator repair','AC and appliance servicing'], experienceYears:0, serviceMode:'shop', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-512', policeStationId:null, unionOrAreaId:'bd-area-4622', addressBn:'১০৫/১, ইব্রাহিমপুর বাজার রোড, হাবিবুল্লাহ রোডের বিপরীতে, কাফরুল, ঢাকা-১২০৬', addressEn:'105/1, Ibrahimpur Bazar Road, opposite Habibullah Road, Kafrul, Dhaka 1206', lat:null, lng:null, serviceAreaIds:['bd-area-4622'], maxTravelRadiusKm:0, travelFeeBase:0, travelFeePolicy:'দোকানে সেবা; মূল্য আগে নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'প্রকাশিত সময়: প্রতিদিন ৯টা–১টা এবং ২:৩০টা–১০টা; ফোনে নিশ্চিত করুন।', appointmentRequired:false, availableNow:false, workingDays:['Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday'], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-al-madina-tailors', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'shop', displayName:'Al-Madina Tailors', shopName:'Al-Madina Tailors', phoneNormalized:'+8801943155338', phoneNumbers:['+8801943155338'], bioBn:'পূর্ব ভাষানটেক এলাকায় পোশাক সেলাই ও অল্টারেশন সেবা।', bioEn:'Tailoring and garment alteration shop in East Bhashantek.', categoryIds:['cat-other'], skills:['Tailoring','Custom garments','Alterations'], experienceYears:0, serviceMode:'shop', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-515', policeStationId:null, unionOrAreaId:'bd-area-4632', addressBn:'২৫৩, পূর্ব ভাষানটেক, ঢাকা সেনানিবাস, ঢাকা-১২০৬', addressEn:'253, East Bhashantek, Dhaka Cantonment, Dhaka 1206', lat:null, lng:null, serviceAreaIds:['bd-area-4632'], maxTravelRadiusKm:0, travelFeeBase:0, travelFeePolicy:'দোকানে সেবা; মূল্য আগে নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'প্রকাশিত সময়: সকাল ৯টা–দুপুর ২টা এবং বিকেল ৪টা–রাত ১১টা; ফোনে নিশ্চিত করুন।', appointmentRequired:false, availableNow:false, workingDays:['Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday'], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-asiq-ikbal', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'worker', displayName:'Asiq Ikbal', phoneNormalized:'', phoneNumbers:[], bioBn:'ক্যান্টনমেন্ট এলাকায় বাসা ও ওয়ার্কশপে ইলেকট্রিক্যাল কাজ করেন; প্রকাশিত প্রোফাইলে ১০ বছরের অভিজ্ঞতা উল্লেখ আছে।', bioEn:'Independent electrician serving Cantonment at home and workshop; public profile states 10 years of experience.', categoryIds:['cat-electric'], skills:['Electrical wiring','Geyser','Lights and switches','Fans','IPS/UPS'], experienceYears:10, serviceMode:'both', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-497', policeStationId:null, unionOrAreaId:'bd-area-4558', addressBn:'ক্যান্টনমেন্ট, ঢাকা', addressEn:'Cantonment, Dhaka', lat:null, lng:null, serviceAreaIds:['bd-area-4558'], maxTravelRadiusKm:25, travelFeeBase:0, travelFeePolicy:'কাজের আগে যাতায়াত খরচ নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'প্রকাশিত সময় নিশ্চিত নয়।', appointmentRequired:true, availableNow:false, workingDays:[], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-md-masum-fyt', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'worker', displayName:'MD Masum FYT', phoneNormalized:'', phoneNumbers:[], bioBn:'ক্যান্টনমেন্ট এলাকায় বাসায় গিয়ে ইলেকট্রিক্যাল কাজ করেন; প্রকাশিত প্রোফাইলে ৯ বছরের অভিজ্ঞতা উল্লেখ আছে।', bioEn:'Home-service electrician serving Cantonment; public profile states 9 years of experience.', categoryIds:['cat-electric'], skills:['Electrical wiring','Lights and switches','IPS/UPS'], experienceYears:9, serviceMode:'home', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-497', policeStationId:null, unionOrAreaId:'bd-area-4558', addressBn:'ক্যান্টনমেন্ট, ঢাকা', addressEn:'Cantonment, Dhaka', lat:null, lng:null, serviceAreaIds:['bd-area-4558'], maxTravelRadiusKm:10, travelFeeBase:0, travelFeePolicy:'কাজের আগে যাতায়াত খরচ নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'প্রকাশিত সময়: প্রতিদিন সকাল ৮টা–রাত ১০টা; সরাসরি যোগাযোগের মাধ্যমে নিশ্চিত করুন।', appointmentRequired:true, availableNow:false, workingDays:['Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday'], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-md-rejaul-islam', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'worker', displayName:'MD Rejaul Islam', phoneNormalized:'', phoneNumbers:[], bioBn:'ক্যান্টনমেন্ট এলাকায় প্লাম্বিং কাজ করেন; প্রকাশিত প্রোফাইলে ১০ বছরের অভিজ্ঞতা উল্লেখ আছে।', bioEn:'Independent plumber serving Cantonment; public profile states 10 years of experience.', categoryIds:['cat-plumbing'], skills:['Plumbing','Tap and basin repair','Sanitary installation'], experienceYears:10, serviceMode:'both', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-497', policeStationId:null, unionOrAreaId:'bd-area-4558', addressBn:'ক্যান্টনমেন্ট, ঢাকা', addressEn:'Cantonment, Dhaka', lat:null, lng:null, serviceAreaIds:['bd-area-4558'], maxTravelRadiusKm:25, travelFeeBase:0, travelFeePolicy:'কাজের আগে যাতায়াত খরচ নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'প্রকাশিত সময়: প্রতিদিন সকাল ৯টা–সন্ধ্যা ৬টা; নিশ্চিত করুন।', appointmentRequired:true, availableNow:false, workingDays:['Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday'], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-opurbo-mozumder', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'worker', displayName:'Opurbo Mozumder', phoneNormalized:'', phoneNumbers:[], bioBn:'ক্যান্টনমেন্ট এলাকায় AC ও ফ্রিজ মেরামত করেন; প্রকাশিত প্রোফাইলে ৫ বছরের অভিজ্ঞতা উল্লেখ আছে।', bioEn:'AC and refrigerator technician serving Cantonment; public profile states 5 years of experience.', categoryIds:['cat-ac'], skills:['AC servicing','Gas refill','Split and inverter AC','Refrigerator repair','Deep freezer','Compressor'], experienceYears:5, serviceMode:'both', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-497', policeStationId:null, unionOrAreaId:'bd-area-4558', addressBn:'ক্যান্টনমেন্ট, ঢাকা', addressEn:'Cantonment, Dhaka', lat:null, lng:null, serviceAreaIds:['bd-area-4558'], maxTravelRadiusKm:10, travelFeeBase:0, travelFeePolicy:'কাজের আগে যাতায়াত খরচ নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'প্রকাশিত সময় নিশ্চিত নয়।', appointmentRequired:true, availableNow:false, workingDays:[], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
      { id:'prv-dhk-polash-hawolader', userId:'community-unclaimed', submittedByUserId:'community-unclaimed', entityKind:'worker', displayName:'Polash Hawolader', phoneNormalized:'', phoneNumbers:[], bioBn:'ক্যান্টনমেন্ট এলাকায় রং, থাই অ্যালুমিনিয়াম-গ্লাস ও গ্রিল/ওয়েল্ডিংয়ের কাজ করেন।', bioEn:'Painter and Thai aluminium/glass and grill-welding technician serving Cantonment.', categoryIds:['cat-painting','cat-construction'], skills:['Painting','Thai glass partitions','Window grill','Welding'], experienceYears:0, serviceMode:'both', divisionId:'div-dhk', districtId:'dist-dhk', upazilaId:'bd-upz-497', policeStationId:null, unionOrAreaId:'bd-area-4558', addressBn:'ক্যান্টনমেন্ট, ঢাকা', addressEn:'Cantonment, Dhaka', lat:null, lng:null, serviceAreaIds:['bd-area-4558'], maxTravelRadiusKm:10, travelFeeBase:0, travelFeePolicy:'কাজের আগে যাতায়াত খরচ নিশ্চিত করুন।', baseRate:0, quotationPolicy:'কাজ শুরুর আগে মূল্য নিশ্চিত করুন।', openingHours:'প্রকাশিত সময় নিশ্চিত নয়।', appointmentRequired:true, availableNow:false, workingDays:[], verificationStatus:'pending_review', reviewAssignedToUserId:'usr-adm-9729cb', reviewAssignedToName:'883383', reviewAssignedAt:new Date().toISOString(), source:'independent', ratingAvg:0, reviewCount:0, completedJobs:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() },
    ];
    const existingDirectoryIds = new Set(cachedState.providers.map((provider) => provider.id));
    const existingDirectoryPhones = new Set(cachedState.providers.flatMap((provider) => provider.phoneNumbers || []).filter(Boolean));
    const hasDirectoryMobile = (provider: ProviderProfile) =>
      [provider.phoneNormalized, provider.altPhone, ...(provider.phoneNumbers || [])].some((value) => {
        if (typeof value !== 'string') return false;
        const digits = value.replace(/\D/g, '');
        return /^(?:01[3-9]\d{8}|8801[3-9]\d{8})$/.test(digits);
      });
    const newDirectoryEntries = researchedDirectoryEntries.filter((provider) =>
      hasDirectoryMobile(provider) &&
      !existingDirectoryIds.has(provider.id) &&
      !(provider.phoneNumbers || []).some((phone) => existingDirectoryPhones.has(phone))
    );
    if (newDirectoryEntries.length > 0) {
      cachedState.providers.push(...newDirectoryEntries);
      persistDb();
      await flushPersistentStore();
      console.log(`Added ${newDirectoryEntries.length} researched Dhaka Cantonment directory profiles to Pending Review; no phone numbers or GPS coordinates were invented.`);
    }


    // Keep all 78 researched Dhaka directory entries categorized and grouped.
    // Reuse existing category IDs; preserve every other provider and all review states.
    const dhakaCategoryFixes: Record<string, string[]> = {
      'prv-dhk-al-madina-tailors':['cat-taolors-b243'],
      'prv-dhk-bishal-tailors':['cat-taolors-b243'],
      'prv-dhk-ecbeye':['cat-eye-hospital-3924'],
      'prv-dhk-healthpoint':['cat-pet-service-4a83'],
      'prv-dhk-rezas-dental':['cat-pet-service-4a83'],
      'prv-dhk-zannat-dental':['cat-pet-service-4a83'],
      'prv-dhk-nexgenpet':['cat-pet-service-8338'],
      'prv-dhk-petparadise':['cat-pet-service-8338'],
      'prv-dhk-sundarbankachukhet':['cat-courier-service-b73e'],
      // Move the 16 general-directory listings into their matching existing categories.
      'prv-dhk-afia-jewellers':['cat-jewlers-aa57'],
      'prv-dhk-ahana-jewellers':['cat-jewlers-aa57'],
      'prv-dhk-arab-jewellers':['cat-jewlers-aa57'],
      'prv-dhk-badhua-jewellers':['cat-jewlers-aa57'],
      'prv-dhk-famous-jewellers':['cat-jewlers-aa57'],
      'prv-dhk-gazi-jewellers':['cat-jewlers-aa57'],
      'prv-dhk-gold-garden':['cat-jewlers-aa57'],
      'prv-dhk-ma-jewellers':['cat-jewlers-aa57'],
      'prv-dhk-five-star-food':['cat-resturent-8fec'],
      'prv-dhk-tribeni':['cat-resturent-8fec'],
      'prv-dhk-kids-corner':['cat-super-shop-423d'],
      'prv-dhk-mamas-collection':['cat-germent-shop-7124'],
      'prv-dhk-ohi-fashion':['cat-germent-shop-7124'],
      'prv-dhk-park-view':['cat-germent-shop-7124'],
      'prv-dhk-poshak-bari':['cat-germent-shop-7124'],
      'prv-dhk-raisa-time':['cat-watch-repair-331d'],
    };
    let dhakaCategoryUpdates = 0;
    for (const provider of cachedState.providers) {
      const corrected = dhakaCategoryFixes[provider.id];
      if (provider.id.startsWith('prv-dhk-') && corrected && JSON.stringify(provider.categoryIds) !== JSON.stringify(corrected)) {
        provider.categoryIds = corrected;
        provider.updatedAt = new Date().toISOString();
        dhakaCategoryUpdates += 1;
      }
    }
    const categoryOrder = new Map(cachedState.categories.map((category, index) => [category.id, index]));
    const dhakaEntries = cachedState.providers.filter((provider) => provider.id.startsWith('prv-dhk-'));
    const otherProviders = cachedState.providers.filter((provider) => !provider.id.startsWith('prv-dhk-'));
    dhakaEntries.sort((a, b) => {
      const aOrder = Math.min(...a.categoryIds.map((id) => categoryOrder.get(id) ?? Number.MAX_SAFE_INTEGER));
      const bOrder = Math.min(...b.categoryIds.map((id) => categoryOrder.get(id) ?? Number.MAX_SAFE_INTEGER));
      return aOrder - bOrder || a.displayName.localeCompare(b.displayName);
    });
    const orderedProviders = [...otherProviders, ...dhakaEntries];
    const orderChanged = cachedState.providers.some((provider, index) => provider.id !== orderedProviders[index]?.id);
    if (orderChanged || dhakaCategoryUpdates > 0) {
      cachedState.providers = orderedProviders;
      persistDb();
      await flushPersistentStore();
      console.log(`Grouped ${dhakaEntries.length} Dhaka directory profiles by category; corrected ${dhakaCategoryUpdates} category assignments.`);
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

    // Correct only eight independently audited cross-region map outliers.
    // The expected old coordinates guard against overwriting any later manual correction.
    const districtCentroidOutlierCorrections: Record<string, { districtId: string; oldLat: number; oldLng: number }> = {
      'prv-import-a4f78305e36e05aef83eff583e5fcaed': { districtId: 'bd-dist-11', oldLat: 23.641, oldLng: 90.546 },
      'prv-import-5c026de6b2012d3f9ba90c66ab1cb130': { districtId: 'bd-dist-11', oldLat: 23.641, oldLng: 90.546 },
      'prv-import-947b6fc1a76bb713ce3e62da2928cb3e': { districtId: 'dist-ctg', oldLat: 23.029, oldLng: 89.642 },
      'prv-import-6ffd80bff7e11d1a7e9f9ee1d164b095': { districtId: 'dist-ctg', oldLat: 23.641, oldLng: 90.546 },
      'prv-import-ba46ff59fe378b55c9b3efa71a439ec4': { districtId: 'dist-dhk', oldLat: 23.897, oldLng: 88.986 },
      'prv-import-ca3b0e14e3723d38623a398b6c4fe131': { districtId: 'dist-dhk', oldLat: 23.897, oldLng: 88.986 },
      'prv-import-b45765ed3f4fa64a1f7525a9e3eab752': { districtId: 'dist-dhk', oldLat: 23.897, oldLng: 88.986 },
      'prv-import-2b6f28c266f3f32da27cc1e870afb06d': { districtId: 'dist-dhk', oldLat: 23.897, oldLng: 88.986 },
    };
    const correctionSource = 'Address district centroid fallback (corrected outlier)';
    let correctedMapOutliers = 0;
    for (const provider of cachedState.providers) {
      const correction = districtCentroidOutlierCorrections[provider.id];
      if (!correction || provider.mapLocationSource === correctionSource || provider.mapLocationPrecision !== 'area') continue;
      if (typeof provider.lat !== 'number' || typeof provider.lng !== 'number' ||
          Math.abs(provider.lat - correction.oldLat) > 0.0001 ||
          Math.abs(provider.lng - correction.oldLng) > 0.0001) continue;
      const district = cachedState.locations.find((location) =>
        location.id === correction.districtId && location.type === 'district' && location.status === 'active'
      );
      if (!district || typeof district.divisionId !== 'string' ||
          typeof district.lat !== 'number' || typeof district.lng !== 'number' ||
          !Number.isFinite(district.lat) || !Number.isFinite(district.lng) ||
          district.lat < 20.5 || district.lat > 26.8 || district.lng < 88 || district.lng > 93) continue;
      provider.divisionId = district.divisionId;
      provider.districtId = district.id;
      provider.lat = district.lat;
      provider.lng = district.lng;
      provider.mapLocationPrecision = 'area';
      provider.mapLocationSource = correctionSource;
      provider.mapLocationLabel = 'জেলা-স্তরের আনুমানিক অবস্থান';
      provider.mapGeocodeDetail = 'আগের স্থানাঙ্ক ঠিকানার জেলা থেকে ১০০ কিমির বেশি দূরে ছিল; জেলা-কেন্দ্রিক আনুমানিক পিন বসানো হয়েছে।';
      provider.serviceAreaIds = [...new Set([...(provider.serviceAreaIds || []), district.id])];
      provider.updatedAt = new Date().toISOString();
      correctedMapOutliers += 1;
    }
    if (correctedMapOutliers > 0) {
      persistDb();
      await flushPersistentStore();
      console.log(`Corrected ${correctedMapOutliers} audited cross-region provider map outliers using district-level approximate pins.`);
    }

    // One-time Preview-only data hygiene: merge duplicate categories and require
    // a real Bangladesh mobile number before a provider/candidate remains listed.
    // The service-ID guard prevents this cleanup from running on Production.
    const isTargetPreviewService =
      process.env.RENDER_SERVICE_ID === 'srv-dc5q46mi0phs73en1sj0' ||
      process.env.PUBLIC_ORIGIN?.replace(/\/+$/, '') === 'https://seba-bondhu-charu-preview.onrender.com';
    const cleanupMigrationId = 'aud-preview-category-mobile-cleanup-20261208';
    const state = cachedState;
    if (!state) throw new Error('Preview cleanup cannot run before the persistent state is loaded.');
    if (isTargetPreviewService) {
      const categoryRedirects: Record<string, string> = {
        'cat-pharmacy-ac4a': 'cat-pharmacy',
        'cat-isp-2026': 'cat-internet',
        'cat-resturent-8fec': 'cat-food',
        'cat-laundry-shop-19da': 'cat-laundry',
        'cat-laundry-shop': 'cat-laundry',
        'cat-taolors-b243': 'cat-tailoring',
        // This legacy ID was incorrectly named Pet Service but its saved label is Hospital.
        'cat-pet-service-4a83': 'cat-healthcare',
      };
      const targetCategoryIds = [...new Set(Object.values(categoryRedirects))];
      const missingTargets = targetCategoryIds.filter((id) => !state.categories.some((category) => category.id === id));
      if (missingTargets.length > 0) {
        throw new Error(`Preview category cleanup aborted; canonical categories are missing: ${missingTargets.join(', ')}`);
      }

      const isBangladeshMobile = (value: unknown): value is string => {
        if (typeof value !== 'string') return false;
        const digits = value.replace(/\D/g, '');
        return /^(?:01[3-9]\d{8}|8801[3-9]\d{8})$/.test(digits);
      };
      const findProviderMobile = (provider: ProviderProfile): string | undefined =>
        [provider.phoneNormalized, provider.altPhone, ...(Array.isArray(provider.phoneNumbers) ? provider.phoneNumbers : [])]
          .find(isBangladeshMobile);
      const providersById = new Map(state.providers.map((provider) => [provider.id, provider]));
      let candidatePhoneBackfills = 0;
      const candidates = Array.isArray(state.providerCandidates) ? state.providerCandidates : [];
      const candidatesWithPhoneBackfill = candidates.map((candidate) => {
        if (isBangladeshMobile(candidate.phone)) return candidate;
        const linkedProvider = candidate.publishedProviderId ? providersById.get(candidate.publishedProviderId) : undefined;
        const mobile = linkedProvider ? findProviderMobile(linkedProvider) : undefined;
        if (!mobile) return candidate;
        candidatePhoneBackfills += 1;
        return { ...candidate, phone: mobile };
      });
      const retainedCandidates = candidatesWithPhoneBackfill.filter((candidate) => isBangladeshMobile(candidate.phone));
      const removedCandidateIds = new Set(candidatesWithPhoneBackfill
        .filter((candidate) => !isBangladeshMobile(candidate.phone))
        .map((candidate) => candidate.id));

      const providersWithoutMobile = state.providers.filter((provider) => !findProviderMobile(provider));
      const providersWithoutMobileIds = new Set(providersWithoutMobile.map((provider) => provider.id));
      const providersWithHistory = new Set([
        ...state.bookings.map((booking) => booking.providerId),
        ...state.reviews.map((review) => review.providerId),
      ].filter((id): id is string => typeof id === 'string' && id.length > 0));
      const blockedProviderDeletes = [...providersWithoutMobileIds].filter((id) => providersWithHistory.has(id));
      if (blockedProviderDeletes.length > 0) {
        throw new Error(`Preview cleanup aborted: ${blockedProviderDeletes.length} no-mobile provider profile(s) have booking/review history and need manual preservation.`);
      }

      const remapCategoryIds = (ids: string[] | undefined): string[] =>
        [...new Set((Array.isArray(ids) ? ids : []).map((id) => categoryRedirects[id] || id))];
      let providerCategoryUpdates = 0;
      for (const provider of state.providers) {
        const nextIds = remapCategoryIds(provider.categoryIds);
        if (JSON.stringify(nextIds) !== JSON.stringify(provider.categoryIds)) {
          provider.categoryIds = nextIds;
          provider.updatedAt = new Date().toISOString();
          providerCategoryUpdates += 1;
        }
      }
      let candidateCategoryUpdates = 0;
      const categoryLabelRedirects: Record<string, string> = {
        'ইন্টারনেট ও ব্রডব্যান্ড সেবা': 'ইন্টারনেট ও ব্রডব্যান্ড',
        'ফার্মেসী': 'ফার্মেসি ও মেডিসিন',
        'রেস্টুরেন্ট': 'খাবার ও রেস্টুরেন্ট',
        'লন্ড্রি দোকান': 'লন্ড্রি ও ড্রাই ক্লিনিং',
        'টেইলার্স': 'দর্জি ও পোশাক',
        'হাসপাতাল': 'হাসপাতাল ও ক্লিনিক',
      };
      for (const candidate of retainedCandidates) {
        const nextIds = remapCategoryIds(candidate.categoryIds);
        let changed = JSON.stringify(nextIds) !== JSON.stringify(candidate.categoryIds);
        candidate.categoryIds = nextIds;
        const canonicalLabel = categoryLabelRedirects[candidate.categoryLabel];
        if (canonicalLabel && canonicalLabel !== candidate.categoryLabel) {
          candidate.categoryLabel = canonicalLabel;
          changed = true;
        }
        if (changed) candidateCategoryUpdates += 1;
      }
      let serviceCategoryUpdates = 0;
      for (const service of state.services) {
        const canonicalId = categoryRedirects[service.categoryId];
        if (canonicalId) {
          service.categoryId = canonicalId;
          serviceCategoryUpdates += 1;
        }
      }
      let archivedCategoryCount = 0;
      let categoryParentUpdates = 0;
      for (const category of state.categories) {
        if (categoryRedirects[category.id] && category.status !== 'archived') {
          category.status = 'archived';
          archivedCategoryCount += 1;
        }
        if (category.parentId && categoryRedirects[category.parentId]) {
          category.parentId = categoryRedirects[category.parentId];
          categoryParentUpdates += 1;
        }
      }

      const removedProviderIds = new Set(providersWithoutMobileIds);
      for (const user of state.users) {
        if (Array.isArray(user.savedProviderIds)) {
          user.savedProviderIds = user.savedProviderIds.filter((id) => !removedProviderIds.has(id));
        }
      }

      const hasCleanupChanges =
        removedProviderIds.size > 0 ||
        removedCandidateIds.size > 0 ||
        candidatePhoneBackfills > 0 ||
        providerCategoryUpdates > 0 ||
        candidateCategoryUpdates > 0 ||
        serviceCategoryUpdates > 0 ||
        archivedCategoryCount > 0 ||
        categoryParentUpdates > 0;
      if (hasCleanupChanges) {
        // Persist a full rollback point before changing any Preview records.
        await flushPersistentStore();
        await sql`INSERT INTO public.app_state_backups (state, revision, backup_reason)
          SELECT state, revision, 'pre-preview-category-mobile-cleanup-2026-12-08'
          FROM public.app_state WHERE id = 1`;

        state.providers = state.providers.filter((provider) => !removedProviderIds.has(provider.id));
        state.providerCandidates = retainedCandidates;
        if (!Array.isArray(state.auditLogs)) state.auditLogs = [];
        const auditId = state.auditLogs.some((entry) => entry.id === cleanupMigrationId)
          ? `${cleanupMigrationId}-${Date.now()}`
          : cleanupMigrationId;
        state.auditLogs.unshift({
          id: auditId,
          timestamp: new Date().toISOString(),
          actorId: 'system',
          actorName: 'System Migration',
          actorRole: 'super_admin',
          action: 'PREVIEW_CATEGORY_AND_MOBILE_DATA_CLEANUP',
          entity: 'database',
          entityId: 'preview',
          summary: `Archived ${archivedCategoryCount} duplicate categories; remapped ${providerCategoryUpdates} provider and ${candidateCategoryUpdates} candidate category assignments; removed ${removedProviderIds.size} provider and ${removedCandidateIds.size} candidate records without a Bangladesh mobile number; backfilled ${candidatePhoneBackfills} linked candidate contact(s).`,
        });
        state.auditLogs = state.auditLogs.slice(0, 500);
        persistDb();
        await flushPersistentStore();
        console.log(`Preview category/mobile cleanup complete: archived ${archivedCategoryCount} categories, removed ${removedProviderIds.size} providers and ${removedCandidateIds.size} candidates, backfilled ${candidatePhoneBackfills} candidate phones.`);
      } else {
        console.log('Preview category/mobile cleanup verified: no further changes required.');
      }
    } else if (!isTargetPreviewService) {
      console.log('Preview-only category/mobile cleanup skipped outside the SEBA Preview service.');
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
  if (lastPersistenceError) throw new Error(lastPersistenceError);
}

export function getPersistenceStatus(): { backend: 'neon' | 'file'; revision: number; lastError: string | null } {
  return { backend: databaseUrl ? 'neon' : 'file', revision: persistenceRevision, lastError: lastPersistenceError };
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
      if (!parsed.sessions || typeof parsed.sessions !== 'object' || Array.isArray(parsed.sessions)) parsed.sessions = {};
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
  if (!nextState || !Array.isArray(nextState.users) || !Array.isArray(nextState.locations) || !Array.isArray(nextState.providers) || !Array.isArray(nextState.bookings) || !nextState.sessions || typeof nextState.sessions !== 'object' || Array.isArray(nextState.sessions) || !nextState.systemConfig || typeof nextState.systemConfig !== 'object' || Array.isArray(nextState.systemConfig)) throw new Error('Backup file has an invalid database structure.');
  cachedState = nextState;
  persistDb();
}

export function persistDb(): void {
  if (!cachedState) return;
  if (databaseUrl) {
    // PostgreSQL is the source of truth in Preview; avoid an additional large local
    // JSON serialization and coalesce rapid updates into one latest-state write.
    persistenceDirty = true;
    schedulePersistentFlush();
    return;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(cachedState, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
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
