import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import {
  calculateDistanceKm,
  calculateProviderRatingStats,
  calculateQuotationTotal,
  canTransitionBookingStatus,
  computeAdminAnalytics,
  formatLocationResult,
  isAdminRole,
  isBookingVersionCurrent,
  hasBookingSlotConflict,
  isProviderInLocationScope,
  matchesServiceLocationFilter,
  normalizeBdPhone,
  normalizeSearchText,
  searchLocations,
  validateReviewSubmission,
} from './src/lib/domain';
import type {
  Booking,
  BookingStatus,
  LocationType,
  NoticeItem,
  NoticePriority,
  PasswordResetRequest,
  ProviderProfile,
  ProviderCandidate,
  QuotationLineItem,
  ServiceCategory,
  ServiceLocationType,
  UserRole,
} from './src/lib/types';
import { runGroundedAiAssistant } from './src/server/gemini';
import {
  appendAuditLog,
  checkLoginRateLimit,
  clearLoginFailures,
  getDb,
  hashPassword,
  hashToken,
  isProductionCleanMode,
  persistDb,
  recordLoginFailure,
  sanitizeUser,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
  initializePersistentStore,
  flushPersistentStore,
} from './src/server/store';

dotenv.config();

type RoutingPoint = { lat: number; lng: number };
const roadDistanceCache = new Map<string, number | null>();
let lastRoutingRequestAt = 0;
let routingQueue: Promise<void> = Promise.resolve();

async function getRoadDistances(origin: RoutingPoint, destinations: RoutingPoint[]): Promise<(number | null)[]> {
  const valid = (p: RoutingPoint) => Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
    p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180 && !(p.lat === 0 && p.lng === 0);
  if (!valid(origin)) return destinations.map(() => null);
  const keys = destinations.map((p) => `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}:${p.lat.toFixed(5)},${p.lng.toFixed(5)}`);
  const output: (number | null)[] = destinations.map((_, i) => roadDistanceCache.get(keys[i]) ?? null);
  const missing = destinations.map((p, i) => ({ p, i })).filter(({ p, i }) => valid(p) && !roadDistanceCache.has(keys[i]));
  if (!missing.length) return output;
  // The free FOSSGIS OSRM demo permits at most one request per second.
  const run = async () => {
    const waitMs = Math.max(0, 1100 - (Date.now() - lastRoutingRequestAt));
    if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
    lastRoutingRequestAt = Date.now();
    const coords = [origin, ...missing.map(({ p }) => p)].map((p) => `${p.lng},${p.lat}`).join(';');
    try {
      const endpoint = process.env.ROUTING_API_URL || 'https://routing.openstreetmap.de/routed-car';
      const response = await fetch(`${(endpoint.endsWith('/') ? endpoint.slice(0, -1) : endpoint)}/table/v1/driving/${coords}?sources=0&destinations=${missing.map((_, i) => i + 1).join(';')}&annotations=distance`, {
        headers: { 'User-Agent': 'SebaBondhuCharu-Preview/1.0 (OpenStreetMap OSRM routing)' },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error(`Routing HTTP ${response.status}`);
      const data = await response.json() as { code?: string; distances?: (number | null)[][] };
      if (data.code !== 'Ok' || !Array.isArray(data.distances?.[0])) throw new Error('Invalid routing response');
      missing.forEach(({ i }, index) => {
        const meters = data.distances![0][index];
        const km = typeof meters === 'number' && Number.isFinite(meters) && meters >= 0 ? Math.round((meters / 1000) * 10) / 10 : null;
        roadDistanceCache.set(keys[i], km);
        output[i] = km;
      });
    } catch {
      // Do not cache service/network failures; a later request may succeed.
      missing.forEach(({ i }) => { output[i] = null; });
    }
    if (roadDistanceCache.size > 5000) {
      const oldest = roadDistanceCache.keys().next().value;
      if (oldest) roadDistanceCache.delete(oldest);
    }
  };
  const current = routingQueue.then(run, run);
  routingQueue = current.then(() => undefined, () => undefined);
  await current;
  return output;
}


interface AuthedRequest extends Request {
  authUser?: {
    userId: string;
    role: UserRole;
    sessionId: string;
    fullName: string;
  };
}

function getAuthContext(req: AuthedRequest) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const payload = verifyAccessToken(token);
  if (!payload) return null;
  const db = getDb();
  const session = db.sessions[payload.sessionId];
  if (!session || session.revokedAt || Date.now() > session.expiresAt) return null;
  const user = db.users.find((u) => u.id === payload.userId);
  if (!user || user.accountStatus === 'suspended') return null;
  return {
    userId: user.id,
    role: user.role,
    sessionId: payload.sessionId,
    fullName: user.fullName,
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const ctx = getAuthContext(req);
  if (!ctx) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  req.authUser = ctx;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const ctx = getAuthContext(req);
  if (!ctx) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (!isAdminRole(ctx.role)) {
    return res.status(403).json({ error: 'Admin privileges required.' });
  }
  req.authUser = ctx;
  next();
}

async function createSessionForUser(userId: string, role: UserRole) {
  const db = getDb();
  const sessionId = crypto.randomUUID();
  const refreshToken = crypto.randomBytes(32).toString('hex');
  const accessExp = Date.now() + 1000 * 60 * 60 * 12; // 12h
  const refreshExp = Date.now() + 1000 * 60 * 60 * 24 * 14; // 14d

  db.sessions[sessionId] = {
    userId,
    role,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: refreshExp,
  };
  persistDb();
  await flushPersistentStore();

  const accessToken = signAccessToken({ sessionId, userId, role, exp: accessExp });
  return { accessToken, refreshToken, sessionId, expiresInSec: 43200 };
}

function setRefreshCookie(res: Response, tokens: { sessionId: string; refreshToken: string }) {
  const value = encodeURIComponent(`${tokens.sessionId}.${tokens.refreshToken}`);
  res.cookie('sb_refresh', value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 14 * 24 * 60 * 60 * 1000,
  });
}

function readRefreshCookie(req: Request): { sessionId: string; refreshToken: string } | null {
  const raw = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('sb_refresh='));
  if (!raw) return null;
  try {
    const value = decodeURIComponent(raw.slice('sb_refresh='.length));
    const separator = value.indexOf('.');
    if (separator <= 0) return null;
    return { sessionId: value.slice(0, separator), refreshToken: value.slice(separator + 1) };
  } catch {
    return null;
  }
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use((req, res, next) => {
    const sendJson = res.json.bind(res);
    // These auth handlers await createSessionForUser(), which already flushes
    // the session to Neon before returning. Avoid a second identical DB flush
    // on the response path; this removes one serialized database round-trip.
    const sessionPersistedByAuthHandler = new Set([
      '/api/auth/register',
      '/api/auth/login',
      '/api/auth/refresh',
      '/api/auth/setup-creator',
    ]).has(req.path);
    res.json = ((body: unknown) => {
      if (sessionPersistedByAuthHandler) {
        sendJson(body);
        return res;
      }
      void flushPersistentStore().then(() => sendJson(body)).catch((error) => {
        console.error('PostgreSQL persistence failed before response:', error);
        if (!res.headersSent) res.status(503).send({ error: 'ডেটাবেসে সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।' });
      });
      return res;
    }) as Response['json'];
    next();
  });

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'seba-bondhu-charu' });
  });

  // ---------------------------------------------------------------------------
  // AUTH ROUTES (STRICTLY NO OTP)
  // ---------------------------------------------------------------------------
  app.post('/api/auth/register', async (req, res) => {
    const { fullName, phone, mobileNumbers, password, confirmPassword, role, locationId, acceptedTerms } = req.body || {};

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।' });
    }
    if (!acceptedTerms) {
      return res.status(400).json({ error: 'অনুগ্রহ করে শর্তাবলী ও নীতিমালা গ্রহণ করুন।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।' });
    }

    // Never allow self-registering as admin or super_admin
    const allowedSelfRoles: UserRole[] = ['customer', 'provider', 'shop_owner'];
    const requestedRole: UserRole = allowedSelfRoles.includes(role) ? role : 'customer';

    const db = getDb();
    if (mobileNumbers !== undefined && (!Array.isArray(mobileNumbers) || mobileNumbers.length > 4)) {
      return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
    }
    const normalizedAdditionalPhones: string[] = [];
    for (const raw of Array.isArray(mobileNumbers) ? mobileNumbers : []) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const parsed = normalizeBdPhone(raw);
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      const value = parsed.normalized;
      if (value === phoneRes.normalized || normalizedAdditionalPhones.includes(value)) {
        return res.status(409).json({ error: 'একই অ্যাকাউন্টে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
      }
      const usedByUser = db.users.some((u) => u.phoneNormalized === value || (u.mobileNumbers || []).includes(value));
      const usedByProvider = db.providers.some((p) => p.phoneNormalized === value || (p.additionalPhones || []).includes(value));
      if (usedByUser || usedByProvider) return res.status(409).json({ error: 'এই বিকল্প মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।' });
      normalizedAdditionalPhones.push(value);
    }
    const requestedLocationId = typeof locationId === 'string' && locationId.trim() ? locationId.trim() : null;
    const registrationLocation = requestedLocationId
      ? db.locations.find((l) => l.id === requestedLocationId) || null
      : null;
    if ((requestedRole === 'provider' || requestedRole === 'shop_owner') && !registrationLocation) {
      return res.status(400).json({
        error: 'সেবা প্রদানকারী/দোকান অ্যাকাউন্টের জন্য সঠিক সেবা-এলাকা নির্বাচন করুন। অনুমানভিত্তিক লোকেশন ব্যবহার করা হবে না।',
      });
    }
    if (requestedLocationId && !registrationLocation) {
      return res.status(400).json({ error: 'নির্বাচিত এলাকা পাওয়া যায়নি। অনুগ্রহ করে আবার নির্বাচন করুন।' });
    }
    const primaryNormalizedPhone = phoneRes.normalized as string;
    const existing = db.users.find((u) => u.phoneNormalized === primaryNormalizedPhone || (u.mobileNumbers || []).includes(primaryNormalizedPhone)) || db.providers.find((p) => p.phoneNormalized === primaryNormalizedPhone || (p.additionalPhones || []).includes(primaryNormalizedPhone));
    if (existing) {
      return res.status(409).json({
        error:
          'এই মোবাইল নম্বরে ইতোমধ্যে একটি অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন অথবা পাসওয়ার্ড রিকভারির জন্য অ্যাডমিন সহায়তা অনুরোধ করুন।',
      });
    }

    const now = new Date().toISOString();
    const newUserId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const userRecord = {
      id: newUserId,
      fullName: fullName.trim(),
      phoneNormalized: phoneRes.normalized,
      mobileNumbers: normalizedAdditionalPhones,
      passwordHash: hashPassword(password),
      role: requestedRole,
      phoneVerificationStatus: 'unverified' as const,
      accountStatus: 'active' as const,
      locationId: requestedLocationId,
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(userRecord);

    // If registering as provider/shop_owner, create initial pending_review profile
    if (requestedRole === 'provider' || requestedRole === 'shop_owner') {
      const loc = registrationLocation!;
      const newProv: ProviderProfile = {
        id: `prv-${crypto.randomUUID()}`,
        userId: newUserId,
        entityKind: requestedRole === 'shop_owner' ? 'shop' : 'worker',
        displayName: userRecord.fullName,
        shopName: requestedRole === 'shop_owner' ? userRecord.fullName : undefined,
        phoneNormalized: userRecord.phoneNormalized,
        additionalPhones: normalizedAdditionalPhones,
        bioBn: 'নতুন নিবন্ধিত প্রোভাইডার প্রোফাইল — অনুগ্রহ করে দক্ষতা ও সেবার এলাকা আপডেট করুন।',
        bioEn: 'Newly registered provider profile.',
        categoryIds: ['cat-other'],
        skills: [],
        experienceYears: 1,
        serviceMode: requestedRole === 'shop_owner' ? 'shop' : 'home',
        divisionId: loc.divisionId || '',
        districtId: loc.districtId || '',
        upazilaId: loc?.upazilaId || null,
        policeStationId: loc?.type === 'police_station' ? loc.id : null,
        unionOrAreaId: loc?.type === 'union' ? loc.id : null,
        addressBn: loc.nameBn,
        addressEn: loc.nameEn,
        lat: Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lat : Number.NaN,
        lng: Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lng : Number.NaN,
        coordinateAccuracy:
          Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0)
            ? 'area'
            : 'unknown',
        serviceAreaIds: [loc.id],
        maxTravelRadiusKm: requestedRole === 'shop_owner' ? 0 : 10,
        travelFeeBase: requestedRole === 'shop_owner' ? 0 : 100,
        travelFeePolicy: 'আলোচনা সাপেক্ষে',
        baseRate: 400,
        quotationPolicy: 'কাজের ধরন অনুযায়ী কোটেশন',
        openingHours: 'সকাল ৯:০০ – রাত ৮:০০',
        appointmentRequired: false,
        availableNow: true,
        workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
        verificationStatus: 'pending_review',
        source: 'self_registered',
        ratingAvg: 0,
        reviewCount: 0,
        completedJobs: 0,
        createdAt: now,
        updatedAt: now,
      };
      db.providers.push(newProv);
    }

    persistDb();
    const tokens = await createSessionForUser(userRecord.id, userRecord.role);
    setRefreshCookie(res, tokens);
    res.status(201).json({
      user: sanitizeUser(userRecord),
      ...tokens,
    });
  });

  app.post('/api/auth/login', async (req, res) => {
    const { phone, password } = req.body || {};
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    if (!password || typeof password !== 'string') {
      return res.status(400).json({ error: 'পাসওয়ার্ড প্রদান করুন।' });
    }

    const rate = checkLoginRateLimit(phoneRes.normalized);
    if (!rate.allowed) {
      return res.status(429).json({
        error: `অতিরিক্ত ভুল প্রচেষ্টার কারণে ${rate.retryAfterSec} সেকেন্ড পর আবার চেষ্টা করুন।`,
      });
    }

    const db = getDb();
    const user = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      recordLoginFailure(phoneRes.normalized);
      return res.status(401).json({ error: 'মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।' });
    }

    if (user.accountStatus === 'suspended') {
      return res.status(403).json({ error: 'এই অ্যাকাউন্টটি সাময়িকভাবে স্থগিত রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।' });
    }

    clearLoginFailures(phoneRes.normalized);
    appendAuditLog({ actorId: user.id, actorName: user.fullName, actorRole: user.role, action: 'AUTH_LOGIN_SUCCESS', entity: 'session', entityId: user.id, summary: `Successful login for ${user.fullName} (${user.role})` });
    const tokens = await createSessionForUser(user.id, user.role);
    setRefreshCookie(res, tokens);
    res.json({
      user: sanitizeUser(user),
      ...tokens,
    });
  });

  app.post('/api/auth/refresh', async (req, res) => {
    const cookieTokens = readRefreshCookie(req);
    const sessionId = cookieTokens?.sessionId || req.body?.sessionId;
    const refreshToken = cookieTokens?.refreshToken || req.body?.refreshToken;
    if (!sessionId || !refreshToken) {
      return res.status(401).json({ error: 'Refresh session missing. Please sign in again.' });
    }
    const db = getDb();
    const existingSession = db.sessions[String(sessionId)];
    if (
      !existingSession ||
      existingSession.revokedAt ||
      Date.now() > existingSession.expiresAt ||
      existingSession.refreshTokenHash !== hashToken(String(refreshToken))
    ) {
      return res.status(401).json({ error: 'Refresh session expired or invalid.' });
    }
    const user = db.users.find((u) => u.id === existingSession.userId);
    if (!user || user.accountStatus === 'suspended') {
      return res.status(403).json({ error: 'Account inactive.' });
    }
    // Rotate token
    existingSession.revokedAt = Date.now();
    const nextTokens = await createSessionForUser(user.id, user.role);
    setRefreshCookie(res, nextTokens);
    res.json({ user: sanitizeUser(user), ...nextTokens });
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const session = req.authUser ? db.sessions[req.authUser.sessionId] : null;
    if (session) {
      session.revokedAt = Date.now();
      persistDb();
    }
    if (req.authUser) appendAuditLog({ actorId: req.authUser.userId, actorName: req.authUser.fullName, actorRole: req.authUser.role, action: 'AUTH_LOGOUT', entity: 'session', entityId: req.authUser.sessionId, summary: `Logout by ${req.authUser.fullName} (${req.authUser.role})` });
    await flushPersistentStore();
    res.clearCookie('sb_refresh', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/auth',
    });
    res.json({ ok: true });
  });

  app.get('/api/auth/creator-setup-status', (_req, res) => {
    const db = getDb();
    const hasConfiguredSetupCode = Boolean(process.env.ADMIN_SETUP_CODE?.trim());
    const canClaimInitialCreator = !hasConfiguredSetupCode && !db.creatorSetupClaimed;
    res.json({
      canClaimInitialCreator,
      requiresSetupCode: hasConfiguredSetupCode,
      creatorSetupClaimed: Boolean(db.creatorSetupClaimed),
      demoMode: !isProductionCleanMode(),
    });
  });

  app.post('/api/auth/setup-creator', async (req, res) => {
    const { fullName, phone, mobileNumbers, email, password, confirmPassword, setupCode } = req.body || {};

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।' });
    }

    const db = getDb();
    if (mobileNumbers !== undefined && (!Array.isArray(mobileNumbers) || mobileNumbers.length > 4)) {
      return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
    }
    const normalizedAdditionalPhones: string[] = [];
    for (const raw of Array.isArray(mobileNumbers) ? mobileNumbers : []) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const parsed = normalizeBdPhone(raw);
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      const value = parsed.normalized;
      if (value === phoneRes.normalized || normalizedAdditionalPhones.includes(value)) {
        return res.status(409).json({ error: 'একই অ্যাকাউন্টে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
      }
      const usedByUser = db.users.some((u) => u.phoneNormalized === value || (u.mobileNumbers || []).includes(value));
      const usedByProvider = db.providers.some((p) => p.phoneNormalized === value || (p.additionalPhones || []).includes(value));
      if (usedByUser || usedByProvider) return res.status(409).json({ error: 'এই বিকল্প মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।' });
      normalizedAdditionalPhones.push(value);
    }
    const configuredCode = process.env.ADMIN_SETUP_CODE?.trim() || '';

    if (configuredCode) {
      const provided = String(setupCode || '').trim();
      const expectedBuf = crypto.createHash('sha256').update(configuredCode).digest();
      const providedBuf = crypto.createHash('sha256').update(provided).digest();
      if (!provided || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
        return res.status(403).json({
          error: 'সঠিক ADMIN_SETUP_CODE প্রদান করুন। (Settings -> Secrets থেকে কোড যাচাই করুন)',
        });
      }
    } else if (db.creatorSetupClaimed) {
      return res.status(403).json({
        error:
          'প্রাথমিক ক্রিয়েটর অ্যাকাউন্ট ইতোমধ্যে তৈরি হয়েছে। নতুন অ্যাডমিন তৈরি করতে বর্তমান Super Admin প্যানেল ব্যবহার করুন অথবা Secrets-এ ADMIN_SETUP_CODE সেট করুন।',
      });
    }

    const primaryNormalizedPhone = phoneRes.normalized as string;
    const existing = db.users.find((u) => u.phoneNormalized === primaryNormalizedPhone || (u.mobileNumbers || []).includes(primaryNormalizedPhone)) || db.providers.find((p) => p.phoneNormalized === primaryNormalizedPhone || (p.additionalPhones || []).includes(primaryNormalizedPhone));
    if (existing) {
      return res.status(409).json({
        error: 'এই মোবাইল নম্বরে ইতোমধ্যে একটি অ্যাকাউন্ট আছে। অন্য নম্বর দিন অথবা অ্যাডমিন লগইন ব্যবহার করুন।',
      });
    }

    const now = new Date().toISOString();
    const newUserId = `usr-creator-${crypto.randomUUID().slice(0, 6)}`;
    const creatorRecord = {
      id: newUserId,
      fullName: fullName.trim(),
      phoneNormalized: phoneRes.normalized,
      mobileNumbers: normalizedAdditionalPhones,
      email: typeof email === 'string' && email.trim() ? email.trim().slice(0, 120) : undefined,
      passwordHash: hashPassword(password),
      role: 'super_admin' as const,
      phoneVerificationStatus: 'admin_verified' as const,
      accountStatus: 'active' as const,
      locationId: null,
      savedProviderIds: [],
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(creatorRecord);
    if (!configuredCode) {
      db.creatorSetupClaimed = true;
    }

    appendAuditLog({
      actorId: creatorRecord.id,
      actorName: creatorRecord.fullName,
      actorRole: creatorRecord.role,
      action: 'ADMIN_CREATOR_CREATED',
      entity: 'user',
      entityId: creatorRecord.id,
      summary: `Creator/Super Admin account created (${creatorRecord.phoneNormalized})`,
    });

    const tokens = await createSessionForUser(creatorRecord.id, creatorRecord.role);
    setRefreshCookie(res, tokens);
    res.status(201).json({
      user: sanitizeUser(creatorRecord),
      ...tokens,
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const providerProfile = db.providers.find((p) => p.userId === user.id) || null;
    res.json({ user: sanitizeUser(user), providerProfile });
  });

  app.put('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const { fullName, email, locationId, mobileNumbers } = req.body || {};
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      user.fullName = fullName.trim().slice(0, 100);
    }
    if (typeof email === 'string') {
      user.email = email.trim() ? email.trim().slice(0, 120) : undefined;
    }
    if (locationId === null || typeof locationId === 'string') {
      user.locationId = locationId || null;
    }
    if (mobileNumbers !== undefined) {
      if (!Array.isArray(mobileNumbers) || mobileNumbers.length > 4) {
        return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
      }
      const normalized: string[] = [];
      for (const raw of mobileNumbers) {
        if (typeof raw !== 'string' || !raw.trim()) continue;
        const parsed = normalizeBdPhone(raw);
        if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
        const normalizedPhone = parsed.normalized!;
        if (normalizedPhone === user.phoneNormalized || normalized.includes(normalizedPhone)) {
          return res.status(409).json({ error: 'একই অ্যাকাউন্টে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
        }
        const usedByUser = db.users.some((other) => other.id !== user.id && (other.phoneNormalized === normalizedPhone || (other.mobileNumbers || []).includes(normalizedPhone)));
        const usedByProvider = db.providers.some((provider) => provider.userId !== user.id && (provider.phoneNormalized === normalizedPhone || (provider.additionalPhones || []).includes(normalizedPhone)));
        if (usedByUser || usedByProvider) return res.status(409).json({ error: `এই মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে: ${normalizedPhone}` });
        normalized.push(normalizedPhone);
      }
      user.mobileNumbers = normalized;
    }
    user.updatedAt = new Date().toISOString();
    persistDb();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/favorites/:providerId', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const providerId = String(req.params.providerId || '');
    const exists = db.providers.some((p) => p.id === providerId);
    if (!exists) return res.status(404).json({ error: 'Provider not found.' });

    const current = Array.isArray(user.savedProviderIds) ? user.savedProviderIds : [];
    const next = current.includes(providerId)
      ? current.filter((id) => id !== providerId)
      : [...current, providerId];
    user.savedProviderIds = next;
    user.updatedAt = new Date().toISOString();
    persistDb();
    res.json({ savedProviderIds: next, user: sanitizeUser(user) });
  });

  // OTP-free recovery codes: plaintext is returned once; only SHA-256 hashes are persisted.
  app.post('/api/auth/recovery-codes/generate', requireAuth, async (req: AuthedRequest, res) => {
    const { currentPassword } = req.body || {};
    const db = getDb();
    const user = db.users.find((item) => item.id === req.authUser?.userId);
    if (!user || typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.passwordHash)) {
      return res.status(403).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    const codes = Array.from({ length: 10 }, () => {
      const raw = crypto.randomBytes(16).toString('hex').toUpperCase();
      return raw.match(/.{1,4}/g)!.join('-');
    });
    if (!Array.isArray(db.recoveryCodes)) db.recoveryCodes = [];
    const now = new Date().toISOString();
    for (const item of db.recoveryCodes) if (item.userId === user.id && !item.usedAt && !item.revokedAt) item.revokedAt = now;
    for (const code of codes) {
      const salt = crypto.randomBytes(16).toString('hex');
      db.recoveryCodes.push({ id: crypto.randomUUID(), userId: user.id, salt, codeHash: hashToken(salt + code.replace(/-/g, '')), createdAt: now });
    }
    appendAuditLog({ actorId: user.id, actorName: user.fullName, actorRole: user.role, action: 'RECOVERY_CODES_ROTATED', entity: 'user_security', entityId: user.id, summary: 'Generated a new set of 10 one-time recovery codes; prior unused codes were revoked.' });
    await flushPersistentStore();
    res.json({ ok: true, codes, warning: 'এই কোডগুলো একবারই দেখানো হচ্ছে। নিরাপদে অফলাইনে সংরক্ষণ করুন।' });
  });

  app.get('/api/auth/recovery-codes/status', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const codes = Array.isArray(db.recoveryCodes) ? db.recoveryCodes : [];
    res.json({ unusedCount: codes.filter((item) => item.userId === req.authUser!.userId && !item.usedAt && !item.revokedAt).length });
  });

  app.post('/api/auth/password-reset/by-code', async (req, res) => {
    const phoneRes = normalizeBdPhone(String(req.body?.phone || ''));
    const code = typeof req.body?.code === 'string' ? req.body.code.replace(/[^a-f0-9]/gi, '').toUpperCase() : '';
    const newPassword = req.body?.newPassword;
    if (!phoneRes.valid || !phoneRes.normalized || code.length !== 32 || typeof newPassword !== 'string' || newPassword.length < 10) {
      return res.status(400).json({ error: 'মোবাইল, বৈধ Recovery Code এবং কমপক্ষে ১০ অক্ষরের নতুন পাসওয়ার্ড দিন।' });
    }
    const rate = checkLoginRateLimit(phoneRes.normalized);
    if (!rate.allowed) return res.status(429).json({ error: 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' });
    const db = getDb();
    const user = db.users.find((item) => item.phoneNormalized === phoneRes.normalized);
    const record = user && Array.isArray(db.recoveryCodes)
      ? db.recoveryCodes.find((item) => item.userId === user.id && item.codeHash === hashToken(item.salt + code) && !item.usedAt && !item.revokedAt)
      : undefined;
    if (!user || !record) {
      recordLoginFailure(phoneRes.normalized);
      return res.status(400).json({ error: 'Recovery Code বা তথ্য সঠিক নয়, অথবা কোডটি ইতোমধ্যে ব্যবহৃত হয়েছে।' });
    }
    clearLoginFailures(phoneRes.normalized);
    // Consume synchronously before changing credentials; one code can never be reused.
    record.usedAt = new Date().toISOString();
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    user.updatedAt = new Date().toISOString();
    for (const session of Object.values(db.sessions)) if (session.userId === user.id && !session.revokedAt) session.revokedAt = Date.now();
    appendAuditLog({ actorId: user.id, actorName: user.fullName, actorRole: user.role, action: 'PASSWORD_RESET_BY_RECOVERY_CODE', entity: 'user_security', entityId: user.id, summary: 'Password reset with a single-use recovery code; all active sessions revoked.' });
    await flushPersistentStore();
    res.json({ ok: true, message: 'পাসওয়ার্ড পরিবর্তন হয়েছে। নতুন পাসওয়ার্ড দিয়ে আবার লগইন করুন।' });
  });

  // Human-assisted recovery request. Public response is deliberately generic.
  app.post('/api/auth/password-reset/request', (req, res) => {
    const { phone, reason } = req.body || {};
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const db = getDb();
    const user = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
    if (user) {
      const recent = db.passwordResetRequests.filter((item) => item.userId === user.id && Date.now() - new Date(item.createdAt).getTime() < 60 * 60 * 1000);
      if (recent.length < 3) {
        const resetReq: PasswordResetRequest = {
          id: `pwr-${crypto.randomUUID().slice(0, 8)}`,
          userId: user.id,
          phoneNormalized: user.phoneNormalized,
          fullName: user.fullName,
          reason: String(reason || 'পাসওয়ার্ড ভুলে গেছেন — সহায়তার অনুরোধ').slice(0, 300),
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        db.passwordResetRequests.unshift(resetReq);
        appendAuditLog({ actorId: 'system', actorName: 'System', actorRole: 'customer', action: 'PASSWORD_RECOVERY_REQUESTED', entity: 'password_recovery', entityId: resetReq.id, summary: 'A human-assisted password recovery request was submitted.' });
        persistDb();
      }
    }
    res.json({ ok: true, message: 'আপনার অনুরোধ গ্রহণ করা হলে যাচাইয়ের পর সহায়তা করা হবে। অ্যাকাউন্টের তথ্য প্রকাশ করা হবে না।' });
  });

  app.post('/api/auth/password-reset/complete', requireAuth, (req: AuthedRequest, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (!currentPassword || !verifyPassword(String(currentPassword), user.passwordHash)) {
      return res.status(403).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    user.updatedAt = new Date().toISOString();
    persistDb();
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // BANGLADESH LOCATIONS (Thana vs Upazila separation, Bangla/English search)
  // ---------------------------------------------------------------------------
  app.get('/api/locations/search', (req, res) => {
    const q = String(req.query.q || '');
    const type = req.query.type ? (String(req.query.type) as LocationType) : undefined;
    const types = req.query.types ? String(req.query.types).split(',').filter(Boolean) as LocationType[] : undefined;
    const districtId = req.query.district_id ? String(req.query.district_id) : undefined;
    const upazilaId = req.query.upazila_id ? String(req.query.upazila_id) : undefined;
    const parentId = req.query.parent_id ? String(req.query.parent_id) : undefined;

    const db = getDb();
    const results = searchLocations(db.locations, q, {
      type,
      types,
      districtId,
      upazilaId,
      parentId,
    });
    res.json({ results });
  });

  app.get('/api/locations/divisions', (_req, res) => {
    const db = getDb();
    res.json({ items: db.locations.filter((l) => l.type === 'division' && l.status === 'active') });
  });

  app.get('/api/locations/districts', (req, res) => {
    const db = getDb();
    const divisionId = req.query.division_id ? String(req.query.division_id) : undefined;
    res.json({
      items: db.locations.filter(
        (l) => l.type === 'district' && l.status === 'active' && (!divisionId || l.divisionId === divisionId)
      ),
    });
  });

  app.get('/api/locations/upazilas', (req, res) => {
    const db = getDb();
    const districtId = req.query.district_id ? String(req.query.district_id) : undefined;
    res.json({
      items: db.locations.filter(
        (l) => l.type === 'upazila' && l.status === 'active' && (!districtId || l.districtId === districtId)
      ),
    });
  });

  app.get('/api/locations/police-stations', (req, res) => {
    const db = getDb();
    const districtId = req.query.district_id ? String(req.query.district_id) : undefined;
    res.json({
      items: db.locations.filter(
        (l) => l.type === 'police_station' && l.status === 'active' && (!districtId || l.districtId === districtId)
      ),
    });
  });

  app.get('/api/locations/unions', (req, res) => {
    const db = getDb();
    const upazilaId = req.query.upazila_id ? String(req.query.upazila_id) : undefined;
    res.json({
      items: db.locations.filter(
        (l) => l.type === 'union' && l.status === 'active' && (!upazilaId || l.upazilaId === upazilaId)
      ),
    });
  });

  app.get('/api/locations/hierarchy', (_req, res) => {
    const db = getDb();
    const map = new Map(db.locations.map((l) => [l.id, l]));
    res.json({
      items: db.locations.filter((l) => l.status === 'active').map((l) => formatLocationResult(l, map)),
    });
  });

  // ---------------------------------------------------------------------------
  // DYNAMIC CATEGORIES & SERVICES
  // ---------------------------------------------------------------------------
  app.get('/api/categories', (req, res) => {
    const db = getDb();
    const includeAll = req.query.include_all === '1' && isAdminRole(getAuthContext(req)?.role || 'customer');
    const items = db.categories
      .filter((c) => (includeAll ? true : c.status === 'active'))
      .sort((a, b) => a.sortOrder - b.sortOrder);
    res.json({ items });
  });

  app.get('/api/services', (req, res) => {
    const db = getDb();
    const categoryId = req.query.category_id ? String(req.query.category_id) : undefined;
    const items = db.services.filter(
      (s) => s.status === 'active' && (!categoryId || s.categoryId === categoryId)
    );
    res.json({ items });
  });

  // ---------------------------------------------------------------------------
  // DISCOVERY & PROFILES (Providers & Shops)
  // ---------------------------------------------------------------------------

  app.post('/api/routes/distances', async (req, res) => {
    const origin = req.body?.origin as RoutingPoint | undefined;
    const destinations = Array.isArray(req.body?.destinations) ? req.body.destinations.slice(0, 80) as RoutingPoint[] : [];
    if (!origin || destinations.length === 0) return res.status(400).json({ error: 'Origin and destination coordinates are required.' });
    const distancesKm = await getRoadDistances(origin, destinations);
    res.json({ distancesKm, source: 'OpenStreetMap / OSRM', profile: 'driving' });
  });

  app.get('/api/providers/nearby', (req, res) => {
    const db = getDb();
    const q = normalizeSearchText(String(req.query.q || ''));
    const categoryId = req.query.category_id ? String(req.query.category_id) : '';
    const locationId = req.query.location_id ? String(req.query.location_id) : '';
    const serviceMode = (req.query.service_mode ? String(req.query.service_mode) : 'all') as
      | ServiceLocationType
      | 'all';
    const verifiedOnly = req.query.verified_only === '1';
    const availableNow = req.query.available_now === '1';
    const entityKind = req.query.entity_kind ? String(req.query.entity_kind) : '';
    const minRating = Number(req.query.min_rating || 0);
    const maxPrice = Number(req.query.max_price || 0);
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;
    const radiusKm = req.query.radius_km ? Number(req.query.radius_km) : null;
    const hasAnyCoordinate = req.query.lat !== undefined || req.query.lng !== undefined;
    const hasValidCoordinatePair =
      lat !== null && lng !== null &&
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 &&
      !(lat === 0 && lng === 0);
    if (hasAnyCoordinate && !hasValidCoordinatePair) {
      return res.status(400).json({ error: 'GPS latitude ও longitude সঠিকভাবে দিন; 0,0 গ্রহণযোগ্য নয়।' });
    }

    const selectedLocation = locationId ? db.locations.find((l) => l.id === locationId) || null : null;
    const refLat = lat ?? selectedLocation?.lat ?? null;
    const refLng = lng ?? selectedLocation?.lng ?? null;

    const matchingLocIds = q
      ? new Set(searchLocations(db.locations, q).map((r) => r.location.id))
      : new Set<string>();

    const results = db.providers
      .filter((p) => {
        if (p.verificationStatus !== 'verified') return false;
        if (entityKind && p.entityKind !== entityKind) return false;
        if (verifiedOnly && p.verificationStatus !== 'verified') return false;
        if (availableNow && !p.availableNow) return false;
        if (categoryId && !p.categoryIds.includes(categoryId)) return false;
        if (!matchesServiceLocationFilter(p.serviceMode, serviceMode)) return false;
        if (minRating > 0 && (p.reviewCount === 0 || p.ratingAvg < minRating)) return false;
        if (maxPrice > 0 && p.baseRate > maxPrice) return false;
        if (selectedLocation && !isProviderInLocationScope(p, selectedLocation)) {
          if (refLat !== null && refLng !== null && radiusKm) {
            const dist = calculateDistanceKm(refLat, refLng, p.lat, p.lng);
            if (dist > radiusKm) return false;
          } else {
            return false;
          }
        }
        if (q) {
          const catNames = db.categories
            .filter((c) => p.categoryIds.includes(c.id))
            .map((c) => `${c.nameBn} ${c.nameEn}`)
            .join(' ');
          const haystack = normalizeSearchText(
            `${p.displayName} ${p.shopName || ''} ${p.bioBn} ${p.bioEn} ${p.addressBn} ${p.addressEn} ${p.skills.join(' ')} ${catNames}`
          );
          const locMatch =
            matchingLocIds.has(p.policeStationId || '') ||
            matchingLocIds.has(p.upazilaId || '') ||
            matchingLocIds.has(p.unionOrAreaId || '') ||
            p.serviceAreaIds.some((id) => matchingLocIds.has(id));
          if (!haystack.includes(q) && !locMatch) return false;
        }
        return true;
      })
      .map((p) => {
        const legacyAreaMatch = !p.coordinateAccuracy && Array.isArray(p.serviceAreaIds)
          ? p.serviceAreaIds.map((id) => db.locations.find((location) => location.id === id)).find((location) =>
              Boolean(location && Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
                Math.abs(location.lat - p.lat) < 0.00001 && Math.abs(location.lng - p.lng) < 0.00001)
            )
          : null;
        const coordinateAccuracy = p.coordinateAccuracy || (legacyAreaMatch ? 'area' : 'unknown');
        // Older imported and manually-added profiles may have valid coordinates
        // but no coordinateAccuracy flag. Use their finite non-zero coordinates
        // for radius discovery; keep their precision marked as unknown so the UI
        // can display an approximate distance and the map can avoid false-precision pins.
        const hasDistanceCoordinates =
          Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
          p.lat >= -90 && p.lat <= 90 && p.lng >= -180 && p.lng <= 180 &&
          !(p.lat === 0 && p.lng === 0);
        const distanceKm =
          refLat !== null && refLng !== null && hasDistanceCoordinates
            ? calculateDistanceKm(refLat, refLng, p.lat, p.lng)
            : null;
        const linkedUser = db.users.find((user) => user.id === p.userId);
        return {
          ...p,
          profileImageUrl: p.profileImageUrl || linkedUser?.profileImageUrl || undefined,
          coordinateAccuracy,
          distanceKm,
        };
      })
      .filter((p) => {
        if (radiusKm && refLat !== null && refLng !== null) return p.distanceKm !== null && p.distanceKm <= radiusKm;
        return true;
      })
      .sort((a, b) => {
        if (a.verificationStatus === 'verified' && b.verificationStatus !== 'verified') return -1;
        if (b.verificationStatus === 'verified' && a.verificationStatus !== 'verified') return 1;
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        return b.ratingAvg - a.ratingAvg;
      });

    const publicDirectory = db.providers.filter((p) => p.verificationStatus === 'verified');
    const totals = {
      providers: publicDirectory.filter((p) => p.entityKind === 'worker').length,
      shops: publicDirectory.filter((p) => p.entityKind === 'shop').length,
    };
    const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 30));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    res.json({ items: results.slice(offset, offset + limit), totals, hasMore: offset + limit < results.length, nextOffset: offset + limit, matchingCount: results.length });
  });

  app.get('/api/shops/nearby', (req, res) => {
    const db = getDb();
    const shops = db.providers.filter((p) => p.entityKind === 'shop' && p.verificationStatus === 'verified');
    res.json({ items: shops });
  });

  app.get('/api/providers/mine', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.authUser!.userId;
    const items = db.providers.filter((p) => p.userId === uid || p.submittedByUserId === uid);
    res.json({ items });
  });

  app.post('/api/providers/community', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const {
      entityKind,
      displayName,
      phone,
      additionalPhones,
      categoryIds,
      serviceMode,
      locationId,
      addressBn,
      baseRate,
      travelFeeBase,
      openingHours,
      bioBn,
      skills,
      lat,
      lng,
      profileImageUrl,
    } = req.body || {};

    if (!displayName || typeof displayName !== 'string' || displayName.trim().length < 2) {
      return res.status(400).json({ error: 'কর্মী বা প্রতিষ্ঠানের নাম লিখুন (কমপক্ষে ২ অক্ষর)।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }

    const db = getDb();
    if (additionalPhones !== undefined && (!Array.isArray(additionalPhones) || additionalPhones.length > 4)) {
      return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
    }
    const normalizedAdditionalPhones: string[] = [];
    for (const raw of Array.isArray(additionalPhones) ? additionalPhones : []) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const parsed = normalizeBdPhone(raw);
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      const value = parsed.normalized;
      if (value === phoneRes.normalized || normalizedAdditionalPhones.includes(value)) {
        return res.status(409).json({ error: 'একই প্রোফাইলে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
      }
      const usedByUser = db.users.some((u) => u.phoneNormalized === value || (u.mobileNumbers || []).includes(value));
      const usedByProvider = db.providers.some((p) => p.phoneNormalized === value || (p.additionalPhones || []).includes(value));
      if (usedByUser || usedByProvider) return res.status(409).json({ error: 'এই মোবাইল নম্বরটি অন্য অ্যাকাউন্ট বা প্রোফাইলে ব্যবহৃত হচ্ছে।' });
      normalizedAdditionalPhones.push(value);
    }
    const kind = entityKind === 'shop' ? 'shop' : 'worker';
    const duplicate = db.providers.find(
      (p) => p.phoneNormalized === phoneRes.normalized && p.entityKind === kind
    );
    if (duplicate) {
      return res.status(409).json({
        error: `এই মোবাইল নম্বরে (${phoneRes.normalized}) ইতোমধ্যে '${duplicate.displayName}' যুক্ত রয়েছে।`,
      });
    }

    const loc = locationId ? db.locations.find((l) => l.id === locationId) || null : null;
    if (locationId && !loc) return res.status(400).json({ error: 'নির্বাচিত এলাকা পাওয়া যায়নি।' });
    const hasGps = Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Number(lat) >= -90 && Number(lat) <= 90 && Number(lng) >= -180 && Number(lng) <= 180 && !(Number(lat) === 0 && Number(lng) === 0);
    if ((lat !== undefined || lng !== undefined) && !hasGps) return res.status(400).json({ error: 'GPS latitude ও longitude সঠিকভাবে দিন।' });
    const normalizedMode: ServiceLocationType =
      serviceMode === 'home' || serviceMode === 'shop' || serviceMode === 'both' ? serviceMode : 'both';
    const now = new Date().toISOString();
    const parsedSkills = Array.isArray(skills)
      ? skills.map((s) => String(s).trim()).filter(Boolean)
      : typeof skills === 'string'
        ? skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

    const newProvider: ProviderProfile = {
      id: `prv-${crypto.randomUUID()}`,
      userId: auth.role === 'provider' || auth.role === 'shop_owner' ? auth.userId : 'community-unclaimed',
      submittedByUserId: auth.userId,
      entityKind: kind,
      displayName: displayName.trim().slice(0, 120),
      profileImageUrl: typeof profileImageUrl === 'string' && profileImageUrl.startsWith('data:image/') ? profileImageUrl.slice(0, 1_200_000) : undefined,
      shopName: kind === 'shop' ? displayName.trim().slice(0, 120) : undefined,
      phoneNormalized: phoneRes.normalized,
      additionalPhones: normalizedAdditionalPhones,
      bioBn:
        typeof bioBn === 'string' && bioBn.trim()
          ? bioBn.trim().slice(0, 500)
          : `${auth.fullName} কর্তৃক যুক্ত স্থানীয় ${kind === 'shop' ? 'সেবা প্রতিষ্ঠান' : 'দক্ষ কর্মী'}।`,
      bioEn: 'Community submitted local service provider.',
      categoryIds:
        Array.isArray(categoryIds) && categoryIds.length > 0 ? categoryIds : ['cat-other'],
      skills: parsedSkills,
      experienceYears: 2,
      serviceMode: normalizedMode,
      divisionId: loc?.divisionId || '',
      districtId: loc?.districtId || '',
      upazilaId: loc?.upazilaId || (loc?.type === 'upazila' ? loc.id : null),
      policeStationId: loc?.type === 'police_station' ? loc.id : null,
      unionOrAreaId:
        loc?.type === 'union' || loc?.type === 'ward' || loc?.type === 'village' ? loc.id : null,
      addressBn:
        typeof addressBn === 'string' && addressBn.trim()
          ? addressBn.trim().slice(0, 220)
          : loc?.nameBn || 'বাংলাদেশ',
      addressEn: loc?.nameEn || 'Bangladesh',
      lat: hasGps ? Number(lat) : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lat : Number.NaN,
      lng: hasGps ? Number(lng) : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lng : Number.NaN,
      coordinateAccuracy: hasGps ? 'gps' : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? 'area' : 'unknown',
      serviceAreaIds: loc ? [loc.id] : [],
      maxTravelRadiusKm: normalizedMode === 'shop' ? 0 : 12,
      travelFeeBase: normalizedMode === 'shop' ? 0 : Math.max(0, Number(travelFeeBase) || 100),
      travelFeePolicy: normalizedMode === 'shop' ? 'দোকানে গিয়ে সেবা' : 'এলাকা অনুযায়ী যাতায়াত খরচ',
      baseRate: Math.max(0, Number(baseRate) || 350),
      quotationPolicy: 'কাজের পূর্বে আলোচনা সাপেক্ষে কোটেশন',
      openingHours:
        typeof openingHours === 'string' && openingHours.trim()
          ? openingHours.trim().slice(0, 100)
          : 'সকাল ৯:০০ – রাত ৯:০০',
      appointmentRequired: false,
      availableNow: true,
      workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
      verificationStatus: isAdminRole(auth.role) ? 'verified' : 'pending_review',
      source: 'community_submitted',
      ratingAvg: 0,
      reviewCount: 0,
      completedJobs: 0,
      createdAt: now,
      updatedAt: now,
    };

    db.providers.unshift(newProvider);
    appendAuditLog({
      actorId: auth.userId,
      actorName: auth.fullName,
      actorRole: auth.role,
      action: 'COMMUNITY_PROVIDER_CREATED',
      entity: 'provider_profile',
      entityId: newProvider.id,
      summary: `User (${auth.role}) added ${newProvider.entityKind}: ${newProvider.displayName}`,
    });

    res.status(201).json({ provider: newProvider });
  });

  app.get('/api/providers/:id', (req, res) => {
    const db = getDb();
    const provider = db.providers.find((p) => p.id === req.params.id);
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    const allProviderReviews = db.reviews.filter((r) => r.providerId === provider.id);
    const stats = calculateProviderRatingStats(allProviderReviews);
    const reviews = allProviderReviews
      .filter((r) => r.moderationStatus === 'approved')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const linkedUser = db.users.find((user) => user.id === provider.userId);
    res.json({
      provider: {
        ...provider,
        profileImageUrl: provider.profileImageUrl || linkedUser?.profileImageUrl || undefined,
      },
      reviews,
      ratingDistribution: stats.distribution,
    });
  });

  app.put('/api/providers/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const provider = db.providers.find((p) => p.id === req.params.id);
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    const auth = req.authUser!;
    const canModify =
      provider.userId === auth.userId ||
      provider.submittedByUserId === auth.userId ||
      isAdminRole(auth.role);
    if (!canModify) {
      return res.status(403).json({ error: 'শুধুমাত্র সংযোজনকারী, মালিক বা অ্যাডমিন এই তথ্য এডিট করতে পারবেন।' });
    }
    const {
      entityKind,
      displayName,
      phone,
      bioBn,
      bioEn,
      serviceMode,
      categoryIds,
      skills,
      experienceYears,
      locationId,
      addressBn,
      openingHours,
      baseRate,
      travelFeeBase,
      travelFeePolicy,
      maxTravelRadiusKm,
      availableNow,
      serviceAreaIds,
      lat,
      lng,
      profileImageUrl,
    } = req.body || {};

    if (entityKind === 'worker' || entityKind === 'shop') {
      provider.entityKind = entityKind;
      provider.shopName = entityKind === 'shop' ? (displayName || provider.displayName) : undefined;
    }
    if (typeof displayName === 'string' && displayName.trim()) {
      provider.displayName = displayName.trim().slice(0, 120);
      if (provider.entityKind === 'shop') provider.shopName = provider.displayName;
    }
    if (typeof phone === 'string' && phone.trim()) {
      const phoneRes = normalizeBdPhone(phone);
      if (!phoneRes.valid || !phoneRes.normalized) {
        return res.status(400).json({ error: phoneRes.error });
      }
      provider.phoneNormalized = phoneRes.normalized;
    }
    if (req.body?.additionalPhones !== undefined) {
      if (!Array.isArray(req.body.additionalPhones) || req.body.additionalPhones.length > 4) {
        return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
      }
      const normalized: string[] = [];
      for (const raw of req.body.additionalPhones) {
        if (typeof raw !== 'string' || !raw.trim()) continue;
        const parsed = normalizeBdPhone(raw);
        if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
        const normalizedPhone = parsed.normalized;
        if (normalizedPhone === provider.phoneNormalized || normalized.includes(normalizedPhone)) return res.status(409).json({ error: 'একই প্রোফাইলে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
        const used = db.users.some((u) => u.id !== provider.userId && (u.phoneNormalized === normalizedPhone || (u.mobileNumbers || []).includes(normalizedPhone))) ||
          db.providers.some((p) => p.id !== provider.id && (p.phoneNormalized === normalizedPhone || (p.additionalPhones || []).includes(normalizedPhone)));
        if (used) return res.status(409).json({ error: 'এই মোবাইল নম্বরটি অন্য অ্যাকাউন্ট বা প্রোফাইলে ব্যবহৃত হচ্ছে।' });
        normalized.push(normalizedPhone);
      }
      provider.additionalPhones = normalized;
    }
    if (typeof locationId === 'string' && locationId) {
      const loc = db.locations.find((l) => l.id === locationId);
      if (!loc) return res.status(400).json({ error: 'নির্বাচিত এলাকা পাওয়া যায়নি।' });
      provider.divisionId = loc.divisionId || provider.divisionId;
      provider.districtId = loc.districtId || provider.districtId;
      provider.upazilaId = loc.upazilaId || (loc.type === 'upazila' ? loc.id : null);
      provider.policeStationId = loc.type === 'police_station' ? loc.id : null;
      provider.unionOrAreaId =
        loc.type === 'union' || loc.type === 'ward' || loc.type === 'village' ? loc.id : null;
      provider.lat = Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lat : Number.NaN;
      provider.lng = Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lng : Number.NaN;
      provider.coordinateAccuracy =
        Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0)
          ? 'area'
          : 'unknown';
      if (!provider.serviceAreaIds.includes(loc.id)) {
        provider.serviceAreaIds = [loc.id, ...provider.serviceAreaIds];
      }
    }
    if (lat !== undefined || lng !== undefined) {
      const gpsLat = Number(lat); const gpsLng = Number(lng);
      if (!Number.isFinite(gpsLat) || !Number.isFinite(gpsLng) || gpsLat < -90 || gpsLat > 90 || gpsLng < -180 || gpsLng > 180 || (gpsLat === 0 && gpsLng === 0)) return res.status(400).json({error:'সঠিক GPS latitude ও longitude দিন।'});
      provider.lat = gpsLat; provider.lng = gpsLng; provider.coordinateAccuracy = 'gps';
    }
    if (typeof profileImageUrl === 'string') provider.profileImageUrl = profileImageUrl.startsWith('data:image/') ? profileImageUrl.slice(0, 1_200_000) : undefined;
    if (typeof bioBn === 'string') provider.bioBn = bioBn.slice(0, 500);
    if (typeof bioEn === 'string') provider.bioEn = bioEn.slice(0, 500);
    if (serviceMode === 'home' || serviceMode === 'shop' || serviceMode === 'both') {
      provider.serviceMode = serviceMode;
    }
    if (Array.isArray(categoryIds) && categoryIds.length > 0) provider.categoryIds = categoryIds;
    if (Array.isArray(skills)) provider.skills = skills;
    if (typeof experienceYears === 'number') provider.experienceYears = Math.max(0, experienceYears);
    if (typeof addressBn === 'string' && addressBn.trim()) provider.addressBn = addressBn.trim().slice(0, 220);
    if (typeof openingHours === 'string') provider.openingHours = openingHours.slice(0, 100);
    if (typeof baseRate === 'number') provider.baseRate = Math.max(0, baseRate);
    if (typeof travelFeeBase === 'number') provider.travelFeeBase = Math.max(0, travelFeeBase);
    if (typeof travelFeePolicy === 'string') provider.travelFeePolicy = travelFeePolicy;
    if (typeof maxTravelRadiusKm === 'number') provider.maxTravelRadiusKm = Math.max(0, maxTravelRadiusKm);
    if (typeof availableNow === 'boolean') provider.availableNow = availableNow;
    if (Array.isArray(serviceAreaIds)) provider.serviceAreaIds = serviceAreaIds;

    provider.updatedAt = new Date().toISOString();
    appendAuditLog({
      actorId: auth.userId,
      actorName: auth.fullName,
      actorRole: auth.role,
      action: 'PROVIDER_UPDATED',
      entity: 'provider_profile',
      entityId: provider.id,
      summary: `Updated ${provider.entityKind} ${provider.displayName}`,
    });
    res.json({ provider });
  });

  app.delete('/api/providers/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = db.providers.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Provider not found.' });
    const provider = db.providers[idx];
    const auth = req.authUser!;
    const canDelete =
      provider.userId === auth.userId ||
      provider.submittedByUserId === auth.userId ||
      isAdminRole(auth.role);
    if (!canDelete) {
      return res.status(403).json({ error: 'শুধুমাত্র সংযোজনকারী, মালিক বা অ্যাডমিন এই তথ্য মুছতে পারবেন।' });
    }
    db.providers.splice(idx, 1);
    for (const u of db.users) {
      if (Array.isArray(u.savedProviderIds) && u.savedProviderIds.includes(provider.id)) {
        u.savedProviderIds = u.savedProviderIds.filter((id) => id !== provider.id);
      }
    }
    appendAuditLog({
      actorId: auth.userId,
      actorName: auth.fullName,
      actorRole: auth.role,
      action: 'PROVIDER_DELETED',
      entity: 'provider_profile',
      entityId: provider.id,
      summary: `Removed ${provider.entityKind} ${provider.displayName}`,
    });
    res.json({ ok: true, deletedId: provider.id });
  });

  // ---------------------------------------------------------------------------
  // BOOKINGS, QUOTATIONS, STATUS TRANSITIONS & REVIEWS
  // ---------------------------------------------------------------------------
  app.get('/api/bookings', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const auth = req.authUser!;
    let items = db.bookings;
    if (!isAdminRole(auth.role)) {
      const myProviderIds = new Set(
        db.providers.filter((p) => p.userId === auth.userId).map((p) => p.id)
      );
      items = db.bookings.filter(
        (b) => b.customerId === auth.userId || myProviderIds.has(b.providerId)
      );
    }
    res.json({ items: [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) });
  });

  app.post('/api/bookings', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const {
      providerId,
      categoryId,
      serviceMode,
      requestedLocationId,
      requestedAddress,
      landmark,
      selectedBranchId,
      scheduledDate,
      scheduledTime,
      description,
      customFieldValues,
    } = req.body || {};

    const db = getDb();
    const provider = db.providers.find((p) => p.id === providerId);
    if (!provider) return res.status(404).json({ error: 'Selected provider or shop not found.' });

    // Validate Service Mode compatibility
    if (serviceMode !== 'home' && serviceMode !== 'shop') {
      return res.status(400).json({ error: 'বুকিংয়ের আগে Home অথবা Shop সার্ভিসের ধরন নির্বাচন করুন।' });
    }
    if (provider.serviceMode !== 'both' && provider.serviceMode !== serviceMode) {
      return res.status(400).json({
        error: `এই প্রোভাইডার শুধুমাত্র ${provider.serviceMode === 'home' ? 'হোম' : 'দোকান'} সার্ভিস প্রদান করেন।`,
      });
    }

    const category = db.categories.find((c) => c.id === categoryId);
    if (category?.mandatoryServiceMode && category.mandatoryServiceMode !== serviceMode) {
      return res.status(400).json({
        error: `${category.nameBn} ক্যাটাগরির জন্য ${category.mandatoryServiceMode === 'shop' ? 'দোকান' : 'হোম'} সার্ভিস বাধ্যতামূলক।`,
      });
    }

    if (serviceMode === 'home' && (!requestedAddress || String(requestedAddress).trim().length < 5)) {
      return res.status(400).json({ error: 'হোম সার্ভিসের জন্য বিস্তারিত ঠিকানা লিখুন।' });
    }
    if (!scheduledDate || !scheduledTime) {
      return res.status(400).json({ error: 'তারিখ ও সময় নির্ধারণ করুন।' });
    }

    if (hasBookingSlotConflict(db.bookings, {
      providerId: provider.id,
      scheduledDate: String(scheduledDate),
      scheduledTime: String(scheduledTime),
      serviceMode,
      selectedBranchId: typeof selectedBranchId === 'string' ? selectedBranchId : undefined,
    })) {
      return res.status(409).json({ error: 'এই প্রোভাইডারের নির্বাচিত সময়টি ইতোমধ্যে বুকিংয়ের জন্য সংরক্ষিত। অনুগ্রহ করে অন্য সময় নির্বাচন করুন।' });
    }
    if (!description || String(description).trim().length < 5) {
      return res.status(400).json({ error: 'কাজের সংক্ষিপ্ত বিবরণ লিখুন।' });
    }

    const now = new Date().toISOString();
    const booking: Booking = {
      id: `bk-${crypto.randomUUID().slice(0, 6)}`,
      customerId: auth.userId,
      customerName: auth.fullName,
      providerId: provider.id,
      providerName: provider.displayName,
      categoryId: category?.id || provider.categoryIds[0],
      serviceMode,
      requestedLocationId: requestedLocationId || null,
      requestedAddress:
        serviceMode === 'shop'
          ? provider.branches?.find((b) => b.id === selectedBranchId)?.address || provider.addressBn
          : String(requestedAddress).trim(),
      landmark: landmark ? String(landmark).trim() : undefined,
      selectedBranchId: selectedBranchId || undefined,
      scheduledDate: String(scheduledDate),
      scheduledTime: String(scheduledTime),
      description: String(description).trim(),
      customFieldValues: customFieldValues && typeof customFieldValues === 'object' ? customFieldValues : {},
      travelFeeEstimate: serviceMode === 'home' ? provider.travelFeeBase : 0,
      status: 'pending_provider_response',
      version: 1,
      quotation: null,
      statusHistory: [
        {
          oldStatus: null,
          newStatus: 'pending_provider_response',
          actorId: auth.userId,
          actorName: auth.fullName,
          note: `${serviceMode === 'home' ? 'হোম সার্ভিস' : 'দোকান ভিজিট'} বুকিং অনুরোধ তৈরি হয়েছে`,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    db.bookings.unshift(booking);
    persistDb();
    res.status(201).json({ booking });
  });

  app.post('/api/bookings/:id/quotation', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const provider = db.providers.find((p) => p.id === booking.providerId);
    if (!provider || (provider.userId !== auth.userId && !isAdminRole(auth.role))) {
      return res.status(403).json({ error: 'শুধুমাত্র সংশ্লিষ্ট প্রোভাইডার কোটেশন পাঠাতে পারবেন।' });
    }

    const currentVersion = Number(booking.version || 1);
    if (!isBookingVersionCurrent(currentVersion, req.body?.expectedVersion)) {
      return res.status(409).json({
        error: 'এই বুকিংটি অন্য ব্যবহারকারী পরিবর্তন করেছেন। সর্বশেষ তথ্য রিফ্রেশ করে আবার চেষ্টা করুন।',
        currentVersion,
      });
    }
    if (!canTransitionBookingStatus(booking.status, 'quotation_sent', auth.role)) {
      return res.status(409).json({ error: 'বুকিংয়ের বর্তমান অবস্থা পরিবর্তিত হয়েছে; রিফ্রেশ করে আবার চেষ্টা করুন।' });
    }

    const { labour, materials, travelFee, discount, validityHours, terms } = req.body || {};
    const suppliedLines = Array.isArray(req.body?.lineItems) ? req.body.lineItems : null;
    const rawLines = suppliedLines || [
      { id: 'labour', kind: 'labour', label: 'মজুরি', quantity: 1, unitPrice: labour },
      { id: 'materials', kind: 'material', label: 'মালামাল', quantity: 1, unitPrice: materials },
      ...(booking.serviceMode === 'home' ? [{ id: 'travel', kind: 'travel', label: 'যাতায়াত', quantity: 1, unitPrice: travelFee }] : []),
    ];
    if (rawLines.length === 0 || rawLines.length > 100) {
      return res.status(400).json({ error: 'কোটেশনে ১ থেকে ১০০টি লাইন আইটেম থাকতে হবে।' });
    }

    const normalizedLines: QuotationLineItem[] = [];
    for (let index = 0; index < rawLines.length; index += 1) {
      const line = rawLines[index] || {};
      const label = String(line.label || '').trim().slice(0, 160);
      const quantity = Number(line.quantity);
      const unitPrice = Number(line.unitPrice);
      const kind = ['labour', 'material', 'travel', 'other'].includes(String(line.kind))
        ? line.kind
        : 'other';
      if (
        !label ||
        !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000 ||
        !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 100000000 ||
        (booking.serviceMode === 'shop' && kind === 'travel')
      ) {
        return res.status(400).json({ error: `কোটেশনের ${index + 1} নম্বর লাইন আইটেমের নাম, পরিমাণ বা মূল্য সঠিক নয়।` });
      }
      const normalizedQuantity = Math.round(quantity * 1000) / 1000;
      const normalizedUnitPrice = Math.round(unitPrice * 100) / 100;
      const amount = Math.round(normalizedQuantity * normalizedUnitPrice * 100) / 100;
      if (!Number.isFinite(amount)) {
        return res.status(400).json({ error: 'লাইন আইটেমের মোট মূল্য গ্রহণযোগ্য সীমার বাইরে।' });
      }
      normalizedLines.push({
        id: String(line.id || `line-${index + 1}`).slice(0, 80),
        kind,
        label,
        quantity: normalizedQuantity,
        unitPrice: normalizedUnitPrice,
        amount,
      });
    }

    const lineTotal = normalizedLines.reduce((sum, line) => sum + line.amount, 0);
    if (!Number.isFinite(lineTotal) || lineTotal > 100000000) {
      return res.status(400).json({ error: 'কোটেশনের সর্বমোট মূল্য অনুমোদিত সীমার বাইরে।' });
    }
    const discountRaw = Number(discount);
    if (!Number.isFinite(discountRaw) || discountRaw < 0 || discountRaw > 100000000) {
      return res.status(400).json({ error: 'ছাড়ের পরিমাণ সঠিক নয়।' });
    }
    const discountValue = Math.round(discountRaw * 100) / 100;
    if (discountValue > lineTotal) {
      return res.status(400).json({ error: 'ছাড়ের পরিমাণ কোটেশনের মোট মূল্যের চেয়ে বেশি হতে পারবে না।' });
    }
    const total = calculateQuotationTotal({ labour: 0, materials: lineTotal, travelFee: 0, discount: discountValue });
    const labourTotal = normalizedLines.filter((line) => line.kind === 'labour').reduce((sum, line) => sum + line.amount, 0);
    const materialsTotal = normalizedLines.filter((line) => line.kind === 'material' || line.kind === 'other').reduce((sum, line) => sum + line.amount, 0);
    const travelTotal = booking.serviceMode === 'shop'
      ? 0
      : normalizedLines.filter((line) => line.kind === 'travel').reduce((sum, line) => sum + line.amount, 0);
    const now = new Date().toISOString();

    booking.quotation = {
      id: `qt-${crypto.randomUUID().slice(0, 6)}`,
      bookingId: booking.id,
      labour: Math.round(labourTotal * 100) / 100,
      materials: Math.round(materialsTotal * 100) / 100,
      travelFee: Math.round(travelTotal * 100) / 100,
      discount: Math.round(discountValue * 100) / 100,
      total,
      lineItems: normalizedLines,
      revision: (booking.quotation?.revision || 0) + 1,
      validityHours: Math.max(1, Math.min(720, Number(validityHours) || 24)),
      terms: String(terms || 'স্ট্যান্ডার্ড সার্ভিস শর্তাবলী প্রযোজ্য').slice(0, 2000),
      status: 'sent',
      createdAt: now,
    };
    const oldStatus = booking.status;
    booking.status = 'quotation_sent';
    booking.version = currentVersion + 1;
    booking.updatedAt = now;
    booking.statusHistory.push({
      oldStatus,
      newStatus: 'quotation_sent',
      actorId: auth.userId,
      actorName: auth.fullName,
      note: `মোট ${total} টাকা কোটেশন পাঠানো হয়েছে (রিভিশন ${booking.quotation.revision})`,
      timestamp: now,
    });
    persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings/:id/status', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const { status, note, expectedVersion } = req.body || {};
    const nextStatus = status as BookingStatus;
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const provider = db.providers.find((p) => p.id === booking.providerId);
    const isParty =
      booking.customerId === auth.userId || provider?.userId === auth.userId || isAdminRole(auth.role);
    if (!isParty) return res.status(403).json({ error: 'Access denied.' });

    const currentVersion = Number(booking.version || 1);
    if (!isBookingVersionCurrent(currentVersion, expectedVersion)) {
      return res.status(409).json({
        error: 'এই বুকিংটি অন্য ব্যবহারকারী পরিবর্তন করেছেন। সর্বশেষ তথ্য রিফ্রেশ করে আবার চেষ্টা করুন।',
        currentVersion,
      });
    }

    if (!canTransitionBookingStatus(booking.status, nextStatus, auth.role)) {
      return res.status(400).json({ error: `Invalid status transition from ${booking.status} to ${nextStatus}.` });
    }

    if (nextStatus === 'accepted' && booking.quotation) {
      booking.quotation.status = 'accepted';
    }

    const oldStatus = booking.status;
    const now = new Date().toISOString();
    booking.status = nextStatus;
    booking.version = currentVersion + 1;
    booking.updatedAt = now;
    booking.statusHistory.push({
      oldStatus,
      newStatus: nextStatus,
      actorId: auth.userId,
      actorName: auth.fullName,
      note: String(note || `স্ট্যাটাস পরিবর্তন: ${nextStatus}`),
      timestamp: now,
    });

    if (nextStatus === 'completed' && provider) {
      provider.completedJobs += 1;
    }

    persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings/:id/review', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const { rating, comment } = req.body || {};
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.customerId !== auth.userId) {
      return res.status(403).json({ error: 'শুধুমাত্র বুকিংকারী গ্রাহক রিভিউ দিতে পারবেন।' });
    }
    if (booking.status !== 'completed') {
      return res.status(400).json({ error: 'কেবল সম্পন্ন হওয়া বুকিংয়ে রিভিউ দেওয়া যাবে।' });
    }
    if (booking.reviewSubmitted) {
      return res.status(409).json({ error: 'এই বুকিংয়ের জন্য ইতোমধ্যে রিভিউ দেওয়া হয়েছে।' });
    }

    const validation = validateReviewSubmission(rating, comment);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const review = {
      id: `rev-${crypto.randomUUID().slice(0, 6)}`,
      bookingId: booking.id,
      customerId: auth.userId,
      customerName: auth.fullName,
      providerId: booking.providerId,
      rating: validation.rating,
      comment: validation.comment,
      moderationStatus: 'approved' as const,
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    booking.reviewSubmitted = true;
    booking.updatedAt = new Date().toISOString();

    const provider = db.providers.find((p) => p.id === booking.providerId);
    if (provider) {
      const providerReviews = db.reviews.filter((r) => r.providerId === provider.id);
      const stats = calculateProviderRatingStats(providerReviews);
      provider.reviewCount = stats.reviewCount;
      provider.ratingAvg = stats.ratingAvg;
      provider.updatedAt = new Date().toISOString();
    }

    appendAuditLog({
      actorId: auth.userId,
      actorName: auth.fullName,
      actorRole: auth.role,
      action: 'REVIEW_SUBMITTED',
      entity: 'review',
      entityId: review.id,
      summary: `Submitted ${review.rating}★ review for provider ${booking.providerName} (booking ${booking.id})`,
    });

    res.status(201).json({ review, provider: provider || null });
  });

  // ---------------------------------------------------------------------------
  // CONVERSATIONS & COMPLAINTS (NO OTP)
  // ---------------------------------------------------------------------------
  app.get('/api/messages', requireAuth, (req: AuthedRequest, res) => {
    const bookingId = String(req.query.booking_id || '');
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const provider = db.providers.find((p) => p.id === booking.providerId);
    if (
      booking.customerId !== req.authUser?.userId &&
      provider?.userId !== req.authUser?.userId &&
      !isAdminRole(req.authUser?.role || 'customer')
    ) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    const items = db.messages.filter((m) => m.bookingId === bookingId);
    res.json({ items });
  });

  app.post('/api/messages', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const { bookingId, message } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === bookingId);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const provider = db.providers.find((p) => p.id === booking.providerId);
    if (
      booking.customerId !== auth.userId &&
      provider?.userId !== auth.userId &&
      !isAdminRole(auth.role)
    ) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    const msg = {
      id: `msg-${crypto.randomUUID().slice(0, 6)}`,
      bookingId: booking.id,
      senderId: auth.userId,
      senderName: auth.fullName,
      senderRole: auth.role,
      message: String(message).trim().slice(0, 1000),
      createdAt: new Date().toISOString(),
    };
    db.messages.push(msg);
    persistDb();
    res.status(201).json({ message: msg });
  });

  app.get('/api/complaints', (req: AuthedRequest, res) => {
    const db = getDb();
    const ctx = getAuthContext(req);
    const ticketNo = req.query.ticket_no ? String(req.query.ticket_no).trim() : '';
    if (ctx && isAdminRole(ctx.role)) {
      return res.json({ items: db.complaints });
    }
    if (ticketNo) {
      const phoneRes = normalizeBdPhone(String(req.query.phone || ''));
      if (!phoneRes.valid || !phoneRes.normalized) {
        return res.status(400).json({ error: 'টিকেটের সঙ্গে নিবন্ধিত মোবাইল নম্বর দিন।' });
      }
      const found = db.complaints.filter((c) =>
        c.ticketNo.toLowerCase() === ticketNo.toLowerCase() &&
        c.phoneNormalized === phoneRes.normalized
      );
      return res.json({ items: found });
    }
    if (ctx) {
      const user = db.users.find((u) => u.id === ctx.userId);
      const mine = db.complaints.filter((c) => c.phoneNormalized === user?.phoneNormalized);
      return res.json({ items: mine });
    }
    res.json({ items: [] });
  });

  app.post('/api/complaints', (req, res) => {
    const { customerName, phone, bookingId, subject, message } = req.body || {};
    if (!customerName || String(customerName).trim().length < 2) {
      return res.status(400).json({ error: 'নাম লিখুন।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    if (!subject || !message) {
      return res.status(400).json({ error: 'বিষয় এবং বিস্তারিত বার্তা লিখুন।' });
    }
    const db = getDb();
    const now = new Date().toISOString();
    const ticketNo = `SBC-2026-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const ticket = {
      id: `cmp-${crypto.randomUUID().slice(0, 6)}`,
      ticketNo,
      customerName: String(customerName).trim(),
      phoneNormalized: phoneRes.normalized,
      bookingId: bookingId ? String(bookingId) : undefined,
      subject: String(subject).trim(),
      message: String(message).trim(),
      status: 'open' as const,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    db.complaints.unshift(ticket);
    persistDb();
    res.status(201).json({ ticket });
  });

  // ---------------------------------------------------------------------------
  // GEMINI AI ASSISTANT (Server-Side Only, Grounded in Real DB)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const { message, history } = req.body || {};
      if (!message || typeof message !== 'string' || message.trim().length > 1000) {
        return res.status(400).json({ error: 'Please enter a message.' });
      }
      if (history !== undefined && (!Array.isArray(history) || history.length > 6)) {
        return res.status(400).json({ error: 'Conversation history is too long.' });
      }

      // Password recovery guidance must remain available even if the database
      // or Gemini provider is temporarily unavailable. This route returns only
      // public instructions and never processes credentials, codes or reset tokens.
      if (/password|পাসওয়ার্ড|পাসওয়ার্ড|recovery code|রিকভারি কোড|account recovery|অ্যাকাউন্ট পুনরুদ্ধার|লগইন করতে পারছি না|রিকভার|রিকভারি|ভুলে গেছি/i.test(message)) {
        const isBangla = /[\\u0980-\\u09FF]/.test(message);
        return res.json({
          reply: isBangla
            ? 'পাসওয়ার্ড রিকভার করতে লগইন স্ক্রিনে “পাসওয়ার্ড ভুলে গেছেন?/রিকভারি” নির্বাচন করুন। (১) আগে থেকে সংরক্ষণ করা Recovery Code থাকলে সেটি দিয়ে নতুন পাসওয়ার্ড তৈরি করুন। (২) Recovery Code না থাকলে Creator/Admin সহায়তার অনুরোধ পাঠান এবং অনুরোধের অবস্থা অনুসরণ করুন। SMS/Email/ফোন OTP ব্যবহার করা হয় না। Recovery Code, পাসওয়ার্ড, reset link/token বা পরিচয়পত্রের ছবি AI চ্যাটে দেবেন না। AI সহকারী পরিচয় যাচাই বা পাসওয়ার্ড পরিবর্তন করতে পারে না।'
            : 'To recover your password, choose “Forgot password/Recovery” on the login screen. (1) If you saved a Recovery Code, use it to set a new password. (2) If you do not have a code, submit a Creator/Admin assistance request and track its status. SMS, email and phone OTP are not used. Never share a recovery code, password, reset link/token or identity document in AI chat. The assistant cannot verify identity or change your password.',
          matchedProviders: [],
          matchedCategoryIds: [],
          matchedLocationLabel: null,
          escalateToSupport: true,
          clarifyingQuestions: [],
          detectedServiceMode: 'all',
        });
      }

      const result = await runGroundedAiAssistant({ message: message.trim(), history });
      res.json(result);
    } catch (err: unknown) {
      console.error('[ai] assistant request failed', err);
      res.status(503).json({
        error: 'AI service is temporarily unavailable.',
        reply:
          'AI সহকারী সাময়িকভাবে অনুপলব্ধ। আপনি সরাসরি লোকেশন ও ক্যাটাগরি ফিল্টার ব্যবহার করে verified provider খুঁজতে পারেন।',
        escalateToSupport: true,
        matchedProviders: [],
      });
    }
  });

  // ---------------------------------------------------------------------------
  // ADMIN CONTROL PANEL ROUTES (Server-Side RBAC Enforced + Audit Logs)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = getDb();
    const pendingProviders = db.providers.filter((p) => p.verificationStatus === 'pending_review' || p.verificationStatus === 'unverified').length;
    const activeBookings = db.bookings.filter(
      (b) => b.status !== 'completed' && b.status !== 'cancelled'
    ).length;
    const homeBookings = db.bookings.filter((b) => b.serviceMode === 'home').length;
    const shopBookings = db.bookings.filter((b) => b.serviceMode === 'shop').length;
    res.json({
      stats: {
        totalUsers: db.users.length,
        totalProviders: db.providers.filter((p) => p.entityKind === 'worker').length,
        totalShops: db.providers.filter((p) => p.entityKind === 'shop').length,
        pendingApprovals: pendingProviders,
        totalBookings: db.bookings.length,
        activeBookings,
        openComplaints: db.complaints.filter((c) => c.status !== 'resolved').length,
        activeCategories: db.categories.filter((c) => c.status === 'active').length,
        totalLocations: db.locations.length,
        homeBookings,
        shopBookings,
      },
      systemConfig: db.systemConfig,
    });
  });

  app.get('/api/admin/analytics', requireAdmin, (_req, res) => {
    const db = getDb();
    const analytics = computeAdminAnalytics({
      users: db.users,
      bookings: db.bookings,
      categories: db.categories,
      providers: db.providers,
    });
    res.json(analytics);
  });

  app.get('/api/admin/users', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({
      items: db.users.map(sanitizeUser),
      passwordResetRequests: db.passwordResetRequests,
    });
  });

  app.put('/api/admin/users/:id/profile', requireAdmin, async (req: AuthedRequest, res) => {
    const { fullName, phone, mobileNumbers, email } = req.body || {};
    const db = getDb();
    const target = db.users.find((user) => user.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'ব্যবহারকারী পাওয়া যায়নি।' });
    if (target.role === 'super_admin' && req.authUser?.role !== 'super_admin') {
      return res.status(403).json({ error: 'Super Admin প্রোফাইল সম্পাদনা করতে Super Admin অনুমতি প্রয়োজন।' });
    }
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'কমপক্ষে ২ অক্ষরের পূর্ণ নাম লিখুন।' });
    }
    const normalizedPhone = normalizeBdPhone(String(phone || ''));
    if (!normalizedPhone.valid || !normalizedPhone.normalized) {
      return res.status(400).json({ error: normalizedPhone.error || 'সঠিক মোবাইল নম্বর দিন।' });
    }
    if (db.users.some((user) => user.id !== target.id && (user.phoneNormalized === normalizedPhone.normalized || (user.mobileNumbers || []).includes(normalizedPhone.normalized!))) ||
        db.providers.some((provider) => provider.userId !== target.id && (provider.phoneNormalized === normalizedPhone.normalized || (provider.additionalPhones || []).includes(normalizedPhone.normalized!)))) {
      return res.status(409).json({ error: 'এই মোবাইল নম্বরটি অন্য অ্যাকাউন্ট বা সেবা প্রোফাইলে ব্যবহৃত হচ্ছে।' });
    }
    if (mobileNumbers !== undefined && (!Array.isArray(mobileNumbers) || mobileNumbers.length > 4)) {
      return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
    }
    const normalizedAdditionalPhones: string[] = [];
    for (const raw of Array.isArray(mobileNumbers) ? mobileNumbers : []) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const parsed = normalizeBdPhone(raw);
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      const value = parsed.normalized;
      if (value === normalizedPhone.normalized || normalizedAdditionalPhones.includes(value)) {
        return res.status(409).json({ error: 'একই অ্যাকাউন্টে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
      }
      const usedByUser = db.users.some((user) => user.id !== target.id && (user.phoneNormalized === value || (user.mobileNumbers || []).includes(value)));
      const usedByProvider = db.providers.some((provider) => provider.userId !== target.id && (provider.phoneNormalized === value || (provider.additionalPhones || []).includes(value)));
      if (usedByUser || usedByProvider) return res.status(409).json({ error: 'এই বিকল্প নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।' });
      normalizedAdditionalPhones.push(value);
    }
    const cleanEmail = typeof email === 'string' ? email.trim() : '';
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'সঠিক ইমেইল ঠিকানা লিখুন।' });
    }
    const phoneChanged = target.phoneNormalized !== normalizedPhone.normalized;
    target.fullName = fullName.trim();
    target.phoneNormalized = normalizedPhone.normalized;
    target.mobileNumbers = normalizedAdditionalPhones;
    if (cleanEmail) target.email = cleanEmail;
    else delete target.email;
    if (phoneChanged) target.phoneVerificationStatus = 'unverified';
    target.updatedAt = new Date().toISOString();
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'USER_PROFILE_UPDATED',
      entity: 'user',
      entityId: target.id,
      summary: `Updated profile details for ${target.id}; phoneChanged=${phoneChanged}`,
    });
    await flushPersistentStore();
    res.json({ user: sanitizeUser(target) });
  });

  app.post('/api/admin/users/:id/status', requireAdmin, async (req: AuthedRequest, res) => {
    const { accountStatus } = req.body || {};
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.role === 'super_admin' && req.authUser?.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only Super Admin can modify another Super Admin.' });
    }
    target.accountStatus = accountStatus === 'suspended' ? 'suspended' : 'active';
    target.updatedAt = new Date().toISOString();
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'USER_STATUS_UPDATED',
      entity: 'user',
      entityId: target.id,
      summary: `Set accountStatus=${target.accountStatus} for ${target.fullName}`,
    });
    await flushPersistentStore();
    res.json({ user: sanitizeUser(target) });
  });

  // Super Admin: create another Admin/Creator account or change user role
  app.post('/api/admin/users', requireAdmin, async (req: AuthedRequest, res) => {
    const { fullName, phone, mobileNumbers, password, role } = req.body || {};
    if (!fullName || String(fullName).trim().length < 2) return res.status(400).json({ error: 'নাম লিখুন।' });
    const pn = normalizeBdPhone(String(phone || ''));
    if (!pn.valid || !pn.normalized) return res.status(400).json({ error: pn.error });
    if (!password || String(password).length < 6) return res.status(400).json({ error: 'পাসওয়ার্ড অন্তত ৬ অক্ষর।' });
    if (!['customer', 'provider', 'shop_owner'].includes(role)) return res.status(403).json({ error: 'Admin এই role তৈরি করতে পারবেন না।' });
    const db = getDb(); const primary = pn.normalized;
    if (db.users.some(u => u.phoneNormalized === primary || (u.mobileNumbers || []).includes(primary)) || db.providers.some(p => p.phoneNormalized === primary || (p.additionalPhones || []).includes(primary))) return res.status(409).json({ error: 'এই নম্বর ইতোমধ্যে ব্যবহৃত।' });
    if (mobileNumbers !== undefined && (!Array.isArray(mobileNumbers) || mobileNumbers.length > 4)) return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
    const normalizedAdditionalPhones: string[] = [];
    for (const raw of Array.isArray(mobileNumbers) ? mobileNumbers : []) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const parsed = normalizeBdPhone(raw);
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      const value = parsed.normalized;
      if (value === primary || normalizedAdditionalPhones.includes(value)) return res.status(409).json({ error: 'একই অ্যাকাউন্টে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
      if (db.users.some(u => u.phoneNormalized === value || (u.mobileNumbers || []).includes(value)) || db.providers.some(p => p.phoneNormalized === value || (p.additionalPhones || []).includes(value))) return res.status(409).json({ error: 'এই বিকল্প মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।' });
      normalizedAdditionalPhones.push(value);
    }
    const now = new Date().toISOString();
    const user = { id: `usr-${crypto.randomUUID().slice(0, 8)}`, fullName: String(fullName).trim(), phoneNormalized: primary, mobileNumbers: normalizedAdditionalPhones, passwordHash: hashPassword(String(password)), role: role as UserRole, phoneVerificationStatus: 'unverified' as const, accountStatus: 'active' as const, locationId: null, mustChangePassword: true, createdAt: now, updatedAt: now };
    db.users.push(user);
    appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'ADMIN_CREATED_USER', entity: 'user', entityId: user.id, summary: `Created user ${user.fullName} as ${user.role}` });
    await flushPersistentStore(); res.status(201).json({ user: sanitizeUser(user) });
  });
  app.post('/api/admin/admins', requireAdmin, async (req: AuthedRequest, res) => {
    if (req.authUser?.role !== 'super_admin') {
      return res.status(403).json({ error: 'নতুন অ্যাডমিন/ক্রিয়েটর তৈরি করতে Super Admin অনুমতি প্রয়োজন।' });
    }
    const { fullName, phone, mobileNumbers, email, password, role, locationId } = req.body || {};
    if (!fullName || String(fullName).trim().length < 2) {
      return res.status(400).json({ error: 'পূর্ণ নাম লিখুন।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const normalizedPrimaryPhone = phoneRes.normalized as string;
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    const db = getDb();
    if (db.users.some((u) => u.phoneNormalized === normalizedPrimaryPhone || (u.mobileNumbers || []).includes(normalizedPrimaryPhone)) ||
        db.providers.some((p) => p.phoneNormalized === normalizedPrimaryPhone || (p.additionalPhones || []).includes(normalizedPrimaryPhone))) {
      return res.status(409).json({ error: 'এই মোবাইল নম্বরে ইতোমধ্যে একটি অ্যাকাউন্ট বা সেবা প্রোফাইল রয়েছে।' });
    }
    if (mobileNumbers !== undefined && (!Array.isArray(mobileNumbers) || mobileNumbers.length > 4)) {
      return res.status(400).json({ error: 'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।' });
    }
    const normalizedAdditionalPhones: string[] = [];
    for (const raw of Array.isArray(mobileNumbers) ? mobileNumbers : []) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const parsed = normalizeBdPhone(raw);
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      const value = parsed.normalized;
      if (value === normalizedPrimaryPhone || normalizedAdditionalPhones.includes(value)) {
        return res.status(409).json({ error: 'একই অ্যাকাউন্টে একই মোবাইল নম্বর একাধিকবার দেওয়া যাবে না।' });
      }
      const usedByUser = db.users.some((u) => u.phoneNormalized === value || (u.mobileNumbers || []).includes(value));
      const usedByProvider = db.providers.some((p) => p.phoneNormalized === value || (p.additionalPhones || []).includes(value));
      if (usedByUser || usedByProvider) return res.status(409).json({ error: 'এই বিকল্প মোবাইল নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।' });
      normalizedAdditionalPhones.push(value);
    }
    const assignedRole: UserRole = role === 'super_admin' ? 'super_admin' : 'admin';
    const now = new Date().toISOString();
    const newAdmin = {
      id: `usr-adm-${crypto.randomUUID().slice(0, 6)}`,
      fullName: String(fullName).trim(),
      phoneNormalized: normalizedPrimaryPhone,
      mobileNumbers: normalizedAdditionalPhones,
      email: typeof email === 'string' && email.trim() ? email.trim().slice(0, 120) : undefined,
      passwordHash: hashPassword(String(password)),
      role: assignedRole,
      phoneVerificationStatus: 'admin_verified' as const,
      accountStatus: 'active' as const,
      locationId: typeof locationId === 'string' && locationId.trim() ? locationId.trim() : null,
      savedProviderIds: [],
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(newAdmin);
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'ADMIN_ACCOUNT_CREATED',
      entity: 'user',
      entityId: newAdmin.id,
      summary: `Super Admin created ${assignedRole}: ${newAdmin.fullName} (${newAdmin.phoneNormalized})`,
    });
    await flushPersistentStore();
    res.status(201).json({ user: sanitizeUser(newAdmin) });
  });

  app.post('/api/admin/users/:id/role', requireAdmin, async (req: AuthedRequest, res) => {
    if (req.authUser?.role !== 'super_admin') {
      return res.status(403).json({ error: 'ব্যবহারকারীর রোল পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।' });
    }
    const { role } = req.body || {};
    const validRoles: UserRole[] = ['customer', 'provider', 'shop_owner', 'admin', 'super_admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: 'অবৈধ রোল নির্বাচন।' });
    }
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.id === req.authUser.userId && role !== 'super_admin') {
      return res.status(400).json({ error: 'নিজের Super Admin রোল সরানো যাবে না।' });
    }
    const prevRole = target.role;
    target.role = role;
    target.updatedAt = new Date().toISOString();
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'USER_ROLE_CHANGED',
      entity: 'user',
      entityId: target.id,
      summary: `Changed role of ${target.fullName} from ${prevRole} to ${role}`,
    });
    await flushPersistentStore();
    res.json({ user: sanitizeUser(target) });
  });

  // Legacy temporary-password endpoint is intentionally disabled.
  // Support staff must never set or disclose a plaintext temporary password.
  app.post('/api/admin/users/:id/reset-password', requireAdmin, (req: AuthedRequest, res) => {
    return res.status(409).json({
      error: 'অস্থায়ী পাসওয়ার্ড তৈরি বা শেয়ার করা নিরাপদ নয়। ব্যবহারকারীকে Recovery Code ব্যবহার করতে বলুন; কোড না থাকলে Creator-এর তত্ত্বাবধানে পরিচয় যাচাইয়ের প্রক্রিয়া অনুসরণ করুন।',
    });
  });

  // Admin Worker / Shop Creation (with phone deduplication)
  app.post('/api/admin/workers', requireAdmin, async (req: AuthedRequest, res) => {
    const {
      entityKind,
      displayName,
      phone,
      initialPassword,
      categoryIds,
      serviceMode,
      locationId,
      addressBn,
      baseRate,
      travelFeeBase,
      openingHours,
    } = req.body || {};

    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    if (!displayName || String(displayName).trim().length < 2) {
      return res.status(400).json({ error: 'নাম লিখুন।' });
    }

    const db = getDb();
    const loc = locationId ? db.locations.find((l) => l.id === locationId) || null : null;
    if (!loc) {
      return res.status(400).json({
        error: 'নতুন কর্মী/দোকান যুক্ত করতে সঠিক সেবা-এলাকা নির্বাচন করুন। অনুমানভিত্তিক লোকেশন ব্যবহার করা হবে না।',
      });
    }

    let user = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
    let deduplicated = false;
    const now = new Date().toISOString();

    if (user) {
      deduplicated = true;
    } else {
      if (typeof initialPassword !== 'string' || initialPassword.length < 6) {
        return res.status(400).json({ error: 'নতুন কর্মী/দোকান অ্যাকাউন্টের প্রাথমিক পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
      }
      const pw = initialPassword;
      user = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        fullName: String(displayName).trim(),
        phoneNormalized: phoneRes.normalized,
        passwordHash: hashPassword(pw),
        role: entityKind === 'shop' ? 'shop_owner' : 'provider',
        phoneVerificationStatus: 'admin_verified',
        accountStatus: 'active',
        locationId: locationId || null,
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(user);
    }

    const newProvider: ProviderProfile = {
      id: `prv-${crypto.randomUUID()}`,
      userId: user.id,
      entityKind: entityKind === 'shop' ? 'shop' : 'worker',
      displayName: String(displayName).trim(),
      shopName: entityKind === 'shop' ? String(displayName).trim() : undefined,
      phoneNormalized: phoneRes.normalized,
      bioBn: 'অ্যাডমিন দ্বারা নিবন্ধিত ও যাচাইকৃত প্রোফাইল।',
      bioEn: 'Admin-created & verified local service profile.',
      categoryIds: Array.isArray(categoryIds) && categoryIds.length > 0 ? categoryIds : ['cat-other'],
      skills: [],
      experienceYears: 3,
      serviceMode: serviceMode === 'home' || serviceMode === 'shop' || serviceMode === 'both' ? serviceMode : 'both',
      divisionId: loc?.divisionId || '',
      districtId: loc?.districtId || '',
      upazilaId: loc?.upazilaId || null,
      policeStationId: loc?.type === 'police_station' ? loc.id : null,
      unionOrAreaId: loc?.type === 'union' ? loc.id : null,
      addressBn: String(addressBn || loc.nameBn),
      addressEn: loc.nameEn,
      lat: Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lat : Number.NaN,
      lng: Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0) ? loc.lng : Number.NaN,
      coordinateAccuracy:
        Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && !(loc.lat === 0 && loc.lng === 0)
          ? 'area'
          : 'unknown',
      serviceAreaIds: [loc.id],
      maxTravelRadiusKm: serviceMode === 'shop' ? 0 : 12,
      travelFeeBase: serviceMode === 'shop' ? 0 : Number(travelFeeBase) || 100,
      travelFeePolicy: serviceMode === 'shop' ? 'দোকানে গিয়ে সেবা' : 'এলাকা অনুযায়ী যাতায়াত খরচ',
      baseRate: Number(baseRate) || 400,
      quotationPolicy: 'কাজের পূর্বে কোটেশন প্রদান',
      openingHours: String(openingHours || 'সকাল ৯:০০ – রাত ৯:০০'),
      appointmentRequired: false,
      availableNow: true,
      workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
      verificationStatus: 'verified',
      source: 'admin_created',
      ratingAvg: 0,
      reviewCount: 0,
      completedJobs: 0,
      createdAt: now,
      updatedAt: now,
    };

    db.providers.unshift(newProvider);
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'ADMIN_CREATED_PROVIDER',
      entity: 'provider_profile',
      entityId: newProvider.id,
      summary: `Created ${newProvider.entityKind} ${newProvider.displayName} (deduplicated=${deduplicated})`,
    });

    await flushPersistentStore();
    res.status(201).json({ provider: newProvider, deduplicated });
  });

  app.put('/api/admin/workers/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db=getDb(); const p=db.providers.find(x=>x.id===req.params.id); if(!p)return res.status(404).json({error:'Profile not found.'});
    const {displayName,phone,additionalPhones,categoryIds,serviceMode,locationId,addressBn,baseRate,travelFeeBase,openingHours,bioBn,experienceYears,skills,availableNow,maxTravelRadiusKm,lat,lng}=req.body||{};
    if(displayName!==undefined){if(String(displayName).trim().length<2)return res.status(400).json({error:'নাম লিখুন।'});p.displayName=String(displayName).trim();if(p.entityKind==='shop')p.shopName=p.displayName;}
    if(phone!==undefined){const normalized=normalizeBdPhone(String(phone));if(!normalized.valid||!normalized.normalized)return res.status(400).json({error:normalized.error});if(db.users.some(u=>u.phoneNormalized===normalized.normalized&&u.id!==p.userId))return res.status(409).json({error:'এই মোবাইল অন্য অ্যাকাউন্টে ব্যবহৃত।'});p.phoneNormalized=normalized.normalized;const linked=db.users.find(u=>u.id===p.userId);if(linked)linked.phoneNormalized=normalized.normalized;}
    if(additionalPhones!==undefined){
      if(!Array.isArray(additionalPhones)||additionalPhones.length>4)return res.status(400).json({error:'মূল নম্বরসহ সর্বোচ্চ ৫টি মোবাইল নম্বর রাখা যাবে।'});
      const normalizedExtras:string[]=[];
      for(const raw of additionalPhones){
        if(typeof raw!=='string'||!raw.trim())continue;
        const parsed=normalizeBdPhone(raw);
        if(!parsed.valid||!parsed.normalized)return res.status(400).json({error:parsed.error||'বিকল্প মোবাইল নম্বর সঠিক নয়।'});
        const value=parsed.normalized;
        if(value===p.phoneNormalized||normalizedExtras.includes(value))return res.status(409).json({error:'একই প্রোফাইলে একই নম্বর একাধিকবার দেওয়া যাবে না।'});
        const usedByUser=db.users.some(u=>u.id!==p.userId&&(u.phoneNormalized===value||(u.mobileNumbers||[]).includes(value)));
        const usedByProvider=db.providers.some(other=>other.id!==p.id&&(other.phoneNormalized===value||(other.additionalPhones||[]).includes(value)));
        if(usedByUser||usedByProvider)return res.status(409).json({error:'এই বিকল্প নম্বরটি অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।'});
        normalizedExtras.push(value);
      }
      p.additionalPhones=normalizedExtras;
      const linked=db.users.find(u=>u.id===p.userId);
      if(linked)linked.mobileNumbers=normalizedExtras;
    }
    if(Array.isArray(categoryIds)&&categoryIds.length)p.categoryIds=categoryIds;
    if(['home','shop','both'].includes(serviceMode)){p.serviceMode=serviceMode;p.maxTravelRadiusKm=serviceMode==='shop'?0:12;}
    if(locationId){const loc=db.locations.find(x=>x.id===locationId);if(!loc)return res.status(400).json({error:'লোকেশন পাওয়া যায়নি।'});p.divisionId=loc.divisionId||p.divisionId;p.districtId=loc.districtId||p.districtId;p.upazilaId=loc.upazilaId||null;p.policeStationId=loc.type==='police_station'?loc.id:null;p.unionOrAreaId=loc.type==='union'?loc.id:null;p.serviceAreaIds=[loc.id];p.lat=Number.isFinite(loc.lat)&&Number.isFinite(loc.lng)&&!(loc.lat===0&&loc.lng===0)?loc.lat:Number.NaN;p.lng=Number.isFinite(loc.lat)&&Number.isFinite(loc.lng)&&!(loc.lat===0&&loc.lng===0)?loc.lng:Number.NaN;p.coordinateAccuracy=Number.isFinite(loc.lat)&&Number.isFinite(loc.lng)&&!(loc.lat===0&&loc.lng===0)?'area':'unknown';}
    if(lat!==undefined||lng!==undefined){const gpsLat=Number(lat),gpsLng=Number(lng);if(!Number.isFinite(gpsLat)||!Number.isFinite(gpsLng)||gpsLat < -90||gpsLat > 90||gpsLng < -180||gpsLng > 180||(gpsLat===0&&gpsLng===0))return res.status(400).json({error:'সঠিক GPS latitude ও longitude দিন।'});p.lat=gpsLat;p.lng=gpsLng;p.coordinateAccuracy='gps';}
    if(addressBn!==undefined)p.addressBn=String(addressBn);
    if(baseRate!==undefined)p.baseRate=Math.max(0,Number(baseRate)||0);
    if(travelFeeBase!==undefined)p.travelFeeBase=p.serviceMode==='shop'?0:Math.max(0,Number(travelFeeBase)||0);
    if(openingHours!==undefined)p.openingHours=String(openingHours);if(bioBn!==undefined)p.bioBn=String(bioBn);if(experienceYears!==undefined)p.experienceYears=Math.max(0,Number(experienceYears)||0);if(Array.isArray(skills))p.skills=skills.map(String).slice(0,50);if(typeof availableNow==='boolean')p.availableNow=availableNow;if(maxTravelRadiusKm!==undefined)p.maxTravelRadiusKm=p.serviceMode==='shop'?0:Math.max(0,Number(maxTravelRadiusKm)||0);
    p.updatedAt=new Date().toISOString();
    appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'PROVIDER_UPDATED',entity:'provider_profile',entityId:p.id,summary:`Updated provider/shop ${p.displayName}`});
    await flushPersistentStore();
    res.json({provider:p});
  });

  app.post('/api/admin/workers/:id/verify', requireAdmin, async (req: AuthedRequest, res) => {
    const { verificationStatus } = req.body || {};
    const db = getDb();
    const provider = db.providers.find((p) => p.id === req.params.id);
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    const allowed = ['unverified', 'pending_review', 'verified', 'rejected', 'suspended'];
    if (!allowed.includes(verificationStatus)) {
      return res.status(400).json({ error: 'Invalid verification status.' });
    }
    provider.verificationStatus = verificationStatus;
    provider.updatedAt = new Date().toISOString();
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'PROVIDER_VERIFICATION_CHANGED',
      entity: 'provider_profile',
      entityId: provider.id,
      summary: `Updated ${provider.displayName} verificationStatus to ${verificationStatus}`,
    });
    await flushPersistentStore();
    res.json({ provider });
  });

  // Review Moderation (Admin)
  // Publicly discovered listings stay outside the live provider catalog until reviewed.
  app.get('/api/admin/provider-candidates', requireAdmin, (_req, res) => {
    const db = getDb();
    const items = Array.isArray(db.providerCandidates) ? db.providerCandidates : [];
    const summary = {
      total: items.length,
      pending: items.filter((item) => item.status === 'pending_review').length,
      approved: items.filter((item) => item.status === 'approved').length,
      rejected: items.filter((item) => item.status === 'rejected').length,
      matchedExistingProfiles: items.filter((item) => {
        const phone = String(item.phone || '').replace(/\\D/g, '').replace(/^880/, '0');
        return phone.length >= 10 && db.providers.some((provider) =>
          String(provider.phoneNormalized || '').replace(/\\D/g, '').replace(/^880/, '0') === phone
        );
      }).length,
    };
    res.json({ items: items.slice().sort((a, b) => a.status.localeCompare(b.status) || a.displayName.localeCompare(b.displayName)), summary });
  });

  app.patch('/api/admin/provider-candidates/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const { status, notes, assignedReviewerId } = req.body || {};
    if (!['pending_review', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'অবৈধ যাচাই স্ট্যাটাস।' });
    }
    const db = getDb();
    if (!Array.isArray(db.providerCandidates)) db.providerCandidates = [];
    const candidate = db.providerCandidates.find((item) => item.id === req.params.id);
    if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });
    candidate.status = status as ProviderCandidate['status'];
    if (assignedReviewerId !== undefined) {
      if (assignedReviewerId && !db.users.some((u) => u.id === assignedReviewerId && ['admin', 'super_admin'].includes(u.role) && u.accountStatus === 'active')) return res.status(400).json({ error: 'নির্বাচিত রিভিউয়ার সক্রিয় Admin নন।' });
      candidate.assignedReviewerId = assignedReviewerId || undefined;
    }
    if (typeof notes === 'string') candidate.notes = notes.slice(0, 1000);
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'PROVIDER_CANDIDATE_REVIEWED',
      entity: 'provider_candidate',
      entityId: candidate.id,
      summary: `Set candidate ${candidate.displayName} status to ${candidate.status}`,
    });
    await flushPersistentStore();
    res.json({ item: candidate });
  });

  app.get('/api/admin/reviews', requireAdmin, (_req, res) => {
    const db = getDb();
    const providerMap = new Map(db.providers.map((p) => [p.id, p.displayName]));
    const items = db.reviews.map((r) => ({
      ...r,
      providerName: providerMap.get(r.providerId) || r.providerId,
    }));
    res.json({ items });
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const { moderationStatus } = req.body || {};
    if (moderationStatus !== 'approved' && moderationStatus !== 'hidden') {
      return res.status(400).json({ error: 'Invalid moderation status.' });
    }
    const db = getDb();
    const review = db.reviews.find((r) => r.id === req.params.id);
    if (!review) return res.status(404).json({ error: 'Review not found.' });

    review.moderationStatus = moderationStatus;
    const provider = db.providers.find((p) => p.id === review.providerId);
    if (provider) {
      const stats = calculateProviderRatingStats(
        db.reviews.filter((r) => r.providerId === provider.id)
      );
      provider.ratingAvg = stats.ratingAvg;
      provider.reviewCount = stats.reviewCount;
      provider.updatedAt = new Date().toISOString();
    }

    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'REVIEW_MODERATED',
      entity: 'review',
      entityId: review.id,
      summary: `Set review ${review.id} moderationStatus to ${moderationStatus}`,
    });

    await flushPersistentStore();
    res.json({ review, provider: provider || null });
  });

  // Dynamic Category Builder CRUD + Safe Archive
  app.post('/api/admin/categories', requireAdmin, async (req: AuthedRequest, res) => {
    const {
      nameBn,
      nameEn,
      descriptionBn,
      descriptionEn,
      icon,
      markerColor,
      allowedServiceModes,
      mandatoryServiceMode,
      customFields,
      imageUrl,
    } = req.body || {};

    if (!nameBn || !nameEn) {
      return res.status(400).json({ error: 'বাংলা এবং ইংরেজি উভয় নাম লিখুন।' });
    }

    const db = getDb();
    const slug = String(nameEn)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const cat: ServiceCategory = {
      id: `cat-${slug}-${crypto.randomUUID().slice(0, 4)}`,
      parentId: null,
      nameBn: String(nameBn).trim(),
      nameEn: String(nameEn).trim(),
      descriptionBn: String(descriptionBn || nameBn),
      descriptionEn: String(descriptionEn || nameEn),
      slug,
      icon: String(icon || 'wrench'),
      imageUrl: typeof imageUrl === 'string' && imageUrl.trim() ? imageUrl.trim() : undefined,
      markerColor: String(markerColor || '#B45309'),
      allowedServiceModes:
        Array.isArray(allowedServiceModes) && allowedServiceModes.length > 0
          ? allowedServiceModes
          : ['home', 'shop', 'both'],
      mandatoryServiceMode: mandatoryServiceMode || null,
      sortOrder: db.categories.length + 1,
      status: 'active',
      customFields: Array.isArray(customFields) ? customFields : [],
    };

    db.categories.push(cat);
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CATEGORY_CREATED',
      entity: 'category',
      entityId: cat.id,
      summary: `Created dynamic category ${cat.nameBn} (${cat.nameEn})`,
    });
    await flushPersistentStore();
    res.status(201).json({ category: cat });
  });

  app.put('/api/admin/categories/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const cat = db.categories.find((c) => c.id === req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found.' });
    const {
      nameBn,
      nameEn,
      descriptionBn,
      allowedServiceModes,
      mandatoryServiceMode,
      status,
      customFields,
      markerColor,
      imageUrl,
      icon,
      slug,
      parentId,
    } = req.body || {};
    if (nameBn) cat.nameBn = String(nameBn).trim();
    if (nameEn) cat.nameEn = String(nameEn).trim();
    if (descriptionBn !== undefined) cat.descriptionBn = String(descriptionBn);
    if (Array.isArray(allowedServiceModes) && allowedServiceModes.length > 0) {
      cat.allowedServiceModes = allowedServiceModes;
    }
    if (mandatoryServiceMode !== undefined) cat.mandatoryServiceMode = mandatoryServiceMode || null;
    if (status === 'active' || status === 'inactive' || status === 'archived') cat.status = status;
    if (Array.isArray(customFields)) cat.customFields = customFields;
    if (markerColor) cat.markerColor = String(markerColor);
    if (icon !== undefined) cat.icon = String(icon);
    if (slug !== undefined) cat.slug = String(slug);
    if (parentId !== undefined) cat.parentId = parentId || null;
    if (imageUrl !== undefined) cat.imageUrl = typeof imageUrl === 'string' && imageUrl.trim() ? imageUrl.trim() : undefined;

    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CATEGORY_UPDATED',
      entity: 'category',
      entityId: cat.id,
      summary: `Updated category ${cat.nameBn} (status=${cat.status})`,
    });
    await flushPersistentStore();
    res.json({ category: cat });
  });

  app.post('/api/admin/categories/:id/archive', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const cat = db.categories.find((c) => c.id === req.params.id);
    if (!cat) return res.status(404).json({ error: 'Category not found.' });
    // Safe archive instead of hard delete to preserve linked bookings & providers
    cat.status = cat.status === 'archived' ? 'active' : 'archived';
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'CATEGORY_ARCHIVED_TOGGLED',
      entity: 'category',
      entityId: cat.id,
      summary: `Toggled category ${cat.nameBn} to ${cat.status} (safe archive)`,
    });
    await flushPersistentStore();
    res.json({ category: cat });
  });

  // Admin Location Management
  app.post('/api/admin/locations', requireAdmin, async (req: AuthedRequest, res) => {
    const { type, nameBn, nameEn, parentId, aliases, lat, lng } = req.body || {};
    if (!type || !nameBn || !nameEn) {
      return res.status(400).json({ error: 'লোকেশনের ধরন, বাংলা নাম ও ইংরেজি নাম দিন।' });
    }
    const db = getDb();
    const parent = parentId ? db.locations.find((l) => l.id === parentId) : null;
    const duplicate = db.locations.find(
      (l) =>
        l.type === type &&
        l.parentId === (parent?.id || null) &&
        normalizeSearchText(l.nameEn) === normalizeSearchText(String(nameEn))
    );
    if (duplicate) {
      return res.status(409).json({ error: 'এই parent-এর অধীনে একই নামে লোকেশন আগে থেকেই আছে।' });
    }

    const loc = {
      id: `loc-${crypto.randomUUID().slice(0, 6)}`,
      type: type as LocationType,
      nameBn: String(nameBn).trim(),
      nameEn: String(nameEn).trim(),
      parentId: parent?.id || null,
      divisionId: parent?.divisionId || (type === 'division' ? null : 'div-ctg'),
      districtId: parent?.districtId || (parent?.type === 'district' ? parent.id : null),
      upazilaId: parent?.upazilaId || (parent?.type === 'upazila' ? parent.id : null),
      aliases: Array.isArray(aliases)
        ? aliases
        : String(aliases || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      code: `BD-${Math.floor(1000 + Math.random() * 9000)}`,
      lat: Number(lat) || parent?.lat || 23.8103,
      lng: Number(lng) || parent?.lng || 90.4125,
      status: 'active' as const,
    };
    db.locations.push(loc);
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'LOCATION_ADDED',
      entity: 'location',
      entityId: loc.id,
      summary: `Added ${loc.type}: ${loc.nameBn} (${loc.nameEn})`,
    });
    await flushPersistentStore();
    res.status(201).json({ location: loc });
  });

  app.put('/api/admin/locations/:id', requireAdmin, async (req:AuthedRequest,res)=>{
    const db=getDb(), loc=db.locations.find(x=>x.id===req.params.id);if(!loc)return res.status(404).json({error:'Location not found'});
    const {nameBn,nameEn,parentId,aliases,status,lat,lng}=req.body||{};
    if(nameBn!==undefined)loc.nameBn=String(nameBn).trim();if(nameEn!==undefined)loc.nameEn=String(nameEn).trim();
    if(parentId!==undefined){const parent=parentId?db.locations.find(x=>x.id===parentId):null;if(parentId&&!parent)return res.status(400).json({error:'Parent location missing'});loc.parentId=parent?.id||null;loc.divisionId=parent?.divisionId||loc.divisionId;loc.districtId=parent?.districtId||(parent?.type==='district'?parent.id:loc.districtId);loc.upazilaId=parent?.upazilaId||(parent?.type==='upazila'?parent.id:null);}
    if(aliases!==undefined)loc.aliases=Array.isArray(aliases)?aliases:String(aliases).split(',').map(x=>x.trim()).filter(Boolean);
    if(status==='active'||status==='inactive')loc.status=status;
    if(lat!==undefined)loc.lat=Number(lat)||loc.lat;if(lng!==undefined)loc.lng=Number(lng)||loc.lng;
    appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'LOCATION_UPDATED',entity:'location',entityId:loc.id,summary:`Updated location ${loc.nameBn}`});
    await flushPersistentStore();
    res.json({location:loc});
  });
  app.post('/api/admin/complaints/:id/reply', requireAdmin, async (req: AuthedRequest, res) => {
    const { message, status } = req.body || {};
    const db = getDb();
    const ticket = db.complaints.find((c) => c.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    if (message) {
      ticket.replies.push({
        actorName: req.authUser!.fullName,
        message: String(message),
        timestamp: new Date().toISOString(),
      });
    }
    if (status === 'open' || status === 'in_review' || status === 'resolved' || status === 'escalated') {
      ticket.status = status;
    }
    ticket.updatedAt = new Date().toISOString();
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'COMPLAINT_UPDATED',
      entity: 'complaint_ticket',
      entityId: ticket.id,
      summary: `Updated complaint ${ticket.ticketNo} -> ${ticket.status}`,
    });
    await flushPersistentStore();
    res.json({ ticket });
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ items: db.auditLogs.slice(0, 100) });
  });

  app.post('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const { aiEnabled, contactSharingPolicy, cancellationPolicyNote } = req.body || {};
    if (typeof aiEnabled === 'boolean') db.systemConfig.aiEnabled = aiEnabled;
    if (
      contactSharingPolicy === 'after_acceptance' ||
      contactSharingPolicy === 'always_masked' ||
      contactSharingPolicy === 'public_provider'
    ) {
      db.systemConfig.contactSharingPolicy = contactSharingPolicy;
    }
    if (typeof cancellationPolicyNote === 'string') {
      db.systemConfig.cancellationPolicyNote = cancellationPolicyNote;
    }
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'SYSTEM_CONFIG_UPDATED',
      entity: 'system_config',
      entityId: 'global',
      summary: `Updated system settings (aiEnabled=${db.systemConfig.aiEnabled})`,
    });
    await flushPersistentStore();
    res.json({ systemConfig: db.systemConfig });
  });

  // ---------------------------------------------------------------------------
  // SCROLLABLE NOTICE BOARD (PUBLIC READ + ADMIN CRUD)
  // ---------------------------------------------------------------------------
  app.get('/api/notices', (req: AuthedRequest, res) => {
    const db = getDb();
    const ctx = getAuthContext(req);
    const includeAll = req.query.include_all === '1' && ctx && isAdminRole(ctx.role);
    const items = (db.notices || [])
      .filter((n) => (includeAll ? true : n.isActive))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
    res.json({ items });
  });

  app.post('/api/notices', requireAdmin, async (req: AuthedRequest, res) => {
    const { titleBn, titleEn, bodyBn, bodyEn, priority, isActive, pinned } = req.body || {};
    if (!titleBn || typeof titleBn !== 'string' || titleBn.trim().length < 3) {
      return res.status(400).json({ error: 'নোটিশের বাংলা শিরোনাম লিখুন (কমপক্ষে ৩ অক্ষর)।' });
    }
    const db = getDb();
    if (!Array.isArray(db.notices)) db.notices = [];
    const now = new Date().toISOString();
    const allowedPriority: NoticePriority[] = ['normal', 'important', 'urgent'];
    const noticePriority: NoticePriority = allowedPriority.includes(priority) ? priority : 'normal';
    const item: NoticeItem = {
      id: `ntc-${crypto.randomUUID().slice(0, 8)}`,
      titleBn: titleBn.trim().slice(0, 180),
      titleEn: typeof titleEn === 'string' && titleEn.trim() ? titleEn.trim().slice(0, 180) : undefined,
      bodyBn:
        typeof bodyBn === 'string' && bodyBn.trim()
          ? bodyBn.trim().slice(0, 1200)
          : titleBn.trim().slice(0, 180),
      bodyEn: typeof bodyEn === 'string' && bodyEn.trim() ? bodyEn.trim().slice(0, 1200) : undefined,
      priority: noticePriority,
      isActive: typeof isActive === 'boolean' ? isActive : true,
      pinned: Boolean(pinned),
      createdByUserId: req.authUser!.userId,
      createdByName: req.authUser!.fullName,
      createdAt: now,
      updatedAt: now,
    };
    db.notices.unshift(item);
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'NOTICE_CREATED',
      entity: 'notice',
      entityId: item.id,
      summary: `Created scrollable notice: ${item.titleBn}`,
    });
    await flushPersistentStore();
    res.status(201).json({ notice: item });
  });

  app.put('/api/notices/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const item = (db.notices || []).find((n) => n.id === req.params.id);
    if (!item) return res.status(404).json({ error: 'Notice not found.' });
    const { titleBn, titleEn, bodyBn, bodyEn, priority, isActive, pinned } = req.body || {};
    if (typeof titleBn === 'string' && titleBn.trim().length >= 3) {
      item.titleBn = titleBn.trim().slice(0, 180);
    }
    if (typeof titleEn === 'string') {
      item.titleEn = titleEn.trim() ? titleEn.trim().slice(0, 180) : undefined;
    }
    if (typeof bodyBn === 'string' && bodyBn.trim()) {
      item.bodyBn = bodyBn.trim().slice(0, 1200);
    }
    if (typeof bodyEn === 'string') {
      item.bodyEn = bodyEn.trim() ? bodyEn.trim().slice(0, 1200) : undefined;
    }
    if (priority === 'normal' || priority === 'important' || priority === 'urgent') {
      item.priority = priority;
    }
    if (typeof isActive === 'boolean') item.isActive = isActive;
    if (typeof pinned === 'boolean') item.pinned = pinned;
    item.updatedAt = new Date().toISOString();

    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'NOTICE_UPDATED',
      entity: 'notice',
      entityId: item.id,
      summary: `Updated notice ${item.titleBn} (active=${item.isActive})`,
    });
    await flushPersistentStore();
    res.json({ notice: item });
  });

  app.delete('/api/notices/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = (db.notices || []).findIndex((n) => n.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Notice not found.' });
    const [removed] = db.notices.splice(idx, 1);
    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'NOTICE_DELETED',
      entity: 'notice',
      entityId: removed.id,
      summary: `Deleted notice ${removed.titleBn}`,
    });
    await flushPersistentStore();
    res.json({ ok: true, deletedId: removed.id });
  });

  // ---------------------------------------------------------------------------
  // CREATOR PRIVATE NOTES — exact account ownership, server-side encryption
  // ---------------------------------------------------------------------------
  function privateNotesKey(): Buffer {
    const secret = process.env.PRIVATE_NOTES_ENCRYPTION_KEY || process.env.SESSION_SECRET;
    if (!secret || secret.trim().length < 32) {
      throw new Error('PRIVATE_NOTES_ENCRYPTION_KEY or a stable SESSION_SECRET (32+ chars) is required.');
    }
    return crypto.createHash('sha256').update(`seba-private-notes:v1:${secret}`).digest();
  }

  function encryptPrivateNote(value: { title: string; content: string }) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', privateNotesKey(), iv);
    const ciphertext = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
    return { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), ciphertext: ciphertext.toString('base64') };
  }

  function decryptPrivateNote(note: { iv: string; tag: string; ciphertext: string }): { title: string; content: string } {
    const decipher = crypto.createDecipheriv('aes-256-gcm', privateNotesKey(), Buffer.from(note.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(note.tag, 'base64'));
    const plaintext = Buffer.concat([decipher.update(Buffer.from(note.ciphertext, 'base64')), decipher.final()]).toString('utf8');
    return JSON.parse(plaintext) as { title: string; content: string };
  }

  function requireCreatorOwner(req: AuthedRequest, res: Response): boolean {
    const ctx = getAuthContext(req);
    if (!ctx) { res.status(401).json({ error: 'Authentication required.' }); return false; }
    if (ctx.role !== 'super_admin') { res.status(403).json({ error: 'Creator account access required.' }); return false; }
    req.authUser = ctx;
    return true;
  }

  app.get('/api/private-notes', (req: AuthedRequest, res) => {
    if (!requireCreatorOwner(req, res)) return;
    try {
      const db = getDb();
      if (!Array.isArray(db.privateNotes)) db.privateNotes = [];
      const items = db.privateNotes
        .filter((note) => note.ownerUserId === req.authUser!.userId)
        .map((note) => ({ id: note.id, ...decryptPrivateNote(note), createdAt: note.createdAt, updatedAt: note.updatedAt }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      res.json({ items });
    } catch (error) {
      console.error('Private notes read failed:', error instanceof Error ? error.message : 'unknown');
      res.status(503).json({ error: 'ব্যক্তিগত নোট নিরাপদভাবে খোলা যাচ্ছে না। সার্ভার Secret যাচাই করুন।' });
    }
  });

  app.post('/api/private-notes', (req: AuthedRequest, res) => {
    if (!requireCreatorOwner(req, res)) return;
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 180) : '';
      const content = typeof req.body?.content === 'string' ? req.body.content.slice(0, 100000) : '';
      if (!title) return res.status(400).json({ error: 'নোটের শিরোনাম লিখুন।' });
      const db = getDb();
      if (!Array.isArray(db.privateNotes)) db.privateNotes = [];
      const now = new Date().toISOString();
      const encrypted = encryptPrivateNote({ title, content });
      const note = { id: `pnote-${crypto.randomUUID()}`, ownerUserId: req.authUser!.userId, ...encrypted, createdAt: now, updatedAt: now };
      db.privateNotes.push(note);
      persistDb();
      appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PRIVATE_NOTE_CREATED', entity: 'private_note', entityId: note.id, summary: 'Created an owner-private note.' });
      res.status(201).json({ item: { id: note.id, title, content, createdAt: now, updatedAt: now } });
    } catch (error) {
      console.error('Private note save failed:', error instanceof Error ? error.message : 'unknown');
      res.status(503).json({ error: 'ব্যক্তিগত নোট নিরাপদভাবে সংরক্ষণ করা যায়নি। Server Secret যাচাই করুন।' });
    }
  });

  app.put('/api/private-notes/:id', (req: AuthedRequest, res) => {
    if (!requireCreatorOwner(req, res)) return;
    try {
      const db = getDb();
      if (!Array.isArray(db.privateNotes)) db.privateNotes = [];
      const note = db.privateNotes.find((item) => item.id === req.params.id && item.ownerUserId === req.authUser!.userId);
      if (!note) return res.status(404).json({ error: 'নোট পাওয়া যায়নি।' });
      const current = decryptPrivateNote(note);
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 180) : current.title;
      const content = typeof req.body?.content === 'string' ? req.body.content.slice(0, 100000) : current.content;
      if (!title) return res.status(400).json({ error: 'নোটের শিরোনাম লিখুন।' });
      const encrypted = encryptPrivateNote({ title, content });
      note.iv = encrypted.iv; note.tag = encrypted.tag; note.ciphertext = encrypted.ciphertext;
      note.updatedAt = new Date().toISOString();
      persistDb();
      appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PRIVATE_NOTE_UPDATED', entity: 'private_note', entityId: note.id, summary: 'Updated an owner-private note.' });
      res.json({ item: { id: note.id, title, content, createdAt: note.createdAt, updatedAt: note.updatedAt } });
    } catch (error) {
      console.error('Private note update failed:', error instanceof Error ? error.message : 'unknown');
      res.status(503).json({ error: 'ব্যক্তিগত নোট নিরাপদভাবে আপডেট করা যায়নি।' });
    }
  });

  app.delete('/api/private-notes/:id', (req: AuthedRequest, res) => {
    if (!requireCreatorOwner(req, res)) return;
    const db = getDb();
    if (!Array.isArray(db.privateNotes)) db.privateNotes = [];
    const index = db.privateNotes.findIndex((item) => item.id === req.params.id && item.ownerUserId === req.authUser!.userId);
    if (index < 0) return res.status(404).json({ error: 'নোট পাওয়া যায়নি।' });
    const [removed] = db.privateNotes.splice(index, 1);
    persistDb();
    appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PRIVATE_NOTE_DELETED', entity: 'private_note', entityId: removed.id, summary: 'Deleted an owner-private note.' });
    res.json({ ok: true });
  });

  return app;
}

async function startServer() {
  await initializePersistentStore();
  const app = createApp();
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SEBA BONDHU (CHARU) server running on http://0.0.0.0:${PORT}`);
  });
}

if (
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.mjs'))
) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
