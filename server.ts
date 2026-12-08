import crypto from 'node:crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import {
  calculateDistanceKm,
  createProviderMapCoordinateResolver,
  calculateProviderRatingStats,
  calculateQuotationTotal,
  canTransitionBookingStatus,
  computeAdminAnalytics,
  formatLocationResult,
  isAdminRole,
  isProviderInLocationScope,
  matchesServiceLocationFilter,
  normalizeBdPhone,
  normalizeSearchText,
  searchLocations,
  resolveProviderMapCoordinates,
  resolveProviderSearchRadiusKm,
  validateReviewSubmission,
} from './src/lib/domain';
import type {
  Booking,
  BookingStatus,
  ComplaintTicket,
  LocationType,
  BangladeshLocation,
  NoticeItem,
  NoticePriority,
  PasswordResetRequest,
  ProviderProfile,
  ProviderCandidate,
  ServiceCategory,
  ServiceLocationType,
  UserRole,
} from './src/lib/types';
import { runGroundedAiAssistant } from './src/server/gemini';
import { validateDatabaseBackupEnvelope } from './src/server/backupValidation';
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
  getPersistenceStatus,
  backupCurrentDatabaseState,
  replaceDatabaseState,
  type DatabaseState,
} from './src/server/store';

dotenv.config();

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
  if (!user || user.accountStatus === 'suspended' || user.archivedAt) return null;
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
  const db = getDb();
  const pathName = req.path;
  const moduleForPath = pathName.startsWith('/api/admin/analytics') ? 'analytics'
    : pathName.startsWith('/api/admin/branches') ? 'branches'
    : pathName.startsWith('/api/admin/providers') || pathName.startsWith('/api/admin/workers') ? 'providers'
    : pathName.startsWith('/api/admin/reviews') ? 'reviews'
    : pathName.startsWith('/api/admin/categories') ? 'categories'
    : pathName.startsWith('/api/admin/locations') ? 'locations'
    : pathName.startsWith('/api/admin/users') || pathName.startsWith('/api/admin/admins') ? 'users'
    : pathName.startsWith('/api/admin/complaints') ? 'complaints'
    : pathName.startsWith('/api/admin/audit-logs') ? 'audit'
    : pathName.startsWith('/api/admin/notifications') ? 'notifications'
    : pathName.startsWith('/api/admin/backups') ? 'backup'
    : pathName.startsWith('/api/admin/ai') ? 'ai'
    : 'overview';
  if (db.systemConfig.moduleEnabled?.[moduleForPath] === false) return res.status(403).json({ error: 'এই মডিউলটি বর্তমানে Super Admin দ্বারা বন্ধ রাখা হয়েছে।' });
  const allowedModules = db.systemConfig.roleModulePermissions?.[ctx.role];
  if (Array.isArray(allowedModules) && !allowedModules.includes(moduleForPath) && ctx.role !== 'super_admin') {
    return res.status(403).json({ error: 'এই মডিউল ব্যবহারের অনুমতি আপনার নেই।' });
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
  await persistDb();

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

const requestBuckets = new Map<string, { count: number; resetAt: number }>();

function allowRequest(req: Request, key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucketKey = `${key}:${req.ip || req.socket.remoteAddress || 'unknown'}`;
  const current = requestBuckets.get(bucketKey);
  if (!current || current.resetAt <= now) {
    requestBuckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return true;
  }
  current.count += 1;
  return current.count <= limit;
}

function requireRequestBudget(key: string, limit: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!allowRequest(req, key, limit, windowMs)) {
      return res.status(429).json({ error: 'অনেকগুলো অনুরোধ হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' });
    }
    next();
  };
}

function publicOrigin(req: Request): string | null {
  const configured = process.env.PUBLIC_ORIGIN?.trim().replace(/\/$/, '');
  if (configured && /^https:\/\//i.test(configured)) return configured;
  const host = String(req.get('host') || '').toLowerCase();
  if (host === 'seba-bondhu-charu-preview.onrender.com') return 'https://seba-bondhu-charu-preview.onrender.com';
  return null;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
    next();
  });
  app.use(express.json({ limit: '5mb' }));
  app.use((req, res, next) => {
    const sendJson = res.json.bind(res);
    // Auth session endpoints await createSessionForUser(), which persists the
    // session before responding. Skip the duplicate response-level DB flush.
    const sessionPersistedByAuthHandler = new Set([
      '/api/auth/register',
      '/api/auth/login',
      '/api/auth/refresh',
      '/api/auth/setup-creator',
    ]).has(req.path);
    // Read-only API responses must never rewrite the entire JSONB app_state.
    // With the Preview database holding several MB of state, flushing on every
    // GET made login-adjacent discovery requests unnecessarily slow.
    const readOnlyRequest = req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS';
    res.json = ((body: unknown) => {
      if (sessionPersistedByAuthHandler || readOnlyRequest) {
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
    const persistence = getPersistenceStatus();
    const healthy =
      !persistence.lastError &&
      (process.env.NODE_ENV !== 'production' || persistence.backend === 'neon');
    res.status(healthy ? 200 : 503).json({
      ok: healthy,
      service: 'seba-bondhu-charu',
      persistence: {
        backend: persistence.backend,
        revision: persistence.revision,
        healthy,
      },
    });
  });

  // These must be declared before the SPA fallback so crawlers never receive index.html.
  app.get('/robots.txt', (req, res) => {
    const origin = publicOrigin(req);
    res.type('text/plain').send([
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      ...(origin ? [`Sitemap: ${origin}/sitemap.xml`] : []),
      '',
    ].join('\n'));
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = publicOrigin(req);
    if (!origin) return res.status(503).type('text/plain').send('Sitemap origin is not configured.');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`);
  });

  // ---------------------------------------------------------------------------
  // AUTH ROUTES (STRICTLY NO OTP)
  // ---------------------------------------------------------------------------
  app.post('/api/auth/register', requireRequestBudget('auth-register', 10, 10 * 60 * 1000), async (req, res) => {
    const { fullName, shopName, profileImageUrl, phone, phoneNumbers, password, confirmPassword, role, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, postOfficeName, postOfficeCode, detailedAddress, startingWage, acceptedTerms, mapLat, mapLng, mapLocationPrecision } = req.body || {};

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
    const normalizedPhoneNumbers: string[] = [];
    for (const raw of [phoneRes.normalized, ...(Array.isArray(phoneNumbers) ? phoneNumbers : [])]) {
      const parsed = normalizeBdPhone(String(raw || ''));
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'মোবাইল নম্বর সঠিক নয়।' });
      if (!normalizedPhoneNumbers.includes(parsed.normalized)) normalizedPhoneNumbers.push(parsed.normalized);
      if (normalizedPhoneNumbers.length >= 5) break;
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
    if (requestedRole === 'shop_owner' && (typeof shopName !== 'string' || shopName.trim().length < 2)) {
      return res.status(400).json({ error: 'প্রতিষ্ঠান / দোকানের নাম কমপক্ষে ২ অক্ষরে লিখুন।' });
    }

    const db = getDb();
    const existing = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
    if (existing) {
      return res.status(409).json({
        error:
          'এই মোবাইল নম্বরে ইতোমধ্যে একটি অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন অথবা পাসওয়ার্ড রিকভারির জন্য অ্যাডমিন সহায়তা অনুরোধ করুন।',
      });
    }

    const parsedMapLat = mapLat === null || mapLat === undefined || mapLat === '' ? null : Number(mapLat);
    const parsedMapLng = mapLng === null || mapLng === undefined || mapLng === '' ? null : Number(mapLng);
    if ((parsedMapLat === null) !== (parsedMapLng === null) || (parsedMapLat !== null && (!Number.isFinite(parsedMapLat) || !Number.isFinite(parsedMapLng) || parsedMapLat < 20.5 || parsedMapLat > 26.8 || parsedMapLng! < 88 || parsedMapLng! > 93))) {
      return res.status(400).json({ error: 'সঠিক Bangladesh Latitude (20.5–26.8) ও Longitude (88–93) দুটোই দিন।' });
    }
    const now = new Date().toISOString();
    const newUserId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const userRecord = {
      id: newUserId,
      fullName: fullName.trim(),
      profileImageUrl: typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000 ? profileImageUrl : undefined,
      phoneNormalized: phoneRes.normalized || '',
      phoneNumbers: normalizedPhoneNumbers,
      passwordHash: hashPassword(password),
      role: requestedRole,
      phoneVerificationStatus: 'unverified' as const,
      accountStatus: 'active' as const,
      locationId: typeof locationId === 'string' && locationId ? locationId : null,
      divisionId: typeof divisionId === 'string' ? divisionId : null,
      districtId: typeof districtId === 'string' ? districtId : null,
      upazilaId: typeof upazilaId === 'string' ? upazilaId : null,
      policeStationId: typeof policeStationId === 'string' ? policeStationId : null,
      policeStationName: typeof policeStationName === 'string' ? policeStationName.trim().slice(0,120) : '',
      municipalityId: typeof municipalityId === 'string' ? municipalityId : null,
      cityCorporationId: typeof cityCorporationId === 'string' ? cityCorporationId : null,
      unionOrAreaId: typeof unionOrAreaId === 'string' ? unionOrAreaId : null,
      wardId: typeof wardId === 'string' ? wardId : null,
      wardName: typeof wardName === 'string' ? wardName.trim().slice(0,80) : '',
      localAreaName: typeof localAreaName === 'string' ? localAreaName.trim().slice(0,160) : '',
      villageName: typeof villageName === 'string' ? villageName.trim().slice(0, 160) : '',
      stationName: typeof stationName === 'string' ? stationName.trim().slice(0, 120) : '',
      postOfficeName: typeof postOfficeName === 'string' ? postOfficeName.trim().slice(0, 160) : '',
      postOfficeCode: typeof postOfficeCode === 'string' ? postOfficeCode.trim().slice(0, 20) : '',
      detailedAddress: typeof detailedAddress === 'string' ? detailedAddress.trim().slice(0, 500) : '',
      mapLat: parsedMapLat,
      mapLng: parsedMapLng,
      startingWage: startingWage === null || startingWage === undefined || startingWage === '' ? null : Math.max(0, Number(startingWage) || 0),
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(userRecord);

    // Detect possible unclaimed profile matches, but never attach them without ownership verification.
    if (requestedRole === 'provider' || requestedRole === 'shop_owner') {
      const expectedEntityKind = requestedRole === 'shop_owner' ? 'shop' : 'worker';
      const unclaimedMatch = db.providers.find((p) => p.phoneNormalized === userRecord.phoneNormalized && p.entityKind === expectedEntityKind && (!p.userId || p.userId === 'community-unclaimed') && p.verificationStatus !== 'suspended');
      if (unclaimedMatch) {
        // A matching phone is not proof of ownership because registration has no OTP.
        // Preserve the community profile as unclaimed and send the new profile to manual review.
        appendAuditLog({
          actorId: newUserId,
          actorName: userRecord.fullName,
          actorRole: requestedRole,
          action: 'PROVIDER_CLAIM_REQUIRES_MANUAL_REVIEW',
          entity: 'provider',
          entityId: unclaimedMatch.id,
          summary: 'A new account matched an unclaimed community profile by phone. Automatic linking was blocked; manual ownership review is required.',
        });
      }
      {
      const loc = [
        userRecord.locationId, userRecord.wardId, userRecord.unionOrAreaId,
        userRecord.municipalityId, userRecord.cityCorporationId,
        userRecord.policeStationId, userRecord.upazilaId, userRecord.districtId, userRecord.divisionId,
      ].filter((id): id is string => typeof id === 'string' && id.length > 0)
        .map((id) => db.locations.find((location) => location.id === id))
        .find((location) => Boolean(location)) || null;
      const newProv: ProviderProfile = {
        id: `prv-${crypto.randomUUID().slice(0, 8)}`,
        userId: newUserId,
        entityKind: requestedRole === 'shop_owner' ? 'shop' : 'worker',
        displayName: requestedRole === 'shop_owner' ? String(shopName).trim().slice(0, 120) : userRecord.fullName,
        profileImageUrl: userRecord.profileImageUrl,
        shopName: requestedRole === 'shop_owner' ? String(shopName).trim().slice(0, 120) : undefined,
        ownerName: requestedRole === 'shop_owner' ? userRecord.fullName : undefined,
        phoneNormalized: userRecord.phoneNormalized,
        phoneNumbers: userRecord.phoneNumbers,
        bioBn: 'নতুন নিবন্ধিত প্রোভাইডার প্রোফাইল — অনুগ্রহ করে দক্ষতা ও সেবার এলাকা আপডেট করুন।',
        bioEn: 'Newly registered provider profile.',
        categoryIds: ['cat-other'],
        skills: [],
        experienceYears: 1,
        serviceMode: requestedRole === 'shop_owner' ? 'shop' : 'home',
        divisionId: userRecord.divisionId || loc?.divisionId || '',
        districtId: userRecord.districtId || loc?.districtId || '',
        upazilaId: userRecord.upazilaId || loc?.upazilaId || null,
        policeStationId: userRecord.policeStationId || (loc?.type === 'police_station' ? loc.id : null),
        unionOrAreaId: userRecord.unionOrAreaId || (['union', 'municipality', 'ward', 'city_corporation'].includes(loc?.type || '') ? loc?.id || null : null),
        addressBn: [userRecord.villageName, userRecord.postOfficeName, userRecord.postOfficeCode, userRecord.detailedAddress, loc?.nameBn].filter(Boolean).join(', ') || 'বাংলাদেশ',
        addressEn: loc ? loc.nameEn : 'Bangladesh',
        lat: parsedMapLat !== null ? parsedMapLat : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lat : null,
        lng: parsedMapLng !== null ? parsedMapLng : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lng : null,
        mapLocationPrecision: parsedMapLat !== null ? (mapLocationPrecision === 'exact' ? 'exact' : 'area') : loc ? 'area' : undefined,
        serviceAreaIds: loc ? [loc.id] : [],
        maxTravelRadiusKm: requestedRole === 'shop_owner' ? 0 : 10,
        travelFeeBase: requestedRole === 'shop_owner' ? 0 : 100,
        travelFeePolicy: 'আলোচনা সাপেক্ষে',
        baseRate: userRecord.startingWage ?? 0,
        quotationPolicy: 'কাজের ধরন অনুযায়ী কোটেশন',
        openingHours: 'সকাল ৯:০০ – রাত ৮:০০',
        appointmentRequired: false,
        availableNow: true,
        workingDays: ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
        verificationStatus: 'pending_review',
        possibleDuplicateProviderId: unclaimedMatch?.id,
        profileClaimReviewStatus: unclaimedMatch ? 'pending_manual_review' : undefined,
        source: 'self_registered',
        ratingAvg: 0,
        reviewCount: 0,
        completedJobs: 0,
        createdAt: now,
        updatedAt: now,
      };
      db.providers.push(newProv);
      }
    }

    await persistDb();
    const tokens = await createSessionForUser(userRecord.id, userRecord.role);
    setRefreshCookie(res, tokens);
    res.status(201).json({
      user: sanitizeUser(userRecord),
      ...tokens,
    });
  });

  app.post('/api/auth/login', requireRequestBudget('auth-login', 12, 10 * 60 * 1000), async (req, res) => {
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
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      recordLoginFailure(phoneRes.normalized);
      return res.status(401).json({ error: 'মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।' });
    }

    if (user.archivedAt) return res.status(403).json({ error: 'এই অ্যাকাউন্টটি আর্কাইভ করা হয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।' });
    if (user.accountStatus === 'suspended') {
      return res.status(403).json({ error: 'এই অ্যাকাউন্টটি সাময়িকভাবে স্থগিত রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।' });
    }

    clearLoginFailures(phoneRes.normalized);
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
    if (!user || user.accountStatus === 'suspended' || user.archivedAt) {
      return res.status(403).json({ error: 'Account inactive or archived.' });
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
      await persistDb();
    }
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
    const canClaimInitialCreator = process.env.NODE_ENV !== 'production' && !hasConfiguredSetupCode && !db.creatorSetupClaimed;
    res.json({
      canClaimInitialCreator,
      requiresSetupCode: hasConfiguredSetupCode,
      creatorSetupClaimed: Boolean(db.creatorSetupClaimed),
      demoMode: !isProductionCleanMode(),
    });
  });

  app.post('/api/auth/setup-creator', requireRequestBudget('auth-setup-creator', 5, 10 * 60 * 1000), async (req, res) => {
    const { fullName, phone, phoneNumbers, email, password, confirmPassword, setupCode, profileImageUrl, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, detailedAddress, mapLat, mapLng } = req.body || {};
    const creatorLat = mapLat == null || mapLat === '' ? null : Number(mapLat); const creatorLng = mapLng == null || mapLng === '' ? null : Number(mapLng);
    if ((creatorLat === null) !== (creatorLng === null) || (creatorLat !== null && (creatorLng === null || !Number.isFinite(creatorLat) || !Number.isFinite(creatorLng) || creatorLat < 20.5 || creatorLat > 26.8 || creatorLng < 88 || creatorLng > 93))) return res.status(400).json({error:'সঠিক Bangladesh GPS স্থানাঙ্ক দিন।'});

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
    const normalizedPhoneNumbers: string[] = [];
    for (const rawPhone of [phoneRes.normalized, ...(Array.isArray(phoneNumbers) ? phoneNumbers : [])]) {
      const normalized = normalizeBdPhone(String(rawPhone || ''));
      if (!normalized.valid || !normalized.normalized) return res.status(400).json({ error: normalized.error || 'অতিরিক্ত মোবাইল নম্বর সঠিক নয়।' });
      if (!normalizedPhoneNumbers.includes(normalized.normalized)) normalizedPhoneNumbers.push(normalized.normalized);
      if (normalizedPhoneNumbers.length >= 5) break;
    }

    const db = getDb();
    if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_SETUP_CODE?.trim()) {
      return res.status(503).json({ error: 'Production creator setup is disabled until ADMIN_SETUP_CODE is configured.' });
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

    const existing = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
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
      profileImageUrl: typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000 ? profileImageUrl : undefined,
      phoneNormalized: phoneRes.normalized || '',
      phoneNumbers: normalizedPhoneNumbers,
      email: typeof email === 'string' && email.trim() ? email.trim().slice(0, 120) : undefined,
      passwordHash: hashPassword(password),
      role: 'super_admin' as const,
      phoneVerificationStatus: 'admin_verified' as const,
      accountStatus: 'active' as const,
      locationId: typeof locationId==='string'&&locationId?locationId:null,
      divisionId:divisionId||null, districtId:districtId||null, upazilaId:upazilaId||null, policeStationId:policeStationId||null, policeStationName:typeof policeStationName==='string'?policeStationName.slice(0,120):undefined, municipalityId:municipalityId||null, cityCorporationId:cityCorporationId||null, unionOrAreaId:unionOrAreaId||null, wardId:wardId||null, wardName:typeof wardName==='string'?wardName.slice(0,80):undefined, localAreaName:typeof localAreaName==='string'?localAreaName.slice(0,160):undefined, villageName:typeof villageName==='string'?villageName.slice(0,160):undefined, stationName:typeof stationName==='string'?stationName.slice(0,120):undefined, detailedAddress:typeof detailedAddress==='string'?detailedAddress.slice(0,500):undefined, mapLat:creatorLat, mapLng:creatorLng,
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

  app.put('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const { fullName, email, phoneNumbers, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, detailedAddress, profileImageUrl, mapLat, mapLng } = req.body || {};
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      user.fullName = fullName.trim().slice(0, 100);
    }
    if (typeof email === 'string') {
      user.email = email.trim() ? email.trim().slice(0, 120) : undefined;
    }
    if (Array.isArray(phoneNumbers)) {
      const normalizedPhones: string[] = [];
      for (const raw of phoneNumbers.slice(0,5)) {
        const parsed = normalizeBdPhone(String(raw || ''));
        if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'মোবাইল নম্বর সঠিক নয়।' });
        if (!normalizedPhones.includes(parsed.normalized)) normalizedPhones.push(parsed.normalized);
      }
      if (normalizedPhones.length && normalizedPhones[0] !== user.phoneNormalized) return res.status(400).json({ error: 'প্রথম নম্বরটি আপনার বর্তমান প্রধান মোবাইল নম্বর হতে হবে।' });
      user.phoneNumbers = normalizedPhones;
      const linkedProvider = db.providers.find(provider => provider.userId === user.id);
      if (linkedProvider) {
        linkedProvider.phoneNumbers = [...normalizedPhones];
        linkedProvider.altPhone = normalizedPhones[1];
        linkedProvider.updatedAt = new Date().toISOString();
      }
    }
    if (locationId === null || typeof locationId === 'string') user.locationId = locationId || null;
    for (const [key,value] of Object.entries({divisionId,districtId,upazilaId,policeStationId,cityCorporationId,unionOrAreaId,wardId})) if (value === null || typeof value === 'string') (user as any)[key] = value || null;
    if (typeof policeStationName === 'string') user.policeStationName = policeStationName.trim().slice(0,120);
    if (municipalityId !== undefined) user.municipalityId = municipalityId || null;
    if (typeof wardName === 'string') user.wardName = wardName.trim().slice(0,80);
    if (typeof localAreaName === 'string') user.localAreaName = localAreaName.trim().slice(0,160);
    if (typeof villageName === 'string') user.villageName = villageName.trim().slice(0,160);
    if (typeof stationName === 'string') user.stationName = stationName.trim().slice(0,120);
    if (typeof detailedAddress === 'string') user.detailedAddress = detailedAddress.trim().slice(0,500);
    if (mapLat !== undefined || mapLng !== undefined) {
      const lat = mapLat === null || mapLat === '' ? null : Number(mapLat);
      const lng = mapLng === null || mapLng === '' ? null : Number(mapLng);
      if (lat === null && lng === null) { user.mapLat = null; user.mapLng = null; }
      else if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < 20.5 || lat > 26.8 || lng < 88 || lng > 93) {
        return res.status(400).json({ error: 'সঠিক Bangladesh Latitude (20.5–26.8) ও Longitude (88–93) দুটোই দিন।' });
      } else { user.mapLat = lat; user.mapLng = lng; }
    }
    if (typeof profileImageUrl === 'string' && profileImageUrl.length <= 950_000 && (profileImageUrl === '' || /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl))) {
      user.profileImageUrl = profileImageUrl || undefined;
      const linkedProvider = db.providers.find((provider) => provider.userId === user.id);
      if (linkedProvider) {
        linkedProvider.profileImageUrl = user.profileImageUrl;
        linkedProvider.updatedAt = new Date().toISOString();
      }
    }
    user.updatedAt = new Date().toISOString();
    await persistDb();
    res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/auth/favorites/:providerId', requireAuth, async (req: AuthedRequest, res) => {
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
    await persistDb();
    res.json({ savedProviderIds: next, user: sanitizeUser(user) });
  });

  // Admin-assisted password reset (NO OTP)
  app.post('/api/auth/password-reset/request', requireRequestBudget('auth-password-reset', 5, 10 * 60 * 1000), async (req, res) => {
    const { phone, reason } = req.body || {};
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const db = getDb();
    const user = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
    if (!user) {
      // Do not leak account existence bluntly, still create safe guidance response
      return res.json({
        ok: true,
        message: 'আপনার রিকভারি অনুরোধ নথিভুক্ত হয়েছে। যাচাইয়ের পর অ্যাডমিন আপনার সাথে যোগাযোগ করবেন।',
      });
    }
    const resetReq: PasswordResetRequest = {
      id: `pwr-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      phoneNormalized: user.phoneNormalized,
      fullName: user.fullName,
      reason: String(reason || 'পাসওয়ার্ড ভুলে গেছেন — অ্যাডমিন যাচাইয়ের অনুরোধ').slice(0, 300),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.passwordResetRequests.unshift(resetReq);
    await persistDb();
    res.json({
      ok: true,
      requestId: resetReq.id,
      message: 'অ্যাডমিন-সহায়তা পাসওয়ার্ড রিকভারি অনুরোধ জমা হয়েছে (OTP ছাড়া)।',
    });
  });

  app.post('/api/auth/password-reset/complete', requireAuth, async (req: AuthedRequest, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (!currentPassword || !(await verifyPassword(String(currentPassword), user.passwordHash))) {
      return res.status(403).json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' });
    }
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    user.updatedAt = new Date().toISOString();
    await persistDb();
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

  app.get('/api/locations/children', (req, res) => {
    const validTypes = new Set<LocationType>([
      'division',
      'district',
      'upazila',
      'police_station',
      'union',
      'municipality',
      'city_corporation',
      'ward',
      'village',
      'post_office',
    ]);
    const types = String(req.query.types || '')
      .split(',')
      .filter((type): type is LocationType => validTypes.has(type as LocationType));
    const parentId = req.query.parent_id ? String(req.query.parent_id) : null;
    const db = getDb();
    const map = new Map(db.locations.map((location) => [location.id, location]));
    const items = db.locations
      .filter(
        (location) =>
          location.status === 'active' &&
          types.includes(location.type) &&
          (parentId ? location.parentId === parentId : location.type === 'division')
      )
      .sort((a, b) => String(a.nameBn || '').localeCompare(String(b.nameBn || ''), 'bn'))
      .map((location) => formatLocationResult(location, map));
    res.json({ items });
  });

  app.get('/api/locations/nearby', (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
      lat < 20.5 || lat > 26.8 || lng < 88 || lng > 93) {
      return res.status(400).json({ error: 'Valid Bangladesh GPS coordinates are required.' });
    }
    const db = getDb();
    const eligibleTypes = new Set<LocationType>([
      'upazila', 'police_station', 'city_corporation', 'municipality', 'union', 'ward', 'village',
    ]);
    const typePriority: Record<string, number> = {
      village: 7, ward: 6, union: 5, municipality: 4,
      city_corporation: 4, police_station: 3, upazila: 2,
    };
    const uniqueByPoint = new Map<string, { location: BangladeshLocation; distanceKm: number }>();
    for (const location of db.locations) {
      if (location.status !== 'active' || !eligibleTypes.has(location.type) ||
        typeof location.lat !== 'number' || typeof location.lng !== 'number' ||
        !Number.isFinite(location.lat) || !Number.isFinite(location.lng) ||
        location.lat < 20.5 || location.lat > 26.8 || location.lng < 88 || location.lng > 93) continue;
      const pointKey = `${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;
      const candidate = { location, distanceKm: calculateDistanceKm(lat, lng, location.lat, location.lng) };
      const existing = uniqueByPoint.get(pointKey);
      if (!existing || (typePriority[location.type] || 0) > (typePriority[existing.location.type] || 0)) {
        uniqueByPoint.set(pointKey, candidate);
      }
    }
    const map = new Map(db.locations.map((location) => [location.id, location]));
    const items = [...uniqueByPoint.values()]
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 5)
      .map(({ location }) => formatLocationResult(location, map));
    res.json({ items });
  });

  app.get('/api/locations/hierarchy', (req, res) => {
    const db = getDb();
    const map = new Map(db.locations.map((l) => [l.id, l]));
    const includeAll = req.query.include_all === '1' && isAdminRole(getAuthContext(req)?.role || 'customer');
    res.json({ items: db.locations.filter((l) => includeAll || l.status === 'active').map((l) => formatLocationResult(l, map)) });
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
  app.get('/api/providers/nearby', (req, res) => {
    const db = getDb();
    const resolveCoordinates = createProviderMapCoordinateResolver(db.locations);
    const q = normalizeSearchText(String(req.query.q || ''));
    const qTokens = q.split(' ').filter(Boolean);
    const categoryId = req.query.category_id ? String(req.query.category_id) : '';
    const locationId = req.query.location_id ? String(req.query.location_id) : '';
    const areaLocationId = req.query.area_location_id ? String(req.query.area_location_id) : '';
    const policeStationId = req.query.police_station_id ? String(req.query.police_station_id) : '';
    const areaLocation = areaLocationId ? db.locations.find((l) => l.id === areaLocationId) || null : null;
    const policeStation = policeStationId ? db.locations.find((l) => l.id === policeStationId) || null : null;
    const serviceMode = (req.query.service_mode ? String(req.query.service_mode) : 'all') as
      | ServiceLocationType
      | 'all';
    const verifiedOnly = req.query.verified_only === '1';
    const availableNow = req.query.available_now === '1';
    const entityKind = req.query.entity_kind ? String(req.query.entity_kind) : '';
    const minRating = Number(req.query.min_rating || 0);
    const maxPrice = Number(req.query.max_price || 0);
    const lat = req.query.lat ? Number(req.query.lat) : null;
    const lng = req.query.lng ? Number(req.query.lng) : null;

    const selectedLocation = locationId ? db.locations.find((l) => l.id === locationId) || null : null;
    const selectedPointIsValid = Boolean(selectedLocation &&
      typeof selectedLocation.lat === 'number' && typeof selectedLocation.lng === 'number' &&
      Number.isFinite(selectedLocation.lat) && Number.isFinite(selectedLocation.lng) &&
      selectedLocation.lat >= 20.5 && selectedLocation.lat <= 26.8 &&
      selectedLocation.lng >= 88 && selectedLocation.lng <= 93);
    const selectedPoint = selectedPointIsValid ? selectedLocation : null;
    const refLat = lat ?? selectedPoint?.lat ?? null;
    const refLng = lng ?? selectedPoint?.lng ?? null;
    // A selected address defaults to 25 km unless the user explicitly chooses
    // "any distance". Invalid radius values are rejected instead of silently
    // producing an empty result set.
    const radiusResult = resolveProviderSearchRadiusKm(req.query.radius_km, Boolean(selectedLocation));
    if (!radiusResult.valid) {
      return res.status(400).json({ error: 'দূরত্ব ১ থেকে ৫০০ কিমির মধ্যে দিন, অথবা যেকোনো দূরত্ব নির্বাচন করুন।' });
    }
    const effectiveRadiusKm = radiusResult.radiusKm;

    const matchingLocIds = q
      ? new Set(searchLocations(db.locations, q).map((r) => r.location.id))
      : new Set<string>();

    // Build per-request lookup maps once. The old hot path scanned all categories
    // and all users separately for every provider returned by Nearby Search.
    const categoryNamesById = new Map(db.categories.map((category) => [
      category.id,
      `${category.nameBn} ${category.nameEn}`,
    ]));
    const userAvatarById = new Map(db.users.map((user) => [user.id, user.profileImageUrl]));
    const results = db.providers
      .filter((p) => {
        if (p.verificationStatus === 'suspended' || p.verificationStatus === 'rejected') return false;
        if (entityKind && p.entityKind !== entityKind) return false;
        if (verifiedOnly && p.verificationStatus !== 'verified') return false;
        if (availableNow && !p.availableNow) return false;
        if (categoryId && !p.categoryIds.includes(categoryId)) return false;
        if (!matchesServiceLocationFilter(p.serviceMode, serviceMode)) return false;
        if (minRating > 0 && (p.reviewCount === 0 || p.ratingAvg < minRating)) return false;
        if (maxPrice > 0 && p.baseRate > maxPrice) return false;
        if (areaLocation && !isProviderInLocationScope(p, areaLocation)) return false;
        if (policeStation && !isProviderInLocationScope(p, policeStation)) return false;
        if (selectedLocation && !isProviderInLocationScope(p, selectedLocation)) {
          if (refLat === null || refLng === null) return false;
          const resolved = resolveCoordinates(p);
          if (resolved.lat === null || resolved.lng === null) return false;
          const dist = calculateDistanceKm(refLat, refLng, resolved.lat, resolved.lng);
          if (effectiveRadiusKm !== null && dist > effectiveRadiusKm) return false;
        }
        if (q) {
          const catNames = p.categoryIds
            .map((id) => categoryNamesById.get(id) || '')
            .join(' ');
          const haystack = normalizeSearchText(
            `${p.displayName} ${p.shopName || ''} ${p.bioBn} ${p.bioEn} ${p.addressBn} ${p.addressEn} ${p.wardName || ''} ${p.municipalityId || ''} ${p.localAreaName || ''} ${p.villageName || ''} ${p.stationName || ''} ${p.skills.join(' ')} ${catNames}`
          );
          const locMatch =
            matchingLocIds.has(p.policeStationId || '') ||
            matchingLocIds.has(p.cityCorporationId || '') ||
            matchingLocIds.has(p.municipalityId || '') ||
            matchingLocIds.has(p.wardId || '') ||
            matchingLocIds.has(p.upazilaId || '') ||
            matchingLocIds.has(p.unionOrAreaId || '') ||
            p.serviceAreaIds.some((id) => matchingLocIds.has(id));
          const textMatch = qTokens.every((token) => haystack.includes(token));
          if (!textMatch && !locMatch) return false;
        }
        return true;
      })
      .map((p) => {
        const mapCoordinates = resolveCoordinates(p);
        const hasResolvedCoordinates = mapCoordinates.lat !== null && mapCoordinates.lng !== null;
        const distanceKm =
          refLat !== null && refLng !== null && hasResolvedCoordinates
            ? calculateDistanceKm(refLat, refLng, mapCoordinates.lat as number, mapCoordinates.lng as number)
            : null;
        return {
          ...p,
          // Fall back to the linked account avatar for legacy profiles missing a provider-level copy.
          profileImageUrl: p.profileImageUrl || userAvatarById.get(p.userId),
          lat: mapCoordinates.lat,
          lng: mapCoordinates.lng,
          mapLocationPrecision: mapCoordinates.precision,
          distanceKm,
        };
      })
      .filter((p) => {
        // Coordinate-less providers in the customer's selected administrative
        // area must remain visible. Only records outside that area need a
        // resolved point to prove they fall within the requested radius.
        if (effectiveRadiusKm !== null && refLat !== null && refLng !== null) {
          if (p.distanceKm !== null) return p.distanceKm <= effectiveRadiusKm;
          return Boolean(
            (selectedLocation && isProviderInLocationScope(p, selectedLocation)) ||
            (areaLocation && isProviderInLocationScope(p, areaLocation)) ||
            (policeStation && isProviderInLocationScope(p, policeStation))
          );
        }
        return true;
      })
      .sort((a, b) => {
        // Nearest means distance-first; verification and rating only break ties.
        if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
          return a.distanceKm - b.distanceKm;
        }
        if (a.distanceKm !== null && b.distanceKm === null) return -1;
        if (a.distanceKm === null && b.distanceKm !== null) return 1;
        if (a.verificationStatus === 'verified' && b.verificationStatus !== 'verified') return -1;
        if (b.verificationStatus === 'verified' && a.verificationStatus !== 'verified') return 1;
        return b.ratingAvg - a.ratingAvg;
      });

    res.json({ items: results });
  });

  app.get('/api/shops/nearby', (req, res) => {
    const db = getDb();
    const resolveCoordinates = createProviderMapCoordinateResolver(db.locations);
    const userAvatarById = new Map(db.users.map((user) => [user.id, user.profileImageUrl]));
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;
    const hasReference = lat !== null && lng !== null &&
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= 20.5 && lat <= 26.8 && lng >= 88 && lng <= 93;
    const shops = db.providers
      .filter((p) => p.entityKind === 'shop' && p.verificationStatus !== 'suspended' && p.verificationStatus !== 'rejected')
      .map((p) => {
        const point = resolveCoordinates(p);
        const distanceKm = hasReference && point.lat !== null && point.lng !== null
          ? calculateDistanceKm(lat as number, lng as number, point.lat, point.lng)
          : null;
        return { ...p, profileImageUrl: p.profileImageUrl || userAvatarById.get(p.userId), lat: point.lat, lng: point.lng, mapLocationPrecision: point.precision, distanceKm };
      })
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
        if (a.distanceKm !== null) return -1;
        if (b.distanceKm !== null) return 1;
        return b.ratingAvg - a.ratingAvg;
      });
    res.json({ items: shops });
  });

  app.get('/api/providers/mine', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.authUser!.userId;
    const items = db.providers.filter((p) => p.userId === uid || p.submittedByUserId === uid)
      .map((p) => ({ ...p, profileImageUrl: p.profileImageUrl || db.users.find((user) => user.id === p.userId)?.profileImageUrl }));
    res.json({ items });
  });

  app.post('/api/providers/community', requireAuth, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const {
      entityKind,
      displayName,
      ownerName,
      phone,
      altPhone,
      phoneNumbers,
      categoryIds,
      serviceMode,
      locationId,
      divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName,
      addressBn,
      mapLat,
      mapLng,
      mapLocationPrecision,
      baseRate,
      skills,
      travelFeeBase,
      openingHours,
      bioBn,
      profileImageUrl,
      isPublicInstitution: publicInstitutionFlag,
    } = req.body || {};

    if (!displayName || typeof displayName !== 'string' || displayName.trim().length < 2) {
      return res.status(400).json({ error: 'কর্মী বা প্রতিষ্ঠানের নাম লিখুন (কমপক্ষে ২ অক্ষর)।' });
    }
    const kind = entityKind === 'shop' ? 'shop' : 'worker';
    const isPublicInstitution = publicInstitutionFlag === true;
    if (kind === 'shop' && !isPublicInstitution && (typeof ownerName !== 'string' || ownerName.trim().length < 2)) {
      return res.status(400).json({ error: 'প্রতিষ্ঠান / দোকানের মালিক বা দায়িত্বপ্রাপ্ত ব্যক্তির নাম কমপক্ষে ২ অক্ষরে লিখুন।' });
    }
    const phoneRes = typeof phone === 'string' && phone.trim()
      ? normalizeBdPhone(phone)
      : { valid: isPublicInstitution, normalized: isPublicInstitution ? '' : null, error: 'মোবাইল নম্বর দিন অথবা সরকারি/জনসেবা প্রতিষ্ঠান হিসেবে চিহ্নিত করুন।' };
    if (!phoneRes.valid || (!phoneRes.normalized && !isPublicInstitution)) {
      return res.status(400).json({ error: phoneRes.error });
    }
    let normalizedAltPhone: string | undefined;
    if (typeof altPhone === 'string' && altPhone.trim()) {
      const altPhoneRes = normalizeBdPhone(altPhone);
      if (!altPhoneRes.valid || !altPhoneRes.normalized) return res.status(400).json({ error: altPhoneRes.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      if (altPhoneRes.normalized === phoneRes.normalized) return res.status(400).json({ error: 'প্রধান ও বিকল্প মোবাইল নম্বর আলাদা হতে হবে।' });
      normalizedAltPhone = altPhoneRes.normalized;
    }
    const normalizedPhoneNumbers: string[] = [];
    for (const raw of [phoneRes.normalized, ...(Array.isArray(phoneNumbers) ? phoneNumbers : []), normalizedAltPhone].filter(Boolean)) {
      const parsed = normalizeBdPhone(String(raw));
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'মোবাইল নম্বর সঠিক নয়।' });
      if (!normalizedPhoneNumbers.includes(parsed.normalized)) normalizedPhoneNumbers.push(parsed.normalized);
      if (normalizedPhoneNumbers.length >= 5) break;
    }

    const db = getDb();
    const duplicate = phoneRes.normalized ? db.providers.find(
      (p) => p.phoneNormalized === phoneRes.normalized && p.entityKind === kind
    ) : undefined;
    if (duplicate) {
      return res.status(409).json({
        error: `এই মোবাইল নম্বরে (${phoneRes.normalized}) ইতোমধ্যে '${duplicate.displayName}' যুক্ত রয়েছে।`,
      });
    }

    const loc = [
      locationId, wardId, unionOrAreaId, municipalityId, cityCorporationId,
      policeStationId, upazilaId, districtId, divisionId,
    ].filter((id): id is string => typeof id === 'string' && id.length > 0)
      .map((id) => db.locations.find((item) => item.id === id))
      .find((item) => Boolean(item)) || null;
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
    const hasMapCoordinates = mapLat !== undefined || mapLng !== undefined;
    const parsedLat = Number(mapLat);
    const parsedLng = Number(mapLng);
    if (hasMapCoordinates && (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng) || parsedLat < 20.5 || parsedLat > 26.8 || parsedLng < 88 || parsedLng > 93 || parsedLat === 0 || parsedLng === 0)) {
      return res.status(400).json({ error: 'সঠিক Bangladesh Latitude (20.5–26.8) ও Longitude (88–93) দুটোই দিন।' });
    }

    const newProvider: ProviderProfile = {
      id: `prv-${crypto.randomUUID().slice(0, 8)}`,
      userId: auth.role === 'provider' || auth.role === 'shop_owner' ? auth.userId : 'community-unclaimed',
      submittedByUserId: auth.userId,
      entityKind: kind,
      displayName: displayName.trim().slice(0, 120),
      profileImageUrl: typeof profileImageUrl === 'string' && profileImageUrl.length <= 950_000 && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) ? profileImageUrl : undefined,
      shopName: kind === 'shop' ? displayName.trim().slice(0, 120) : undefined,
      ownerName: kind === 'shop' && typeof ownerName === 'string' ? ownerName.trim().slice(0, 120) || undefined : undefined,
      phoneNormalized: phoneRes.normalized || '',
      isPublicInstitution,
      phoneNumbers: normalizedPhoneNumbers,
      altPhone: normalizedPhoneNumbers[1],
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
      divisionId: divisionId || loc?.divisionId || 'div-ctg',
      districtId: districtId || loc?.districtId || 'dist-ctg',
      upazilaId: upazilaId || loc?.upazilaId || (loc?.type === 'upazila' ? loc.id : null),
      policeStationId: policeStationId || (loc?.type === 'police_station' ? loc.id : null),
      policeStationName: typeof policeStationName === 'string' ? policeStationName.trim().slice(0,120) : '',
      municipalityId: typeof municipalityId === 'string' ? municipalityId : null,
      cityCorporationId: cityCorporationId || null,
      unionOrAreaId: unionOrAreaId || (loc?.type === 'union' || loc?.type === 'ward' || loc?.type === 'village' ? loc.id : null),
      wardId: wardId || null,
      wardName: typeof wardName === 'string' ? wardName.trim().slice(0,80) : '',
      localAreaName: typeof localAreaName === 'string' ? localAreaName.trim().slice(0,160) : '',
      villageName: typeof villageName === 'string' ? villageName.trim().slice(0,160) : '',
      stationName: typeof stationName === 'string' ? stationName.trim().slice(0,120) : '',
      addressBn:
        typeof addressBn === 'string' && addressBn.trim()
          ? addressBn.trim().slice(0, 220)
          : loc?.nameBn || 'বাংলাদেশ',
      addressEn: loc?.nameEn || 'Bangladesh',
      lat: hasMapCoordinates ? parsedLat : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lat : null,
      lng: hasMapCoordinates ? parsedLng : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lng : null,
      mapLocationPrecision: hasMapCoordinates ? (mapLocationPrecision === 'exact' ? 'exact' : 'area') : loc ? 'area' : undefined,
      serviceAreaIds: loc ? [loc.id] : [],
      maxTravelRadiusKm: normalizedMode === 'shop' ? 0 : 12,
      travelFeeBase: normalizedMode === 'shop' ? 0 : Math.max(0, Number(travelFeeBase) || 100),
      travelFeePolicy: normalizedMode === 'shop' ? 'দোকানে গিয়ে সেবা' : 'এলাকা অনুযায়ী যাতায়াত খরচ',
      baseRate: Math.max(0, Number(baseRate) || 0),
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

    await persistDb();
    res.status(201).json({ provider: newProvider });
  });

  app.get('/api/providers/:id', (req, res) => {
    const db = getDb();
    const provider = db.providers.find((p) => p.id === req.params.id);
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    const mapPoint = resolveProviderMapCoordinates(provider, db.locations);
    const publicProvider = { ...provider, profileImageUrl: provider.profileImageUrl || db.users.find((user) => user.id === provider.userId)?.profileImageUrl, lat: mapPoint.lat, lng: mapPoint.lng, mapLocationPrecision: mapPoint.precision };
    const allProviderReviews = db.reviews.filter((r) => r.providerId === provider.id);
    const stats = calculateProviderRatingStats(allProviderReviews);
    const reviews = allProviderReviews
      .filter((r) => r.moderationStatus === 'approved')
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    res.json({ provider: publicProvider, reviews, ratingDistribution: stats.distribution });
  });

  app.put('/api/providers/:id', requireAuth, async (req: AuthedRequest, res) => {
    const db = getDb();
    const providerRecord = db.providers.find((p) => p.id === req.params.id);
    if (!providerRecord) return res.status(404).json({ error: 'Provider not found.' });
    const auth = req.authUser!;
    const canModify =
      providerRecord.userId === auth.userId ||
      providerRecord.submittedByUserId === auth.userId ||
      isAdminRole(auth.role);
    if (!canModify) {
      return res.status(403).json({ error: 'শুধুমাত্র সংযোজনকারী, মালিক বা অ্যাডমিন এই তথ্য এডিট করতে পারবেন।' });
    }

    // Work on a shallow draft. Any later validation failure (phone or map
    // coordinates) must leave the persisted in-memory profile untouched.
    const provider = { ...providerRecord };
    const {
      entityKind,
      displayName,
      ownerName,
      phone,
      altPhone,
      phoneNumbers,
      bioBn,
      bioEn,
      profileImageUrl,
      serviceMode,
      categoryIds,
      skills,
      experienceYears,
      locationId,
      divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName,
      addressBn,
      openingHours,
      baseRate,
      travelFeeBase,
      travelFeePolicy,
      maxTravelRadiusKm,
      availableNow,
      serviceAreaIds,
      mapLat,
      mapLng,
      mapLocationPrecision,
      isPublicInstitution: publicInstitutionFlag,
    } = req.body || {};

    if (entityKind === 'worker' || entityKind === 'shop') {
      provider.entityKind = entityKind;
      provider.shopName = entityKind === 'shop' ? (displayName || provider.displayName) : undefined;
    }
    if (typeof displayName === 'string' && displayName.trim()) {
      provider.displayName = displayName.trim().slice(0, 120);
      if (provider.entityKind === 'shop') provider.shopName = provider.displayName;
    }
    if (provider.entityKind === 'shop' && typeof ownerName === 'string') provider.ownerName = ownerName.trim().slice(0, 120) || undefined;
    if (publicInstitutionFlag !== undefined) provider.isPublicInstitution = publicInstitutionFlag === true;
    if (typeof phone === 'string' && phone.trim()) {
      const phoneRes = normalizeBdPhone(phone);
      if (!phoneRes.valid || !phoneRes.normalized) {
        return res.status(400).json({ error: phoneRes.error });
      }
      provider.phoneNormalized = phoneRes.normalized;
    } else if (provider.isPublicInstitution && typeof phone === 'string') {
      provider.phoneNormalized = '';
      provider.phoneNumbers = [];
      provider.altPhone = undefined;
    } else if (publicInstitutionFlag === false && !provider.phoneNormalized) {
      return res.status(400).json({ error: 'মোবাইল নম্বর দিন অথবা সরকারি/জনসেবা প্রতিষ্ঠান হিসেবে চিহ্নিত করুন।' });
    }
    if (Array.isArray(phoneNumbers)) {
      const cleanPhones: string[] = [];
      for (const raw of phoneNumbers.slice(0, 5)) {
        if (provider.isPublicInstitution && !String(raw || '').trim()) continue;
        const parsed = normalizeBdPhone(String(raw || ''));
        if (!parsed.valid || !parsed.normalized) {
          return res.status(400).json({ error: parsed.error || 'মোবাইল নম্বর সঠিক নয়।' });
        }
        if (!cleanPhones.includes(parsed.normalized)) cleanPhones.push(parsed.normalized);
      }
      if (cleanPhones.length && cleanPhones[0] !== provider.phoneNormalized) {
        return res.status(400).json({ error: 'প্রথম নম্বরটি প্রধান মোবাইল নম্বরের সঙ্গে মিলতে হবে।' });
      }
      provider.phoneNumbers = cleanPhones;
      provider.altPhone = cleanPhones[1];
    }
    if (altPhone !== undefined) {
      if (typeof altPhone !== 'string' || !altPhone.trim()) provider.altPhone = undefined;
      else {
        const altPhoneRes = normalizeBdPhone(altPhone);
        if (!altPhoneRes.valid || !altPhoneRes.normalized) return res.status(400).json({ error: altPhoneRes.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
        if (altPhoneRes.normalized === provider.phoneNormalized) return res.status(400).json({ error: 'প্রধান ও বিকল্প মোবাইল নম্বর আলাদা হতে হবে।' });
        provider.altPhone = altPhoneRes.normalized;
      }
    }
    if (typeof locationId === 'string' && locationId) {
      const loc = db.locations.find((l) => l.id === locationId);
      if (loc && loc.type !== 'post_office') {
        provider.divisionId = loc.divisionId || provider.divisionId;
        provider.districtId = loc.districtId || provider.districtId;
        provider.upazilaId = loc.upazilaId || (loc.type === 'upazila' ? loc.id : null);
        provider.policeStationId = loc.type === 'police_station' ? loc.id : null;
        provider.unionOrAreaId =
          loc.type === 'union' || loc.type === 'ward' || loc.type === 'village' ? loc.id : null;
        provider.lat = loc.lat;
        provider.lng = loc.lng;
        provider.mapLocationPrecision = 'area';
        if (!provider.serviceAreaIds.includes(loc.id)) {
          provider.serviceAreaIds = [loc.id, ...provider.serviceAreaIds];
        }
      }
    }
    if (divisionId !== undefined) provider.divisionId = divisionId || provider.divisionId;
    if (districtId !== undefined) provider.districtId = districtId || provider.districtId;
    if (upazilaId !== undefined) provider.upazilaId = upazilaId || null;
    if (policeStationId !== undefined) provider.policeStationId = policeStationId || null;
    if (typeof policeStationName === 'string') provider.policeStationName = policeStationName.trim().slice(0,120);
    if (municipalityId !== undefined) provider.municipalityId = municipalityId || null;
    if (cityCorporationId !== undefined) provider.cityCorporationId = cityCorporationId || null;
    if (unionOrAreaId !== undefined) provider.unionOrAreaId = unionOrAreaId || null;
    if (wardId !== undefined) provider.wardId = wardId || null;
    if (typeof wardName === 'string') provider.wardName = wardName.trim().slice(0,80);
    if (typeof localAreaName === 'string') provider.localAreaName = localAreaName.trim().slice(0,160);
    if (typeof villageName === 'string') provider.villageName = villageName.trim().slice(0,160);
    if (typeof stationName === 'string') provider.stationName = stationName.trim().slice(0,120);
    if (typeof profileImageUrl === 'string' && profileImageUrl.length <= 950_000 && (profileImageUrl === '' || /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl))) {
      provider.profileImageUrl = profileImageUrl || undefined;
      const linkedUser = db.users.find((user) => user.id === provider.userId);
      if (linkedUser) {
        linkedUser.profileImageUrl = provider.profileImageUrl;
        linkedUser.updatedAt = new Date().toISOString();
      }
    }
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

    // Precise map coordinates are an Admin-only correction. Empty values clear
    // the manual pin so the verified address hierarchy can provide an area pin.
    if (mapLat !== undefined || mapLng !== undefined) {
      if (!isAdminRole(auth.role) && provider.userId !== auth.userId && provider.submittedByUserId !== auth.userId) {
        return res.status(403).json({ error: 'শুধুমাত্র প্রোফাইলের মালিক, সংযোজনকারী বা Admin Map Coordinate সংশোধন করতে পারবেন।' });
      }
      const latText = mapLat === null || mapLat === '' ? '' : String(mapLat);
      const lngText = mapLng === null || mapLng === '' ? '' : String(mapLng);
      if (!latText && !lngText) {
        provider.lat = null;
        provider.lng = null;
        provider.mapLocationPrecision = 'area';
      } else {
        const lat = Number(latText);
        const lng = Number(lngText);
        if (!latText || !lngText || !Number.isFinite(lat) || !Number.isFinite(lng) ||
          lat < 20.5 || lat > 26.8 || lng < 88 || lng > 93 || lat === 0 || lng === 0) {
          return res.status(400).json({ error: 'সঠিক Bangladesh Latitude (20.5–26.8) ও Longitude (88–93) দুটোই দিন।' });
        }
        provider.lat = lat;
        provider.lng = lng;
        provider.mapLocationPrecision = mapLocationPrecision === 'exact' ? 'exact' : 'area';
      }
    }

    provider.updatedAt = new Date().toISOString();

    // Commit the validated draft only after every field, including map pins,
    // has passed validation. Keep the linked account phone list in sync here.
    Object.assign(providerRecord, provider);
    if (Array.isArray(phoneNumbers)) {
      const linked = db.users.find((user) => user.id === providerRecord.userId);
      if (linked) {
        linked.phoneNormalized = provider.phoneNormalized;
        linked.phoneNumbers = [...(provider.phoneNumbers || [])];
        linked.updatedAt = provider.updatedAt;
      }
    }

    appendAuditLog({
      actorId: auth.userId,
      actorName: auth.fullName,
      actorRole: auth.role,
      action: 'PROVIDER_UPDATED',
      entity: 'provider_profile',
      entityId: provider.id,
      summary: `Updated ${provider.entityKind} ${provider.displayName}`,
    });
    await persistDb();
    res.json({ provider });
  });

  app.delete('/api/providers/:id', requireAuth, async (req: AuthedRequest, res) => {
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
    await persistDb();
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
    res.json({ items: [...items].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))) });
  });

  app.post('/api/bookings', requireAuth, async (req: AuthedRequest, res) => {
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
    const requestedLocation = requestedLocationId ? db.locations.find((location) => location.id === requestedLocationId) : null;
    if (serviceMode === 'home' && (!requestedLocation || requestedLocation.status !== 'active')) {
      return res.status(400).json({ error: 'হোম সার্ভিসের জন্য বৈধ এলাকা নির্বাচন করুন।' });
    }
    if (serviceMode === 'shop' && selectedBranchId && !provider.branches?.some((branch) => branch.id === selectedBranchId)) {
      return res.status(400).json({ error: 'নির্বাচিত দোকান/শাখাটি এই প্রোভাইডারের অন্তর্ভুক্ত নয়।' });
    }
    if (!scheduledDate || !scheduledTime) {
      return res.status(400).json({ error: 'তারিখ ও সময় নির্ধারণ করুন।' });
    }
    const scheduledAt = Date.parse(`${String(scheduledDate)}T${String(scheduledTime)}`);
    if (!Number.isFinite(scheduledAt) || scheduledAt <= Date.now()) {
      return res.status(400).json({ error: 'ভবিষ্যতের বৈধ তারিখ ও সময় নির্বাচন করুন।' });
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
    await persistDb();
    res.status(201).json({ booking });
  });

  app.post('/api/bookings/:id/quotation', requireAuth, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const provider = db.providers.find((p) => p.id === booking.providerId);
    if (!provider || (provider.userId !== auth.userId && !isAdminRole(auth.role))) {
      return res.status(403).json({ error: 'শুধুমাত্র সংশ্লিষ্ট প্রোভাইডার কোটেশন পাঠাতে পারবেন।' });
    }
    const isProviderRevision = booking.status === 'quotation_sent' && booking.quotation && provider.userId === auth.userId;
    if (!canTransitionBookingStatus(booking.status, 'quotation_sent', auth.role) && !isProviderRevision && !isAdminRole(auth.role)) {
      return res.status(400).json({ error: 'বর্তমান অবস্থায় কোটেশন পাঠানো সম্ভব নয়।' });
    }

    const { labour, materials, travelFee, discount, validityHours, terms, items } = req.body || {};
    const money = (value: unknown, field: string) => {
      const number = Number(value ?? 0);
      if (!Number.isFinite(number) || number < 0 || number > 10000000) throw new Error(`${field} সঠিকভাবে দিন।`);
      return Math.round(number * 100) / 100;
    };
    let labourAmount: number;
    let materialAmount: number;
    let travelAmount: number;
    let discountAmount: number;
    try {
      labourAmount = money(labour, 'মজুরি');
      materialAmount = money(materials, 'মালামাল');
      travelAmount = booking.serviceMode === 'shop' ? 0 : money(travelFee, 'যাতায়াত ফি');
      discountAmount = money(discount, 'ছাড়');
    } catch (error) {
      return res.status(400).json({ error: error instanceof Error ? error.message : 'কোটেশনের টাকা সঠিকভাবে দিন।' });
    }
    if (discountAmount > labourAmount + materialAmount + travelAmount) return res.status(400).json({ error: 'ছাড় মোট মূল্যের চেয়ে বেশি হতে পারবে না।' });
    if (items !== undefined && (!Array.isArray(items) || items.length > 50)) return res.status(400).json({ error:'কোটেশনে সর্বোচ্চ ৫০টি আইটেম দেওয়া যাবে।' });
    let cleanItems: { id: string; description: string; quantity: number; unit: string; unitPrice: number; lineTotal: number; label: string; amount: number }[] = [];
    try {
      cleanItems = (Array.isArray(items) ? items : []).map((item: any, index: number) => {
        const description = String(item?.description ?? item?.label ?? '').trim().slice(0, 160);
        const quantity = Number(item?.quantity ?? 1);
        const unitPrice = Number(item?.unitPrice ?? item?.amount);
        const unit = String(item?.unit ?? 'টি').trim().slice(0, 30) || 'টি';
        if (!description || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000 || !Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 10000000) throw new Error('প্রতিটি আইটেমে বিবরণ, ধনাত্মক পরিমাণ ও সঠিক একক মূল্য দিন।');
        const lineTotal = Math.round(quantity * unitPrice * 100) / 100;
        return { id: String(item?.id || `qti-${index + 1}`).slice(0, 80), description, quantity: Math.round(quantity * 100) / 100, unit, unitPrice: Math.round(unitPrice * 100) / 100, lineTotal, label: description, amount: lineTotal };
      });
    } catch (error) {
      return res.status(400).json({ error: error instanceof Error ? error.message : 'কোটেশনের আইটেম সঠিকভাবে দিন।' });
    }
    const itemTotal = cleanItems.reduce((sum: number, item: {amount:number})=>sum+item.amount,0);
    const total = calculateQuotationTotal({ labour: labourAmount, materials: materialAmount + itemTotal, travelFee: travelAmount, discount: discountAmount });
    const now = new Date().toISOString();

    if (booking.quotation) {
      booking.quotation.status = 'superseded';
      booking.quotationHistory = [booking.quotation, ...(booking.quotationHistory || [])].slice(0, 20);
    }

    booking.quotation = {
      id: `qt-${crypto.randomUUID().slice(0, 6)}`,
      bookingId: booking.id,
      labour: labourAmount,
      materials: materialAmount,
      items: cleanItems,
      travelFee: travelAmount,
      discount: discountAmount,
      total,
      validityHours: Math.min(720, Math.max(1, Number(validityHours) || 24)),
      terms: String(terms || 'স্ট্যান্ডার্ড সার্ভিস শর্তাবলী প্রযোজ্য').trim().slice(0, 2000),
      status: 'sent',
      createdAt: now,
    };
    const oldStatus = booking.status;
    booking.status = 'quotation_sent';
    booking.updatedAt = now;
    booking.statusHistory.push({
      oldStatus,
      newStatus: 'quotation_sent',
      actorId: auth.userId,
      actorName: auth.fullName,
      note: `${booking.quotationHistory?.length ? 'কোটেশন revision ' : ''}মোট ${total} টাকা কোটেশন পাঠানো হয়েছে`,
      timestamp: now,
    });
    await persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings/:id/reschedule', requireAuth, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const { scheduledDate, scheduledTime, note } = req.body || {};
    if (typeof scheduledDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) || typeof scheduledTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime)) return res.status(400).json({ error:'সঠিক নতুন তারিখ ও সময় নির্বাচন করুন।' });
    const db = getDb();
    const booking = db.bookings.find(b=>b.id===req.params.id);
    if (!booking) return res.status(404).json({ error:'Booking not found.' });
    const provider = db.providers.find(p=>p.id===booking.providerId);
    if (booking.customerId !== auth.userId && provider?.userId !== auth.userId && !isAdminRole(auth.role)) return res.status(403).json({ error:'Access denied.' });
    if (['completed','cancelled','rejected'].includes(booking.status)) return res.status(400).json({ error:'সম্পন্ন/বাতিল বুকিংয়ের সময় পরিবর্তন করা যাবে না।' });
    const oldDate = booking.scheduledDate; const oldTime = booking.scheduledTime; const now = new Date().toISOString();
    booking.scheduledDate = scheduledDate; booking.scheduledTime = scheduledTime; booking.updatedAt = now;
    booking.statusHistory.push({ oldStatus:booking.status, newStatus:booking.status, actorId:auth.userId, actorName:auth.fullName, note:String(note || `সময় পুনর্নির্ধারণ: ${oldDate} ${oldTime} → ${scheduledDate} ${scheduledTime}`).slice(0,500), timestamp:now });
    await persistDb(); res.json({ booking });
  });

  app.post('/api/bookings/:id/status', requireAuth, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const { status, note } = req.body || {};
    const nextStatus = status as BookingStatus;
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    const provider = db.providers.find((p) => p.id === booking.providerId);
    const isParty =
      booking.customerId === auth.userId || provider?.userId === auth.userId || isAdminRole(auth.role);
    if (!isParty) return res.status(403).json({ error: 'Access denied.' });

    if (!canTransitionBookingStatus(booking.status, nextStatus, auth.role)) {
      return res.status(400).json({ error: `Invalid status transition from ${booking.status} to ${nextStatus}.` });
    }

    if ((nextStatus === 'accepted' || nextStatus === 'rejected') && booking.quotation) {
      booking.quotation.status = nextStatus === 'accepted' ? 'accepted' : 'rejected';
    }

    const oldStatus = booking.status;
    const now = new Date().toISOString();
    booking.status = nextStatus;
    booking.updatedAt = now;
    booking.statusHistory.push({
      oldStatus,
      newStatus: nextStatus,
      actorId: auth.userId,
      actorName: auth.fullName,
      note: String(note || `স্ট্যাটাস পরিবর্তন: ${nextStatus}`),
      timestamp: now,
    });

    if (nextStatus === 'completed' && oldStatus !== 'completed' && provider) {
      provider.completedJobs += 1;
    }

    await persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings/:id/review', requireAuth, async (req: AuthedRequest, res) => {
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

    await persistDb();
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

  app.post('/api/messages', requireAuth, async (req: AuthedRequest, res) => {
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
    await persistDb();
    res.status(201).json({ message: msg });
  });

  app.get('/api/complaints', (req: AuthedRequest, res) => {
    const db = getDb();
    const ctx = getAuthContext(req);
    const ticketNo = req.query.ticket_no ? String(req.query.ticket_no).trim() : '';
    const decorateTicket = (ticket: ComplaintTicket) => {
      const linkedBooking = ticket.bookingId ? db.bookings.find((b) => b.id === ticket.bookingId) : undefined;
      const linkedProvider = linkedBooking ? db.providers.find((p) => p.id === linkedBooking.providerId) : undefined;
      const replies = (Array.isArray(ticket.replies) ? ticket.replies : []).map((reply) => {
        if (reply.actorId && reply.actorRole) return reply;
        const matchedUser = db.users.find((u) => u.fullName === reply.actorName);
        return matchedUser ? { ...reply, actorId: matchedUser.id, actorRole: matchedUser.role } : reply;
      });
      return {
        ...ticket,
        customerUserId: ticket.customerUserId || linkedBooking?.customerId,
        providerUserId: ticket.providerUserId || linkedProvider?.userId,
        providerName: ticket.providerName || linkedBooking?.providerName || linkedProvider?.displayName,
        replies,
      };
    };
    if (ctx && isAdminRole(ctx.role)) {
      return res.json({ items: db.complaints.map(decorateTicket) });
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
      const mine = db.complaints.filter((c) => {
        const linkedBooking = c.bookingId ? db.bookings.find((b) => b.id === c.bookingId) : undefined;
        const linkedProvider = linkedBooking ? db.providers.find((p) => p.id === linkedBooking.providerId) : undefined;
        return c.customerUserId === ctx.userId || c.providerUserId === ctx.userId ||
          linkedBooking?.customerId === ctx.userId || linkedProvider?.userId === ctx.userId ||
          (!c.customerUserId && c.phoneNormalized === user?.phoneNormalized);
      }).map(decorateTicket);
      return res.json({ items: mine });
    }
    res.json({ items: [] });
  });

  app.post('/api/complaints', requireRequestBudget('complaints-create', 10, 10 * 60 * 1000), async (req, res) => {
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
    const ctx = getAuthContext(req);
    const linkedBooking = bookingId ? db.bookings.find((b) => b.id === String(bookingId)) : undefined;
    const linkedProvider = linkedBooking ? db.providers.find((p) => p.id === linkedBooking.providerId) : undefined;
    const ticket = {
      id: `cmp-${crypto.randomUUID().slice(0, 6)}`,
      ticketNo,
      customerName: String(customerName).trim(),
      phoneNormalized: phoneRes.normalized,
      bookingId: bookingId ? String(bookingId) : undefined,
      customerUserId: ctx?.userId,
      providerUserId: linkedProvider?.userId,
      providerName: linkedBooking?.providerName,
      subject: String(subject).trim(),
      message: String(message).trim(),
      status: 'open' as const,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    db.complaints.unshift(ticket);
    await persistDb();
    res.status(201).json({ ticket });
  });


  app.post('/api/complaints/:id/reply', requireAuth, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const db = getDb();
    const ticket = db.complaints.find((item) => item.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'অভিযোগ / বিরোধের টিকেট পাওয়া যায়নি।' });
    const linkedBooking = ticket.bookingId ? db.bookings.find((b) => b.id === ticket.bookingId) : undefined;
    const linkedProvider = linkedBooking ? db.providers.find((p) => p.id === linkedBooking.providerId) : undefined;
    const customerUserId = ticket.customerUserId || linkedBooking?.customerId;
    const providerUserId = ticket.providerUserId || linkedProvider?.userId;
    const allowed = isAdminRole(auth.role) || customerUserId === auth.userId || providerUserId === auth.userId;
    if (!allowed) return res.status(403).json({ error: 'এই টিকেটে বার্তা পাঠানোর অনুমতি নেই।' });
    const replyText = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
    if (!replyText) return res.status(400).json({ error: 'বার্তা লিখুন।' });
    const now = new Date().toISOString();
    ticket.replies = Array.isArray(ticket.replies) ? ticket.replies : [];
    ticket.replies.push({ actorName: auth.fullName, actorId: auth.userId, actorRole: auth.role, message: replyText, timestamp: now });
    if (ticket.status === 'open' || ticket.status === 'resolved') ticket.status = 'in_review';
    ticket.updatedAt = now;
    appendAuditLog({ actorId: auth.userId, actorName: auth.fullName, actorRole: auth.role, action: 'COMPLAINT_MESSAGE_SENT', entity: 'complaint', entityId: ticket.id, summary: 'Sent message on complaint ' + ticket.ticketNo });
    await persistDb();
    res.json({ ticket });
  });

  app.post('/api/complaints/:id/complete', requireAuth, async (req: AuthedRequest, res) => {
    const auth = req.authUser!; const db = getDb();
    const ticket = db.complaints.find((item) => item.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'অভিযোগ / বিরোধের টিকেট পাওয়া যায়নি।' });
    if (ticket.status !== 'resolved') return res.status(409).json({ error: 'Admin-এর সিদ্ধান্তের পর কাজ সম্পন্ন নিশ্চিত করা যাবে।' });
    const linkedBooking = ticket.bookingId ? db.bookings.find((b) => b.id === ticket.bookingId) : undefined;
    const linkedProvider = linkedBooking ? db.providers.find((p) => p.id === linkedBooking.providerId) : undefined;
    const customerUserId = ticket.customerUserId || linkedBooking?.customerId; const providerUserId = ticket.providerUserId || linkedProvider?.userId;
    const participantIds = [customerUserId, providerUserId].filter((id): id is string => Boolean(id));
    if (!participantIds.includes(auth.userId)) return res.status(403).json({ error: 'শুধু সংশ্লিষ্ট গ্রাহক বা সেবাদাতা কাজ সম্পন্ন নিশ্চিত করতে পারবেন।' });
    ticket.completionConfirmedByUserIds = Array.isArray(ticket.completionConfirmedByUserIds) ? ticket.completionConfirmedByUserIds : [];
    if (!ticket.completionConfirmedByUserIds.includes(auth.userId)) ticket.completionConfirmedByUserIds.push(auth.userId);
    const allConfirmed = participantIds.length > 0 && participantIds.every((id) => ticket.completionConfirmedByUserIds!.includes(id));
    const now = new Date().toISOString(); if (allConfirmed) ticket.workCompletedAt = now;
    ticket.replies = Array.isArray(ticket.replies) ? ticket.replies : [];
    ticket.replies.push({ actorName: auth.fullName, actorId: auth.userId, actorRole: auth.role, message: allConfirmed ? 'সংশ্লিষ্ট উভয় পক্ষ কাজ সম্পন্ন হওয়ার বিষয়টি নিশ্চিত করেছেন।' : 'আমি সিদ্ধান্ত অনুযায়ী কাজ সম্পন্ন হয়েছে বলে নিশ্চিত করছি। অপর পক্ষের নিশ্চিতকরণ অপেক্ষমাণ।', timestamp: now });
    ticket.updatedAt = now;
    appendAuditLog({ actorId: auth.userId, actorName: auth.fullName, actorRole: auth.role, action: 'COMPLAINT_WORK_COMPLETION_CONFIRMED', entity: 'complaint', entityId: ticket.id, summary: 'Confirmed decision completion for ' + ticket.ticketNo + (allConfirmed ? ' by all parties' : '') });
    await persistDb(); res.json({ ticket: { ...ticket, customerUserId, providerUserId, providerName: ticket.providerName || linkedBooking?.providerName } });
  });
  app.post('/api/admin/complaints/:id/reply', requireAdmin, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const { message, status } = req.body || {};
    const db = getDb();
    const ticket = db.complaints.find((item) => item.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'অভিযোগ / বিরোধের টিকেট পাওয়া যায়নি।' });
    const allowedStatuses: ComplaintTicket['status'][] = ['open', 'in_review', 'resolved', 'escalated'];
    const nextStatus = allowedStatuses.includes(status) ? status : ticket.status;
    const replyText = typeof message === 'string' ? message.trim().slice(0, 2000) : '';
    if (!replyText && nextStatus === ticket.status) {
      return res.status(400).json({ error: 'উত্তর লিখুন অথবা স্ট্যাটাস পরিবর্তন করুন।' });
    }
    const linkedBooking = ticket.bookingId ? db.bookings.find((b) => b.id === ticket.bookingId) : undefined;
    const linkedProvider = linkedBooking ? db.providers.find((p) => p.id === linkedBooking.providerId) : undefined;
    ticket.customerUserId = ticket.customerUserId || linkedBooking?.customerId;
    ticket.providerUserId = ticket.providerUserId || linkedProvider?.userId;
    ticket.providerName = ticket.providerName || linkedBooking?.providerName || linkedProvider?.displayName;
    const now = new Date().toISOString();
    if (replyText) {
      ticket.replies = Array.isArray(ticket.replies) ? ticket.replies : [];
      ticket.replies.push({ actorName: auth.fullName, actorId: auth.userId, actorRole: auth.role, message: replyText, timestamp: now });
    }
    ticket.status = nextStatus;
    if (!ticket.assignedTo && auth.role === 'admin') {
      ticket.assignedTo = auth.userId;
      ticket.assignedToName = auth.fullName;
    }
    ticket.updatedAt = now;
    appendAuditLog({
      actorId: auth.userId,
      actorName: auth.fullName,
      actorRole: auth.role,
      action: 'COMPLAINT_REVIEW_UPDATED',
      entity: 'complaint',
      entityId: ticket.id,
      summary: `Updated complaint ${ticket.ticketNo} to ${nextStatus}`,
    });
    await persistDb();
    res.json({ ticket });
  });

  // ---------------------------------------------------------------------------
  // GEMINI AI ASSISTANT (Server-Side Only, Grounded in Real DB)
  // ---------------------------------------------------------------------------
  app.get('/api/admin/notifications', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const items: Array<{id:string;type:'booking'|'message'|'complaint'|'review';title:string;body:string;createdAt:string;entityId:string;read:false}> = [];
    for (const booking of db.bookings) {
      items.push({ id:`booking-${booking.id}`, type:'booking', title:'নতুন/আপডেট হওয়া বুকিং', body:`${booking.customerName} — ${booking.providerName} · ${booking.status}`, createdAt:booking.updatedAt || booking.createdAt, entityId:booking.id, read:false });
    }
    for (const message of db.messages) items.push({ id:`message-${message.id}`, type:'message', title:'নতুন বার্তা', body:`${message.senderName}: ${message.message.slice(0,120)}`, createdAt:message.createdAt, entityId:message.bookingId, read:false });
    for (const ticket of db.complaints) if (ticket.status !== 'resolved') items.push({ id:`complaint-${ticket.id}`, type:'complaint', title:'অভিযোগ / বিরোধ', body:`${ticket.ticketNo} · ${ticket.subject}`, createdAt:ticket.replies?.[ticket.replies.length-1]?.timestamp || ticket.createdAt, entityId:ticket.id, read:false });
    for (const review of db.reviews) items.push({ id:`review-${review.id}`, type:'review', title:'নতুন রিভিউ', body:`${review.customerName} · ${review.rating}/5`, createdAt:review.createdAt, entityId:review.id, read:false });
    items.sort((a,b)=>String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const readIds = new Set(db.systemConfig.adminNotificationReadIds || []);
    const visible = items.slice(0,200).map(item=>({ ...item, read:readIds.has(item.id) }));
    res.json({ items:visible, unreadCount:visible.filter(item=>!item.read).length });
  });

  app.post('/api/admin/notifications/read', requireAdmin, async (req: AuthedRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id: unknown)=>typeof id==='string').slice(0,200) : [];
    const db = getDb();
    const current = new Set(db.systemConfig.adminNotificationReadIds || []);
    ids.forEach((id:string)=>current.add(id));
    db.systemConfig.adminNotificationReadIds = [...current].slice(-1000);
    await persistDb();
    res.json({ ok:true });
  });

  app.get('/api/admin/ai/status', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ keyConfigured:Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'), model:process.env.GEMINI_MODEL || 'gemini-3.8-flash', fallbackModel:process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite', enabled:db.systemConfig.aiEnabled, dailyBudgetTokens:db.systemConfig.aiDailyBudgetTokens, tokensUsedToday:db.systemConfig.aiTokensUsedToday });
  });

  app.post('/api/admin/backups/create', requireAdmin, async (req: AuthedRequest, res) => {
    if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error:'পূর্ণ ডেটাবেস ব্যাকআপ কেবল Super Admin নিতে পারবেন।' });
    const backup = await backupCurrentDatabaseState('manual-admin-backup');
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'DATABASE_BACKUP_CREATED', entity:'database', entityId:'preview', summary:`Super Admin created a manual Preview backup at ${backup.createdAt}.` });
    res.json({ ok:true, backup });
  });

  app.get('/api/admin/backups/export', requireAdmin, async (req: AuthedRequest, res) => {
    if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error:'পূর্ণ ডেটাবেস ব্যাকআপ কেবল Super Admin নিতে পারবেন।' });
    await flushPersistentStore();
    const db = getDb();
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Content-Disposition',`attachment; filename="seba-bondhu-charu-preview-backup-${new Date().toISOString().slice(0,10)}.json"`);
    res.json({ format:'seba-bondhu-charu-backup-v1', createdAt:new Date().toISOString(), state:db });
  });

  app.post('/api/admin/backups/restore', requireAdmin, async (req: AuthedRequest, res) => {
    if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error:'Backup restore কেবল Super Admin করতে পারবেন।' });
    if (req.body?.confirmation !== 'RESTORE SEBA PREVIEW') return res.status(400).json({ error:'নিরাপত্তার জন্য RESTORE SEBA PREVIEW লিখে নিশ্চিত করুন।' });
    const backupEnvelope = req.body?.backup;
    if (!validateDatabaseBackupEnvelope(backupEnvelope)) return res.status(400).json({ error:'Backup file-এর কাঠামো বা ডেটা সঠিক নয়।' });
    const incoming = backupEnvelope.state;
    if (incoming.users.length > 100000 || incoming.providers.length > 100000 || incoming.bookings.length > 500000 || incoming.locations.length > 100000) return res.status(413).json({ error:'Backup file-এর রেকর্ড সীমা অতিক্রম করেছে।' });
    await backupCurrentDatabaseState('pre-restore-automatic-safety-backup');
    replaceDatabaseState(incoming);
    await flushPersistentStore();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'DATABASE_RESTORED', entity:'database', entityId:'preview', summary:'Super Admin restored a validated SEBA Preview backup after an automatic safety backup.' });
    await flushPersistentStore();
    res.json({ ok:true, message:'Backup restore সম্পন্ন হয়েছে। Restore-এর আগের ডেটার নিরাপত্তা ব্যাকআপও তৈরি হয়েছে।' });
  });

  app.post('/api/ai/chat', requireRequestBudget('ai-chat', 30, 10 * 60 * 1000), async (req, res) => {
    try {
      const { message, history } = req.body || {};
      if (!message || typeof message !== 'string' || message.trim().length > 1000) {
        return res.status(400).json({ error: 'Please enter a message.' });
      }
      if (history !== undefined && (!Array.isArray(history) || history.length > 30)) {
        return res.status(400).json({ error: 'Conversation history is too long.' });
      }
      const db = getDb();
      if (!db.systemConfig.aiEnabled) return res.status(503).json({ error:'AI সহকারী বর্তমানে বন্ধ আছে।' });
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
    const pendingProviders = db.providers.filter((p) => p.verificationStatus === 'pending_review').length;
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

  app.get('/api/admin/providers/catalog', requireAdmin, (_req, res) => {
    const db = getDb();
    const items = db.providers.slice().sort((a, b) =>
      String(a.displayName || '').localeCompare(String(b.displayName || ''), 'bn')
    ).map((p) => ({ ...p, profileImageUrl: p.profileImageUrl || db.users.find((user) => user.id === p.userId)?.profileImageUrl }));
    res.json({ items, total: items.length, workers: items.filter((p) => p.entityKind === 'worker').length,
      shops: items.filter((p) => p.entityKind === 'shop').length });
  });

  app.get('/api/admin/users', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({
      items: db.users.map(sanitizeUser),
      passwordResetRequests: db.passwordResetRequests,
    });
  });

  app.patch('/api/admin/users/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    const actorRole = req.authUser?.role;
    if ((target.role === 'admin' || target.role === 'super_admin') && actorRole !== 'super_admin' && target.id !== req.authUser!.userId) {
      return res.status(403).json({ error: 'Admin account edit করতে Super Admin অনুমতি প্রয়োজন।' });
    }
    const { fullName, phone, phoneNumbers, email, villageName, postOfficeName, postOfficeCode, detailedAddress, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, stationName, profileImageUrl, mapLat, mapLng } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2) return res.status(400).json({ error: 'পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।' });
    const phoneResult = normalizeBdPhone(String(phone || ''));
    if (!phoneResult.valid || !phoneResult.normalized) return res.status(400).json({ error: phoneResult.error });
    if (db.users.some((u) => u.id !== target.id && u.phoneNormalized === phoneResult.normalized)) return res.status(409).json({ error: 'এই মোবাইল নম্বর অন্য অ্যাকাউন্টে ব্যবহৃত।' });
    const submittedPhones = Array.isArray(phoneNumbers) ? phoneNumbers : [phoneResult.normalized];
    const normalizedPhones: string[] = [];
    for (const rawPhone of [phoneResult.normalized, ...submittedPhones].filter(Boolean)) {
      const normalized = normalizeBdPhone(String(rawPhone));
      if (!normalized.valid || !normalized.normalized) return res.status(400).json({ error: normalized.error || 'অতিরিক্ত মোবাইল নম্বর সঠিক নয়।' });
      if (!normalizedPhones.includes(normalized.normalized)) normalizedPhones.push(normalized.normalized);
      if (normalizedPhones.length >= 5) break;
    }
    // Validate coordinates before mutating the in-memory record. A rejected request
    // must never leave partially changed user data in the live store.
    let nextMapCoordinates: { lat: number | null; lng: number | null } | undefined;
    if (mapLat !== undefined || mapLng !== undefined) {
      const lat = mapLat === null || mapLat === '' ? null : Number(mapLat);
      const lng = mapLng === null || mapLng === '' ? null : Number(mapLng);
      if (lat === null && lng === null) nextMapCoordinates = { lat: null, lng: null };
      else if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < 20.5 || lat > 26.8 || lng < 88 || lng > 93) {
        return res.status(400).json({ error: 'সঠিক Bangladesh Latitude (20.5–26.8) ও Longitude (88–93) দুটোই দিন।' });
      } else nextMapCoordinates = { lat, lng };
    }
    target.fullName = fullName.trim();
    target.phoneNormalized = phoneResult.normalized;
    target.phoneNumbers = normalizedPhones;
    target.email = typeof email === 'string' && email.trim() ? email.trim().slice(0,120) : undefined;
    target.villageName = typeof villageName === 'string' ? villageName.trim().slice(0,160) : '';
    target.postOfficeName = typeof postOfficeName === 'string' ? postOfficeName.trim().slice(0,160) : '';
    target.postOfficeCode = typeof postOfficeCode === 'string' ? postOfficeCode.trim().slice(0,20) : '';
    target.detailedAddress = typeof detailedAddress === 'string' ? detailedAddress.trim().slice(0,500) : '';
    if(typeof profileImageUrl==='string'&&profileImageUrl.length<=950_000&&(profileImageUrl===''||/^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl)))target.profileImageUrl=profileImageUrl||undefined;
    if (locationId !== undefined) target.locationId = typeof locationId === 'string' && locationId ? locationId : null;
    for (const [key, value] of Object.entries({ divisionId, districtId, upazilaId, policeStationId, municipalityId, cityCorporationId, unionOrAreaId, wardId })) {
      if (value !== undefined) (target as any)[key] = value || null;
    }
    for (const [key, value] of Object.entries({ policeStationName, wardName, localAreaName, stationName })) {
      if (typeof value === 'string') (target as any)[key] = value.trim().slice(0,160);
    }
    if (nextMapCoordinates) {
      target.mapLat = nextMapCoordinates.lat;
      target.mapLng = nextMapCoordinates.lng;
    }
    const linkedProvider = db.providers.find((provider) => provider.userId === target.id);
    if (linkedProvider) {
      linkedProvider.profileImageUrl = target.profileImageUrl;
      linkedProvider.phoneNormalized = target.phoneNormalized;
      linkedProvider.phoneNumbers = [...normalizedPhones];
      linkedProvider.altPhone = normalizedPhones[1];
      linkedProvider.updatedAt = new Date().toISOString();
    }
    target.updatedAt = new Date().toISOString();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'USER_PROFILE_UPDATED', entity:'user', entityId:target.id, summary:`Updated profile details for ${target.fullName}` });
    await persistDb();
    res.json({ user: sanitizeUser(target) });
  });

  app.post('/api/admin/users/:id/archive', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.id === req.authUser!.userId) return res.status(400).json({ error: 'নিজের অ্যাকাউন্ট আর্কাইভ করা যাবে না।' });
    if (target.role === 'super_admin') return res.status(403).json({ error: 'Super Admin account আর্কাইভ করা যাবে না।' });
    if (target.role === 'admin' && req.authUser?.role !== 'super_admin') return res.status(403).json({ error: 'Admin account আর্কাইভ করতে Super Admin অনুমতি প্রয়োজন।' });
    const archived = req.body?.archived === true;
    if (archived) target.archivedAt = new Date().toISOString();
    else delete target.archivedAt;
    target.updatedAt = new Date().toISOString();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:archived?'USER_ARCHIVED':'USER_RESTORED', entity:'user', entityId:target.id, summary:`${archived?'Archived':'Restored'} account ${target.fullName}` });
    await persistDb();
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
    await persistDb();
    res.json({ user: sanitizeUser(target) });
  });

  // Super Admin: create another Admin/Creator account or change user role
  app.post('/api/admin/users', requireAdmin, async (req:AuthedRequest,res) => {
    const { fullName, phone, phoneNumbers, password, role, profileImageUrl, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, detailedAddress, mapLat, mapLng } = req.body || {};
    const accountLat = mapLat == null || mapLat === '' ? null : Number(mapLat); const accountLng = mapLng == null || mapLng === '' ? null : Number(mapLng);
    if ((accountLat === null) !== (accountLng === null) || (accountLat !== null && (!Number.isFinite(accountLat) || accountLng === null || !Number.isFinite(accountLng) || accountLat < 20.5 || accountLat > 26.8 || accountLng < 88 || accountLng > 93))) return res.status(400).json({error:'সঠিক Bangladesh GPS স্থানাঙ্ক দিন।'});
    if (!fullName || String(fullName).trim().length < 2) return res.status(400).json({ error:'নাম লিখুন।' });
    const pn = normalizeBdPhone(String(phone || ''));
    if (!pn.valid || !pn.normalized) return res.status(400).json({ error:pn.error });
    if (!password || String(password).length < 6) return res.status(400).json({ error:'পাসওয়ার্ড অন্তত ৬ অক্ষর।' });
    const allowed = ['customer', 'provider', 'shop_owner'];
    if (!allowed.includes(role)) return res.status(403).json({ error:'Admin এই role তৈরি করতে পারবেন না।' });
    const normalizedPhoneNumbers: string[] = [];
    for (const rawPhone of [pn.normalized, ...(Array.isArray(phoneNumbers) ? phoneNumbers : [])]) {
      const normalized = normalizeBdPhone(String(rawPhone || ''));
      if (!normalized.valid || !normalized.normalized) return res.status(400).json({ error:normalized.error || 'অতিরিক্ত মোবাইল নম্বর সঠিক নয়।' });
      if (!normalizedPhoneNumbers.includes(normalized.normalized)) normalizedPhoneNumbers.push(normalized.normalized);
      if (normalizedPhoneNumbers.length >= 5) break;
    }
    const db = getDb();
    if (db.users.some((u) => u.phoneNormalized === pn.normalized)) return res.status(409).json({ error:'এই নম্বর ইতোমধ্যে ব্যবহৃত।' });
    const now = new Date().toISOString();
    const user = { id:`usr-${crypto.randomUUID().slice(0,8)}`, fullName:String(fullName).trim(), profileImageUrl:typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000 ? profileImageUrl : undefined, phoneNormalized:pn.normalized, phoneNumbers:normalizedPhoneNumbers, passwordHash:hashPassword(String(password)), role:role as UserRole, phoneVerificationStatus:'unverified' as const, accountStatus:'active' as const, locationId:typeof locationId==='string'&&locationId?locationId:null, divisionId:divisionId||null, districtId:districtId||null, upazilaId:upazilaId||null, policeStationId:policeStationId||null, policeStationName:typeof policeStationName==='string'?policeStationName.slice(0,120):undefined, municipalityId:municipalityId||null, cityCorporationId:cityCorporationId||null, unionOrAreaId:unionOrAreaId||null, wardId:wardId||null, wardName:typeof wardName==='string'?wardName.slice(0,80):undefined, localAreaName:typeof localAreaName==='string'?localAreaName.slice(0,160):undefined, villageName:typeof villageName==='string'?villageName.slice(0,160):undefined, stationName:typeof stationName==='string'?stationName.slice(0,120):undefined, detailedAddress:typeof detailedAddress==='string'?detailedAddress.slice(0,500):undefined, mapLat:accountLat, mapLng:accountLng, mustChangePassword:true, createdAt:now, updatedAt:now };
    db.users.push(user);appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'ADMIN_CREATED_USER',entity:'user',entityId:user.id,summary:`Created user ${user.fullName} as ${user.role}`});await persistDb();
    res.status(201).json({user:sanitizeUser(user)});
  });
  app.post('/api/admin/admins', requireAdmin, async (req: AuthedRequest, res) => {
    if (req.authUser?.role !== 'super_admin') {
      return res.status(403).json({ error: 'নতুন অ্যাডমিন/ক্রিয়েটর তৈরি করতে Super Admin অনুমতি প্রয়োজন।' });
    }
    const { fullName, phone, phoneNumbers, email, password, role, profileImageUrl, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, detailedAddress, mapLat, mapLng } = req.body || {};
    const accountLat = mapLat == null || mapLat === '' ? null : Number(mapLat); const accountLng = mapLng == null || mapLng === '' ? null : Number(mapLng);
    if ((accountLat === null) !== (accountLng === null) || (accountLat !== null && (!Number.isFinite(accountLat) || accountLng === null || !Number.isFinite(accountLng) || accountLat < 20.5 || accountLat > 26.8 || accountLng < 88 || accountLng > 93))) return res.status(400).json({error:'সঠিক Bangladesh GPS স্থানাঙ্ক দিন।'});
    if (!fullName || String(fullName).trim().length < 2) {
      return res.status(400).json({ error: 'পূর্ণ নাম লিখুন।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    const normalizedPhoneNumbers: string[] = [];
    for (const rawPhone of [phoneRes.normalized, ...(Array.isArray(phoneNumbers) ? phoneNumbers : [])]) {
      const normalized = normalizeBdPhone(String(rawPhone || ''));
      if (!normalized.valid || !normalized.normalized) return res.status(400).json({ error: normalized.error || 'অতিরিক্ত মোবাইল নম্বর সঠিক নয়।' });
      if (!normalizedPhoneNumbers.includes(normalized.normalized)) normalizedPhoneNumbers.push(normalized.normalized);
      if (normalizedPhoneNumbers.length >= 5) break;
    }
    const db = getDb();
    if (db.users.some((u) => u.phoneNormalized === phoneRes.normalized)) {
      return res.status(409).json({ error: 'এই মোবাইল নম্বরে ইতোমধ্যে একটি অ্যাকাউন্ট রয়েছে।' });
    }
    const assignedRole: UserRole = role === 'super_admin' ? 'super_admin' : 'admin';
    const now = new Date().toISOString();
    const newAdmin = {
      id: `usr-adm-${crypto.randomUUID().slice(0, 6)}`,
      fullName: String(fullName).trim(),
      profileImageUrl: typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000 ? profileImageUrl : undefined,
      phoneNormalized: phoneRes.normalized,
      phoneNumbers: normalizedPhoneNumbers,
      email: typeof email === 'string' && email.trim() ? email.trim().slice(0, 120) : undefined,
      passwordHash: hashPassword(String(password)),
      role: assignedRole,
      phoneVerificationStatus: 'admin_verified' as const,
      accountStatus: 'active' as const,
      locationId: typeof locationId==='string'&&locationId?locationId:null,
      divisionId:divisionId||null, districtId:districtId||null, upazilaId:upazilaId||null, policeStationId:policeStationId||null, policeStationName:typeof policeStationName==='string'?policeStationName.slice(0,120):undefined, municipalityId:municipalityId||null, cityCorporationId:cityCorporationId||null, unionOrAreaId:unionOrAreaId||null, wardId:wardId||null, wardName:typeof wardName==='string'?wardName.slice(0,80):undefined, localAreaName:typeof localAreaName==='string'?localAreaName.slice(0,160):undefined, villageName:typeof villageName==='string'?villageName.slice(0,160):undefined, stationName:typeof stationName==='string'?stationName.slice(0,120):undefined, detailedAddress:typeof detailedAddress==='string'?detailedAddress.slice(0,500):undefined, mapLat:accountLat, mapLng:accountLng,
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
    await persistDb();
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
    await persistDb();
    res.json({ user: sanitizeUser(target) });
  });

  // Admin-assisted password reset (NO OTP)
  app.post('/api/admin/users/:id/reset-password', requireAdmin, async (req: AuthedRequest, res) => {
    const { tempPassword, requestId } = req.body || {};
    if (!tempPassword || String(tempPassword).length < 6) {
      return res.status(400).json({ error: 'Temporary password must be at least 6 characters.' });
    }
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    target.passwordHash = hashPassword(String(tempPassword));
    target.mustChangePassword = true;
    target.updatedAt = new Date().toISOString();

    if (requestId) {
      const reqItem = db.passwordResetRequests.find((r) => r.id === requestId);
      if (reqItem) reqItem.status = 'completed';
    }

    appendAuditLog({
      actorId: req.authUser!.userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'ADMIN_PASSWORD_RESET',
      entity: 'user',
      entityId: target.id,
      summary: `Admin issued temporary password (no OTP) for ${target.phoneNormalized}`,
    });
    await persistDb();
    res.json({ ok: true, user: sanitizeUser(target) });
  });

  // Admin-only review queue. Backfill unassigned/stale records to the least-loaded active Admin or Super Admin.
  // Super Admin always sees every pending record, including records assigned to another reviewer.
  app.get('/api/admin/providers/pending-review', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const actor = req.authUser!;
    const activeAdmins = db.users.filter((user) =>
      user.accountStatus === 'active' && (user.role === 'admin' || user.role === 'super_admin') && !user.archivedAt
    );
    const activeAdminIds = new Set(activeAdmins.map((user) => user.id));
    const openCounts = new Map<string, number>();
    for (const admin of activeAdmins) openCounts.set(admin.id, 0);
    for (const provider of db.providers) {
      if (provider.verificationStatus === 'pending_review' && provider.reviewAssignedToUserId && openCounts.has(provider.reviewAssignedToUserId)) {
        openCounts.set(provider.reviewAssignedToUserId, (openCounts.get(provider.reviewAssignedToUserId) || 0) + 1);
      }
    }
    let assignmentsChanged = false;
    const unassigned = db.providers
      .filter((provider) => provider.verificationStatus === 'pending_review' &&
        (!provider.reviewAssignedToUserId || !activeAdminIds.has(provider.reviewAssignedToUserId)))
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    for (const provider of unassigned) {
      if (provider.reviewAssignedToUserId && !activeAdminIds.has(provider.reviewAssignedToUserId)) {
        delete provider.reviewAssignedToUserId;
        delete provider.reviewAssignedToName;
        delete provider.reviewAssignedAt;
        assignmentsChanged = true;
      }
      const reviewer = [...activeAdmins].sort((a, b) =>
        (openCounts.get(a.id) || 0) - (openCounts.get(b.id) || 0) || String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
      )[0];
      if (!reviewer) break;
      provider.reviewAssignedToUserId = reviewer.id;
      provider.reviewAssignedToName = reviewer.fullName;
      provider.reviewAssignedAt = new Date().toISOString();
      provider.updatedAt = new Date().toISOString();
      openCounts.set(reviewer.id, (openCounts.get(reviewer.id) || 0) + 1);
      assignmentsChanged = true;
      appendAuditLog({
        actorId: actor.userId,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'PROVIDER_REVIEW_AUTO_ASSIGNED',
        entity: 'provider_profile',
        entityId: provider.id,
        summary: 'Automatically assigned pending provider review to ' + reviewer.fullName,
      });
    }
    if (assignmentsChanged) await persistDb();
    const items = db.providers
      .filter((provider) => provider.verificationStatus === 'pending_review')
      .filter((provider) => actor.role === 'super_admin' || actor.role === 'admin')
      .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
      .map((provider) => ({ ...provider, profileImageUrl: provider.profileImageUrl || db.users.find((user) => user.id === provider.userId)?.profileImageUrl }));
    res.json({ items, totalPending: db.providers.filter((provider) => provider.verificationStatus === 'pending_review').length });
  });

  // Admin Worker / Shop Creation (with phone deduplication)
  app.post('/api/admin/workers', requireAdmin, async (req: AuthedRequest, res) => {
    const {
      entityKind,
      displayName,
      ownerName,
      phone,
      phoneNumbers,
      initialPassword,
      categoryIds,
      skills,
      serviceMode,
      locationId,
      divisionId, districtId, upazilaId, policeStationId, policeStationName, cityCorporationId, unionOrAreaId, municipalityId, wardId, wardName, localAreaName, villageName, stationName,
      addressBn,
      baseRate,
      travelFeeBase,
      openingHours,
      profileImageUrl,
    } = req.body || {};

    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const normalizedPhoneNumbers: string[] = [];
    for (const raw of [phoneRes.normalized, ...(Array.isArray(phoneNumbers) ? phoneNumbers : [])]) {
      const parsed = normalizeBdPhone(String(raw || ''));
      if (!parsed.valid || !parsed.normalized) return res.status(400).json({ error: parsed.error || 'মোবাইল নম্বর সঠিক নয়।' });
      if (!normalizedPhoneNumbers.includes(parsed.normalized)) normalizedPhoneNumbers.push(parsed.normalized);
      if (normalizedPhoneNumbers.length >= 5) break;
    }
    if (!displayName || String(displayName).trim().length < 2) {
      return res.status(400).json({ error: 'নাম লিখুন।' });
    }

    const db = getDb();
    let user = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
    let deduplicated = false;
    const now = new Date().toISOString();

    if (user) {
      deduplicated = true;
    } else {
      const pw = String(initialPassword || 'Charu@2026');
      user = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        fullName: String(displayName).trim(),
        profileImageUrl: typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000 ? profileImageUrl : undefined,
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
    user.phoneNumbers = [...normalizedPhoneNumbers];
    if (typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000) user.profileImageUrl = profileImageUrl;

    const kind = entityKind === 'shop' ? 'shop' : 'worker';
    const existingProvider = db.providers.find((p) => p.phoneNormalized === phoneRes.normalized && p.entityKind === kind);
    if (existingProvider) {
      if (existingProvider.userId && existingProvider.userId !== 'community-unclaimed' && existingProvider.userId !== user.id) {
        return res.status(409).json({ error: 'এই মোবাইল নম্বরের সেবা-প্রোফাইল অন্য অ্যাকাউন্টের সঙ্গে যুক্ত। অ্যাডমিন যাচাই ছাড়া নতুন আইডি তৈরি করা যাবে না।' });
      }
      existingProvider.userId = user.id;
      existingProvider.phoneNumbers = [...normalizedPhoneNumbers];
      existingProvider.altPhone = normalizedPhoneNumbers[1];
      if (divisionId) existingProvider.divisionId = divisionId;
      if (districtId) existingProvider.districtId = districtId;
      if (upazilaId !== undefined) existingProvider.upazilaId = upazilaId || null;
      if (policeStationId !== undefined) existingProvider.policeStationId = policeStationId || null;
      if (typeof policeStationName === 'string') existingProvider.policeStationName = policeStationName.trim().slice(0,120);
      if (municipalityId !== undefined) existingProvider.municipalityId = municipalityId || null;
      if (cityCorporationId !== undefined) existingProvider.cityCorporationId = cityCorporationId || null;
      if (unionOrAreaId !== undefined) existingProvider.unionOrAreaId = unionOrAreaId || null;
      if (wardId !== undefined) existingProvider.wardId = wardId || null;
      if (typeof wardName === 'string') existingProvider.wardName = wardName.trim().slice(0,80);
      if (typeof localAreaName === 'string') existingProvider.localAreaName = localAreaName.trim().slice(0,160);
      if (typeof villageName === 'string') existingProvider.villageName = villageName.trim().slice(0,160);
      if (typeof stationName === 'string') existingProvider.stationName = stationName.trim().slice(0,120);
      if (user.role === 'customer') user.role = kind === 'shop' ? 'shop_owner' : 'provider';
      if (kind === 'shop' && typeof ownerName === 'string' && ownerName.trim()) existingProvider.ownerName = ownerName.trim().slice(0, 120);
      if (Array.isArray(categoryIds)) existingProvider.categoryIds = [...new Set([...existingProvider.categoryIds, ...categoryIds])];
      if (Array.isArray(skills)) existingProvider.skills = [...new Set([...existingProvider.skills, ...skills.map(String).map((value) => value.trim()).filter(Boolean)])];
      existingProvider.updatedAt = now;
      appendAuditLog({
        actorId: req.authUser!.userId,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'ADMIN_PROVIDER_PROFILE_REUSED',
        entity: 'provider_profile',
        entityId: existingProvider.id,
        summary: `Reused existing ${kind} profile for phone-matched account; preserved original Provider ID and history.`,
      });
      await persistDb();
      return res.status(200).json({ provider: existingProvider, deduplicated: true });
    }

    const loc = [
      locationId, wardId, unionOrAreaId, municipalityId, cityCorporationId,
      policeStationId, upazilaId, districtId, divisionId,
    ].filter((id): id is string => typeof id === 'string' && id.length > 0)
      .map((id) => db.locations.find((item) => item.id === id))
      .find((item) => Boolean(item)) || null;
    const newProvider: ProviderProfile = {
      id: `prv-${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      entityKind: entityKind === 'shop' ? 'shop' : 'worker',
      displayName: String(displayName).trim(),
      profileImageUrl: typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000 ? profileImageUrl : undefined,
      shopName: entityKind === 'shop' ? String(displayName).trim() : undefined,
      ownerName: entityKind === 'shop' && typeof ownerName === 'string' ? ownerName.trim().slice(0, 120) || undefined : undefined,
      phoneNormalized: phoneRes.normalized,
      phoneNumbers: normalizedPhoneNumbers,
      altPhone: normalizedPhoneNumbers[1],
      bioBn: 'অ্যাডমিন দ্বারা নিবন্ধিত ও যাচাইকৃত প্রোফাইল।',
      bioEn: 'Admin-created & verified local service profile.',
      categoryIds: Array.isArray(categoryIds) && categoryIds.length > 0 ? categoryIds : ['cat-other'],
      skills: Array.isArray(skills) ? skills.map(String).filter(Boolean).slice(0, 50) : [],
      experienceYears: 3,
      serviceMode: serviceMode === 'home' || serviceMode === 'shop' || serviceMode === 'both' ? serviceMode : 'both',
      divisionId: divisionId || loc?.divisionId || 'div-ctg',
      districtId: districtId || loc?.districtId || 'dist-ctg',
      upazilaId: upazilaId || loc?.upazilaId || null,
      policeStationId: policeStationId || (loc?.type === 'police_station' ? loc.id : null),
      policeStationName: typeof policeStationName === 'string' ? policeStationName.trim().slice(0,120) : '',
      municipalityId: typeof municipalityId === 'string' ? municipalityId : null,
      cityCorporationId: cityCorporationId || null,
      unionOrAreaId: unionOrAreaId || (loc?.type === 'union' ? loc.id : null),
      wardId: wardId || null,
      wardName: typeof wardName === 'string' ? wardName.trim().slice(0,80) : '',
      localAreaName: typeof localAreaName === 'string' ? localAreaName.trim().slice(0,160) : '',
      villageName: typeof villageName === 'string' ? villageName.trim().slice(0,160) : '',
      stationName: typeof stationName === 'string' ? stationName.trim().slice(0,120) : '',
      addressBn: String(addressBn || loc?.nameBn || 'বাংলাদেশ'),
      addressEn: loc?.nameEn || 'Bangladesh',
      lat: loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lat : null,
      lng: loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lng : null,
      mapLocationPrecision: loc ? 'area' : undefined,
      serviceAreaIds: loc ? [loc.id] : [],
      maxTravelRadiusKm: serviceMode === 'shop' ? 0 : 12,
      travelFeeBase: serviceMode === 'shop' ? 0 : Number(travelFeeBase) || 100,
      travelFeePolicy: serviceMode === 'shop' ? 'দোকানে গিয়ে সেবা' : 'এলাকা অনুযায়ী যাতায়াত খরচ',
      baseRate: Math.max(0, Number(baseRate) || 0),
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

    await persistDb();
    res.status(201).json({ provider: newProvider, deduplicated });
  });

  app.post('/api/admin/workers/merge', requireAdmin, async (req: AuthedRequest, res) => {
    const db=getDb();
    if(req.authUser!.role!=='super_admin')return res.status(403).json({error:'শুধু Super Admin প্রোফাইল একত্র করতে পারবেন।'});
    const sourceId=String(req.body?.sourceProviderId||'').trim();
    const targetId=String(req.body?.targetProviderId||'').trim();
    const confirmation=String(req.body?.confirmation||'').trim();
    if(!sourceId||!targetId||sourceId===targetId)return res.status(400).json({error:'দুটি আলাদা Provider ID দিন।'});
    if(confirmation!==`MERGE ${sourceId} INTO ${targetId}`)return res.status(400).json({error:'নিরাপত্তার জন্য সঠিক Merge Confirmation লিখুন।'});
    const source=db.providers.find(p=>p.id===sourceId);
    const target=db.providers.find(p=>p.id===targetId);
    if(!source||!target)return res.status(404).json({error:'একটি বা উভয় Provider ID পাওয়া যায়নি।'});
    if(source.phoneNormalized!==target.phoneNormalized)return res.status(409).json({error:'দুটি প্রোফাইলের মোবাইল নম্বর এক নয়। আগে পরিচয় যাচাই করুন; এই টুল দিয়ে ভিন্ন নম্বর merge করা যাবে না।'});
    if(source.userId&&source.userId!=='community-unclaimed'&&target.userId&&target.userId!=='community-unclaimed'&&source.userId!==target.userId)return res.status(409).json({error:'দুটি প্রোফাইল আলাদা অ্যাকাউন্টে যুক্ত। অ্যাকাউন্ট মালিকানা যাচাই ছাড়া merge বন্ধ রাখা হয়েছে।'});
    const now=new Date().toISOString();
    const linkedUserId=(source.userId&&source.userId!=='community-unclaimed')?source.userId:target.userId;
    const user=linkedUserId?db.users.find(u=>u.id===linkedUserId):undefined;
    if(user){
      if(user.phoneNormalized!==source.phoneNormalized)return res.status(409).json({error:'লিংক করা অ্যাকাউন্টের মোবাইল নম্বর মেলে না।'});
      target.userId=user.id;
      user.role=target.entityKind==='shop'?'shop_owner':'provider';
      user.updatedAt=now;
    }
    target.phoneNormalized=source.phoneNormalized;
    if(target.entityKind==='shop'){
      target.ownerName=target.ownerName||source.ownerName||source.displayName;
      target.shopName=target.shopName||target.displayName;
    }
    target.categoryIds=[...new Set([...(target.categoryIds||[]),...(source.categoryIds||[])])];
    target.skills=[...new Set([...(target.skills||[]),...(source.skills||[])])];
    for(const key of ['profileImageUrl','altPhone','bioBn','bioEn','addressBn','addressEn','divisionId','districtId','upazilaId','policeStationId','policeStationName','municipalityId','cityCorporationId','unionOrAreaId','wardId','wardName','localAreaName','villageName','stationName','openingHours','travelFeePolicy','quotationPolicy'] as const){
      const dst=target as any, src=source as any;
      if((dst[key]===undefined||dst[key]===null||dst[key]==='')&&src[key]!==undefined&&src[key]!==null&&src[key]!=='')dst[key]=src[key];
    }
    target.serviceAreaIds=[...new Set([...(target.serviceAreaIds||[]),...(source.serviceAreaIds||[])])];
    target.workingDays=[...new Set([...(target.workingDays||[]),...(source.workingDays||[])])];
    target.completedJobs=(target.completedJobs||0)+(source.completedJobs||0);
    (target as any).mergedFromProviderIds=[...new Set([...((target as any).mergedFromProviderIds||[]),source.id])];
    const isManualClaimMerge = target.possibleDuplicateProviderId === source.id || source.possibleDuplicateProviderId === target.id;
    if (isManualClaimMerge) {
      target.profileClaimReviewStatus = 'approved';
      target.possibleDuplicateProviderId = undefined;
    }
    target.updatedAt=now;
    let transferredBookings=0,transferredReviews=0;
    for(const booking of db.bookings){if(booking.providerId===source.id){booking.providerId=target.id;transferredBookings++;}}
    for(const review of db.reviews){if(review.providerId===source.id){review.providerId=target.id;transferredReviews++;}}
    for(const item of db.complaints as any[]){if(item.providerId===source.id)item.providerId=target.id;}
    for(const item of db.messages as any[]){if(item.providerId===source.id)item.providerId=target.id;}
    for(const item of db.services as any[]){if(item.providerId===source.id)item.providerId=target.id;}
    const stats=calculateProviderRatingStats(db.reviews.filter(r=>r.providerId===target.id));
    target.ratingAvg=stats.ratingAvg;target.reviewCount=stats.reviewCount;
    db.providers=db.providers.filter(p=>p.id!==source.id);
    appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'PROVIDER_PROFILES_MERGED',entity:'provider_profile',entityId:target.id,summary:`Merged ${source.id} (${source.displayName}) into ${target.id} (${target.displayName}); transferred ${transferredBookings} bookings and ${transferredReviews} reviews.`});
    await persistDb();
    return res.json({provider:target,mergedProviderId:source.id,transferredBookings,transferredReviews});
  });

  app.put('/api/admin/workers/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db=getDb(); const p=db.providers.find(x=>x.id===req.params.id); if(!p)return res.status(404).json({error:'Profile not found.'});
    const {displayName,ownerName,phone,altPhone,phoneNumbers,categoryIds,serviceMode,locationId,divisionId,districtId,upazilaId,policeStationId,policeStationName,municipalityId,cityCorporationId,unionOrAreaId,wardId,wardName,localAreaName,villageName,stationName,addressBn,addressEn,baseRate,travelFeeBase,openingHours,bioBn,bioEn,experienceYears,skills,availableNow,maxTravelRadiusKm,profileImageUrl,travelFeePolicy,quotationPolicy,appointmentRequired,workingDays,branches,staffNames,mapLat,mapLng,mapLocationPrecision}=req.body||{};
    if(displayName!==undefined){if(String(displayName).trim().length<2)return res.status(400).json({error:'নাম লিখুন।'});p.displayName=String(displayName).trim();if(p.entityKind==='shop')p.shopName=p.displayName;}
    if(p.entityKind==='shop' && ownerName!==undefined){p.ownerName=String(ownerName).trim().slice(0,120)||undefined;}
    if(phone!==undefined){const normalized=normalizeBdPhone(String(phone));if(!normalized.valid||!normalized.normalized)return res.status(400).json({error:normalized.error});if(db.users.some(u=>u.phoneNormalized===normalized.normalized&&u.id!==p.userId))return res.status(409).json({error:'এই মোবাইল অন্য অ্যাকাউন্টে ব্যবহৃত।'});p.phoneNormalized=normalized.normalized;const linked=db.users.find(u=>u.id===p.userId);if(linked)linked.phoneNormalized=normalized.normalized;}
    if(Array.isArray(categoryIds)&&categoryIds.length)p.categoryIds=categoryIds;
    if(['home','shop','both'].includes(serviceMode)){p.serviceMode=serviceMode;if(serviceMode==='shop')p.maxTravelRadiusKm=0;else if(maxTravelRadiusKm===undefined&&p.maxTravelRadiusKm===undefined)p.maxTravelRadiusKm=12;}
    if(locationId){const loc=db.locations.find(x=>x.id===locationId);if(!loc||loc.type==='post_office')return res.status(400).json({error:'সেবার এলাকার জন্য সঠিক লোকেশন নির্বাচন করুন; পোস্ট অফিস Map Location হিসেবে ব্যবহার করা যাবে না।'});p.divisionId=loc.divisionId||p.divisionId;p.districtId=loc.districtId||p.districtId;p.upazilaId=loc.upazilaId||null;p.policeStationId=loc.type==='police_station'?loc.id:null;p.unionOrAreaId=loc.type==='union'?loc.id:null;p.serviceAreaIds=[loc.id];p.lat=loc.lat;p.lng=loc.lng;p.mapLocationPrecision='area';}
    if(divisionId!==undefined)p.divisionId=divisionId||p.divisionId;if(districtId!==undefined)p.districtId=districtId||p.districtId;if(upazilaId!==undefined)p.upazilaId=upazilaId||null;if(policeStationId!==undefined)p.policeStationId=policeStationId||null;if(typeof policeStationName==='string')p.policeStationName=policeStationName.trim().slice(0,120);if(municipalityId!==undefined)p.municipalityId=municipalityId||null;if(cityCorporationId!==undefined)p.cityCorporationId=cityCorporationId||null;if(unionOrAreaId!==undefined)p.unionOrAreaId=unionOrAreaId||null;if(wardId!==undefined)p.wardId=wardId||null;if(typeof wardName==='string')p.wardName=wardName.trim().slice(0,80);if(typeof localAreaName==='string')p.localAreaName=localAreaName.trim().slice(0,160);if(typeof wardName==='string')p.wardName=wardName.trim().slice(0,80);if(typeof localAreaName==='string')p.localAreaName=localAreaName.trim().slice(0,160);if(typeof villageName==='string')p.villageName=villageName.trim().slice(0,160);if(typeof stationName==='string')p.stationName=stationName.trim().slice(0,120);
    if(addressBn!==undefined)p.addressBn=String(addressBn).slice(0,500);if(addressEn!==undefined)p.addressEn=String(addressEn).slice(0,500);
     // Admin-only exact pin correction. Clearing both fields falls back to the selected address area.
     if(mapLat!==undefined||mapLng!==undefined){
       const latText=mapLat===null||mapLat===''?'':String(mapLat);
       const lngText=mapLng===null||mapLng===''?'':String(mapLng);
       if(!latText&&!lngText){p.lat=null;p.lng=null;p.mapLocationPrecision='area';}
       else{
         const lat=Number(latText),lng=Number(lngText);
         if(!latText||!lngText||!Number.isFinite(lat)||!Number.isFinite(lng)||lat<20.5||lat>26.8||lng<88||lng>93||lat===0||lng===0)
           return res.status(400).json({error:'সঠিক Bangladesh Latitude (20.5–26.8) ও Longitude (88–93) দুটোই দিন।'});
         p.lat=lat;p.lng=lng;p.mapLocationPrecision=mapLocationPrecision==='exact'?'exact':'area';
       }
     }
    if(typeof altPhone==='string'){
      if(!altPhone.trim())p.altPhone=undefined;
      else{
        const altPhoneRes=normalizeBdPhone(altPhone);
        if(!altPhoneRes.valid||!altPhoneRes.normalized)return res.status(400).json({error:altPhoneRes.error||'বিকল্প মোবাইল নম্বর সঠিক নয়।'});
        if(altPhoneRes.normalized===p.phoneNormalized)return res.status(400).json({error:'প্রধান ও বিকল্প মোবাইল নম্বর আলাদা হতে হবে।'});
        p.altPhone=altPhoneRes.normalized;
      }
    }
    if(Array.isArray(phoneNumbers)){
      const normalizedPhones:string[]=[];
      for(const raw of phoneNumbers.slice(0,5)){
        const parsed=normalizeBdPhone(String(raw||''));
        if(!parsed.valid||!parsed.normalized)return res.status(400).json({error:parsed.error||'মোবাইল নম্বর সঠিক নয়।'});
        if(!normalizedPhones.includes(parsed.normalized))normalizedPhones.push(parsed.normalized);
      }
      if(normalizedPhones.length&&normalizedPhones[0]!==p.phoneNormalized)return res.status(400).json({error:'প্রথম নম্বরটি প্রধান মোবাইল নম্বরের সঙ্গে মিলতে হবে।'});
      p.phoneNumbers=normalizedPhones;
      p.altPhone=normalizedPhones[1];
      const linked=db.users.find(u=>u.id===p.userId);
      if(linked){linked.phoneNumbers=[...normalizedPhones];linked.phoneNormalized=p.phoneNormalized;}
    }
    if(typeof profileImageUrl==='string'&&profileImageUrl.length<=950_000&&(profileImageUrl===''||/^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl)))p.profileImageUrl=profileImageUrl||undefined;
    if(bioEn!==undefined)p.bioEn=String(bioEn).slice(0,500);
    if(travelFeePolicy!==undefined)p.travelFeePolicy=String(travelFeePolicy).slice(0,300);
    if(quotationPolicy!==undefined)p.quotationPolicy=String(quotationPolicy).slice(0,500);
    if(typeof appointmentRequired==='boolean')p.appointmentRequired=appointmentRequired;
    if(Array.isArray(workingDays))p.workingDays=workingDays.map(String).slice(0,7);
    if(Array.isArray(branches))p.branches=branches.slice(0,30);
    if(Array.isArray(staffNames))p.staffNames=staffNames.map(String).slice(0,100);
    if(baseRate!==undefined)p.baseRate=Math.max(0,Number(baseRate)||0);
    if(travelFeeBase!==undefined)p.travelFeeBase=p.serviceMode==='shop'?0:Math.max(0,Number(travelFeeBase)||0);
    if(openingHours!==undefined)p.openingHours=String(openingHours);if(bioBn!==undefined)p.bioBn=String(bioBn);if(experienceYears!==undefined)p.experienceYears=Math.max(0,Number(experienceYears)||0);if(Array.isArray(skills))p.skills=skills.map(String).slice(0,50);if(typeof availableNow==='boolean')p.availableNow=availableNow;if(maxTravelRadiusKm!==undefined)p.maxTravelRadiusKm=p.serviceMode==='shop'?0:Math.max(0,Number(maxTravelRadiusKm)||0);
    p.updatedAt=new Date().toISOString();
    appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'PROVIDER_UPDATED',entity:'provider_profile',entityId:p.id,summary:`Updated provider/shop ${p.displayName}`});
    await persistDb();
    res.json({provider:p});
  });

  app.put('/api/admin/branches/:providerId', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const provider = db.providers.find(item=>item.id===req.params.providerId && item.entityKind==='shop');
    if (!provider) return res.status(404).json({ error:'প্রতিষ্ঠান পাওয়া যায়নি।' });
    const branches = req.body?.branches;
    const staffNames = req.body?.staffNames;
    if (!Array.isArray(branches) || branches.length > 30) return res.status(400).json({ error:'সর্বোচ্চ ৩০টি শাখা যোগ করা যাবে।' });
    const cleanBranches = [];
    for (const branch of branches) {
      const location = db.locations.find(item=>item.id===branch?.locationId && item.status==='active');
      const lat = branch?.lat === null || branch?.lat === undefined || branch?.lat === '' ? null : Number(branch.lat);
      const lng = branch?.lng === null || branch?.lng === undefined || branch?.lng === '' ? null : Number(branch.lng);
      const hasLat = lat !== null; const hasLng = lng !== null;
      const validCoordinates = hasLat && hasLng && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Number(lat) >= 20.5 && Number(lat) <= 26.8 && Number(lng) >= 88 && Number(lng) <= 93;
      if (!branch || typeof branch.id!=='string' || typeof branch.name!=='string' || branch.name.trim().length<2 || typeof branch.address!=='string' || branch.address.trim().length<5 || !location || hasLat !== hasLng || (hasLat && !validCoordinates)) return res.status(400).json({ error:'প্রতিটি শাখার নাম, ঠিকানা ও সক্রিয় লোকেশন প্রয়োজন। GPS থাকলে বৈধ বাংলাদেশ স্থানাঙ্ক দিন; GPS না থাকলে স্থানাঙ্ক খালি রাখা যাবে।' });
      cleanBranches.push({ id:branch.id.slice(0,80), name:branch.name.trim().slice(0,120), address:branch.address.trim().slice(0,500), locationId:location.id, openingHours:String(branch.openingHours||'').slice(0,160), lat:validCoordinates ? Number(lat) : null, lng:validCoordinates ? Number(lng) : null });
    }
    provider.branches = cleanBranches;
    if (Array.isArray(staffNames)) provider.staffNames = [...new Set(staffNames.filter((name:unknown)=>typeof name==='string').map((name:string)=>name.trim()).filter(Boolean).map((name:string)=>name.slice(0,120)))].slice(0,100);
    provider.updatedAt = new Date().toISOString();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'PROVIDER_BRANCHES_UPDATED', entity:'provider_profile', entityId:provider.id, summary:`Updated ${cleanBranches.length} branch(es) and service team for ${provider.displayName}.` });
    await persistDb();
    res.json({ provider });
  });

  app.post('/api/admin/workers/:id/reviewer', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const provider = db.providers.find((item) => item.id === req.params.id);
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    const reviewerUserId = typeof req.body?.reviewerUserId === 'string' && req.body.reviewerUserId.trim() ? req.body.reviewerUserId.trim() : null;
    if (reviewerUserId) {
      const reviewer = db.users.find((user) => user.id === reviewerUserId && user.accountStatus === 'active' && (user.role === 'admin' || user.role === 'super_admin'));
      if (!reviewer) return res.status(400).json({ error: 'শুধু সক্রিয় Admin বা Super Admin-কে রিভিউ দায়িত্ব দেওয়া যাবে।' });
      provider.reviewAssignedToUserId = reviewer.id;
      provider.reviewAssignedToName = reviewer.fullName;
      provider.reviewAssignedAt = new Date().toISOString();
    } else {
      delete provider.reviewAssignedToUserId;
      delete provider.reviewAssignedToName;
      delete provider.reviewAssignedAt;
    }
    provider.updatedAt = new Date().toISOString();
    appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PROVIDER_REVIEW_ASSIGNED', entity: 'provider_profile', entityId: provider.id, summary: reviewerUserId ? 'Assigned provider review to ' + provider.reviewAssignedToName : 'Removed provider review assignment' });
    await persistDb();
    res.json({ provider });
  });

  app.post('/api/admin/workers/:id/verify', requireAdmin, async (req: AuthedRequest, res) => {
    const { verificationStatus } = req.body || {};
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    const db = getDb();
    const provider = db.providers.find((p) => p.id === req.params.id);
    if (!provider) return res.status(404).json({ error: 'Provider not found.' });
    if (provider.verificationStatus === 'pending_review' && req.authUser!.role !== 'super_admin' && provider.reviewAssignedToUserId && provider.reviewAssignedToUserId !== req.authUser!.userId) {
      return res.status(403).json({ error: 'এই প্রোফাইলটি অন্য Admin-এর রিভিউ দায়িত্বে বরাদ্দ।' });
    }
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
      summary: verificationStatus === 'rejected'
        ? `Rejected ${provider.displayName}. Reason: ${reason}`
        : `Updated ${provider.displayName} verificationStatus to ${verificationStatus}`,
    });
    await persistDb();
    res.json({ provider });
  });

  // Review Moderation (Admin)
  // Publicly discovered listings stay outside the live provider catalog until reviewed.
  app.get('/api/admin/provider-candidates', requireAdmin, (_req, res) => {
    const db = getDb();
    const items = Array.isArray(db.providerCandidates) ? db.providerCandidates : [];
    res.json({ items: items.slice().sort((a, b) => String(a.status || '').localeCompare(String(b.status || '')) || String(a.displayName || '').localeCompare(String(b.displayName || ''))) });
  });

  app.patch('/api/admin/provider-candidates/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const { status, notes } = req.body || {};
    if (!['pending_review', 'approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'অবৈধ যাচাই স্ট্যাটাস।' });
    }
    const db = getDb();
    if (!Array.isArray(db.providerCandidates)) db.providerCandidates = [];
    const candidate = db.providerCandidates.find((item) => item.id === req.params.id);
    if (!candidate) return res.status(404).json({ error: 'Candidate not found.' });
    candidate.status = status as ProviderCandidate['status'];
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
    await persistDb();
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

    await persistDb();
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
    await persistDb();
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
      descriptionEn,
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
    if (descriptionEn !== undefined) cat.descriptionEn = String(descriptionEn);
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
    await persistDb();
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
    await persistDb();
    res.json({ category: cat });
  });

  // Admin Location Management
const locationParentTypes: Record<LocationType, LocationType[]> = {division:[],district:['division'],upazila:['district'],police_station:['district','upazila'],union:['upazila'],municipality:['upazila'],city_corporation:['district'],ward:['union','municipality','city_corporation'],village:['union','municipality','ward','police_station','upazila'],post_office:['district','upazila','union']};
  const validLocationTypes=Object.keys(locationParentTypes) as LocationType[];
  const resolveLocationAncestors=(db:ReturnType<typeof getDb>,parent:BangladeshLocation|null)=>{
    let cursor=parent;let divisionId:string|null=null,districtId:string|null=null,upazilaId:string|null=null;const seen=new Set<string>();
    while(cursor&&!seen.has(cursor.id)){seen.add(cursor.id);if(cursor.type==='division')divisionId=cursor.id;if(cursor.type==='district')districtId=cursor.id;if(cursor.type==='upazila')upazilaId=cursor.id;cursor=cursor.parentId?db.locations.find(x=>x.id===cursor!.parentId)||null:null;}
    return {divisionId,districtId,upazilaId};
  };
  app.post('/api/admin/locations',requireAdmin,async (req:AuthedRequest,res) => {
    const {type,nameBn,nameEn,parentId,aliases,lat,lng,code}=req.body||{};
    const hasLat=lat!==undefined&&lat!==null&&lat!=='',hasLng=lng!==undefined&&lng!==null&&lng!=='';
    if(hasLat!==hasLng||(hasLat&&(!Number.isFinite(Number(lat))||!Number.isFinite(Number(lng))||Number(lat)<20.5||Number(lat)>26.8||Number(lng)<88||Number(lng)>93)))return res.status(400).json({error:'সঠিক Latitude ও Longitude জোড়া হিসেবে দিন; অনুপস্থিত স্থানাঙ্ক অনুমান করা হবে না।'});
    if(!validLocationTypes.includes(type))return res.status(400).json({error:'সঠিক লোকেশন Entity নির্বাচন করুন।'});
    if(!String(nameBn||'').trim()||!String(nameEn||'').trim())return res.status(400).json({error:'বাংলা ও ইংরেজি নাম আবশ্যক।'});
    const db=getDb(),parent=parentId?db.locations.find(l=>l.id===parentId)||null:null,expected=locationParentTypes[type as LocationType];
    if(expected.length&&(!parent||!expected.includes(parent.type)))return res.status(400).json({error:`${type} Entity-এর জন্য সঠিক Parent নির্বাচন করুন: ${expected.join(', ')}`});
    if(!expected.length&&parent)return res.status(400).json({error:'বিভাগের কোনো Parent থাকবে না।'});
    const duplicate=db.locations.find(l=>l.type===type&&l.parentId===(parent?.id||null)&&normalizeSearchText(l.nameEn)===normalizeSearchText(String(nameEn)));
    if(duplicate)return res.status(409).json({error:'এই Parent-এর অধীনে একই নামে লোকেশন আগে থেকেই আছে।'});
    const loc:BangladeshLocation={id:`loc-${crypto.randomUUID().slice(0,8)}`,type:type as LocationType,nameBn:String(nameBn).trim(),nameEn:String(nameEn).trim(),parentId:parent?.id||null,...resolveLocationAncestors(db,parent),aliases:Array.isArray(aliases)?aliases.map(String):String(aliases||'').split(',').map(x=>x.trim()).filter(Boolean),code:String(code||`BD-${crypto.randomUUID().slice(0,8).toUpperCase()}`).trim(),lat:hasLat?Number(lat):null,lng:hasLng?Number(lng):null,coordinateStatus:hasLat&&hasLng?'source_provided':'missing',status:'active'};
    db.locations.push(loc);appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'LOCATION_ADDED',entity:'location',entityId:loc.id,summary:`Added ${loc.type}: ${loc.nameBn} (${loc.nameEn})`});await persistDb();
    res.status(201).json({location:loc});
  });
  app.put('/api/admin/locations/:id',requireAdmin,async (req:AuthedRequest,res) => {
    const db=getDb(),loc=db.locations.find(x=>x.id===req.params.id);if(!loc)return res.status(404).json({error:'Location not found'});
    const {nameBn,nameEn,parentId,aliases,status,lat,lng,type,code}=req.body||{};const nextType=(type??loc.type) as LocationType;
    if(!validLocationTypes.includes(nextType))return res.status(400).json({error:'Invalid location type'});
    const nextParentId=parentId===undefined?loc.parentId:(parentId||null),parent=nextParentId?db.locations.find(x=>x.id===nextParentId)||null:null,expected=locationParentTypes[nextType],hierarchyChanged=nextType!==loc.type||nextParentId!==loc.parentId;
    if(hierarchyChanged&&expected.length&&(!parent||!expected.includes(parent.type)))return res.status(400).json({error:`${nextType} Entity-এর জন্য সঠিক Parent নির্বাচন করুন: ${expected.join(', ')}`});
    if(hierarchyChanged&&!expected.length&&parent)return res.status(400).json({error:'বিভাগের কোনো Parent থাকবে না।'});
    let cursor=parent;const seen=new Set<string>([loc.id]);while(cursor){if(seen.has(cursor.id))return res.status(400).json({error:'Parent পরিবর্তনে circular hierarchy তৈরি হবে।'});seen.add(cursor.id);cursor=cursor.parentId?db.locations.find(x=>x.id===cursor!.parentId)||null:null;}
    loc.type=nextType;if(nameBn!==undefined)loc.nameBn=String(nameBn).trim();if(nameEn!==undefined)loc.nameEn=String(nameEn).trim();if(code!==undefined)loc.code=String(code).trim();loc.parentId=parent?.id||null;Object.assign(loc,resolveLocationAncestors(db,parent));
    if(aliases!==undefined)loc.aliases=Array.isArray(aliases)?aliases.map(String):String(aliases).split(',').map(x=>x.trim()).filter(Boolean);if(status==='active'||status==='inactive')loc.status=status;if(lat!==undefined||lng!==undefined){const latText=lat===null||lat===''?null:Number(lat),lngText=lng===null||lng===''?null:Number(lng);if(latText===null&&lngText===null){loc.lat=null;loc.lng=null;loc.coordinateStatus='missing';}else if(latText===null||lngText===null||!Number.isFinite(latText)||!Number.isFinite(lngText)||latText<20.5||latText>26.8||lngText<88||lngText>93)return res.status(400).json({error:'বাংলাদেশের সঠিক Latitude ও Longitude জোড়া দিন, অথবা দুটোই ফাঁকা রাখুন।'});else{loc.lat=latText;loc.lng=lngText;loc.coordinateStatus='source_provided';}}
    const descendants=new Set<string>([loc.id]);let changed=true;while(changed){changed=false;for(const child of db.locations){if(child.parentId&&descendants.has(child.parentId)&&!descendants.has(child.id)){descendants.add(child.id);Object.assign(child,resolveLocationAncestors(db,db.locations.find(x=>x.id===child.parentId)||null));changed=true;}}}
    appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'LOCATION_UPDATED',entity:'location',entityId:loc.id,summary:`Updated location ${loc.nameBn}`});await persistDb();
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
    await persistDb();
    res.json({ ticket });
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ items: db.auditLogs.slice(0, 100) });
  });

  app.post('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const { aiEnabled, aiDailyBudgetTokens, contactSharingPolicy, cancellationPolicyNote, heroImageUrl, publicLandingImageUrl, appHomeImageUrl, creatorName, creatorTitle, creatorPhone, creatorPhones, creatorAddress, creatorPhotoUrl, appLogoUrl, moduleEnabled, roleModulePermissions } = req.body || {};
    if (typeof aiEnabled === 'boolean') db.systemConfig.aiEnabled = aiEnabled;
    if (aiDailyBudgetTokens !== undefined) {
      const budget = Number(aiDailyBudgetTokens);
      if (!Number.isInteger(budget) || budget < 1000 || budget > 5000000) return res.status(400).json({ error: 'AI দৈনিক বাজেট ১,০০০ থেকে ৫০,০০,০০০ টোকেনের মধ্যে হতে হবে।' });
      db.systemConfig.aiDailyBudgetTokens = budget;
    }
    if (moduleEnabled !== undefined || roleModulePermissions !== undefined) {
      if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error: 'Module access ও role permission পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।' });
      const allowedModuleIds = ['overview','analytics','bookings','inbox','branches','notices','categories','providers','reviewInbox','reviews','locations','users','complaints','audit','publish','notifications','backup','ai'];
      if (moduleEnabled && typeof moduleEnabled === 'object' && !Array.isArray(moduleEnabled)) {
        const clean: Record<string, boolean> = {};
        for (const id of allowedModuleIds) if (typeof moduleEnabled[id] === 'boolean') clean[id] = moduleEnabled[id];
        db.systemConfig.moduleEnabled = { ...(db.systemConfig.moduleEnabled || {}), ...clean };
      }
      if (roleModulePermissions && typeof roleModulePermissions === 'object' && !Array.isArray(roleModulePermissions)) {
        const clean: Record<string, string[]> = {};
        for (const role of ['admin','super_admin'] as const) {
          const list = roleModulePermissions[role];
          if (Array.isArray(list)) clean[role] = [...new Set(list.filter((id: unknown) => typeof id === 'string' && allowedModuleIds.includes(id)))];
        }
        db.systemConfig.roleModulePermissions = { ...(db.systemConfig.roleModulePermissions || {}), ...clean };
      }
    }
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
    // Keep the legacy shared field readable for older clients, while new clients
    // save the public landing and authenticated app home images independently.
    if (typeof heroImageUrl === 'string' && heroImageUrl.length <= 1900000) {
      db.systemConfig.heroImageUrl = heroImageUrl;
    }
    if (typeof publicLandingImageUrl === 'string' && publicLandingImageUrl.length <= 1900000) {
      db.systemConfig.publicLandingImageUrl = publicLandingImageUrl;
    }
    if (typeof appHomeImageUrl === 'string' && appHomeImageUrl.length <= 1900000) {
      db.systemConfig.appHomeImageUrl = appHomeImageUrl;
    }
    // Persist Creator identity and photo settings; these were previously accepted by
    // the UI but silently discarded by this endpoint.
    if (typeof creatorName === 'string') db.systemConfig.creatorName = creatorName.trim().slice(0, 120);
    if (typeof creatorTitle === 'string') db.systemConfig.creatorTitle = creatorTitle.trim().slice(0, 180);
    if (typeof creatorPhone === 'string') db.systemConfig.creatorPhone = creatorPhone.trim().slice(0, 40);
    if (Array.isArray(creatorPhones)) {
      db.systemConfig.creatorPhones = creatorPhones
        .filter((phone: unknown): phone is string => typeof phone === 'string')
        .map((phone: string) => phone.trim().slice(0, 40))
        .filter(Boolean)
        .slice(0, 5);
      if (db.systemConfig.creatorPhones.length) db.systemConfig.creatorPhone = db.systemConfig.creatorPhones[0];
    }
    if (typeof creatorAddress === 'string') db.systemConfig.creatorAddress = creatorAddress.trim().slice(0, 240);
    if (typeof creatorPhotoUrl === 'string' && creatorPhotoUrl.length <= 1900000) {
      db.systemConfig.creatorPhotoUrl = creatorPhotoUrl;
    }
    if (typeof appLogoUrl === 'string' && appLogoUrl.length <= 1900000) {
      db.systemConfig.appLogoUrl = appLogoUrl;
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
    await persistDb();
    res.json({ systemConfig: db.systemConfig });
  });

  app.get('/api/public/site-config', (_req, res) => {
    const db = getDb();
    const legacyImage = db.systemConfig.heroImageUrl || '';
    res.json({
      // Existing installations inherit the previous shared image until each
      // new independent setting is changed for the first time.
      heroImageUrl: legacyImage,
      publicLandingImageUrl: db.systemConfig.publicLandingImageUrl ?? legacyImage,
      appHomeImageUrl: db.systemConfig.appHomeImageUrl ?? legacyImage,
      creatorName: db.systemConfig.creatorName || 'এস এম মফিজুর রহমান',
      creatorTitle: db.systemConfig.creatorTitle || 'সফটওয়্যার স্থপতি ও ক্রিয়েটর',
      creatorPhone: db.systemConfig.creatorPhone || '০১৮১৬৮৮৩৩৮৫',
      creatorPhones: db.systemConfig.creatorPhones || (db.systemConfig.creatorPhone ? [db.systemConfig.creatorPhone] : ['০১৮১৬৮৮৩৩৮৫']),
      creatorAddress: db.systemConfig.creatorAddress || 'নয়াহাট, পটিয়া, চট্টগ্রাম',
      creatorPhotoUrl: db.systemConfig.creatorPhotoUrl || db.users.find((user) => user.role === 'super_admin' && user.profileImageUrl)?.profileImageUrl || '',
      appLogoUrl: db.systemConfig.appLogoUrl || '/assets/aistudio/Charu_Logo_bb9943f1.jpeg',
    });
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
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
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
    await persistDb();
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
    await persistDb();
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
    await persistDb();
    res.json({ ok: true, deletedId: removed.id });
  });

  // Creator-only Private Notes. Content is authenticated-encrypted before persistence.
  function privateNotesKey(): Buffer {
    const secret = process.env.PRIVATE_NOTES_ENCRYPTION_KEY || process.env.SESSION_SECRET;
    if (!secret || secret.trim().length < 32) throw new Error('A stable 32+ character server-side notes encryption secret is required.');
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
    return JSON.parse(Buffer.concat([decipher.update(Buffer.from(note.ciphertext, 'base64')), decipher.final()]).toString('utf8')) as { title: string; content: string };
  }
  function requirePrivateNoteOwner(req: AuthedRequest, res: Response): boolean {
    const ctx = getAuthContext(req);
    if (!ctx) { res.status(401).json({ error: 'Authentication required.' }); return false; }
    if (ctx.role !== 'super_admin') { res.status(403).json({ error: 'Creator account access required.' }); return false; }
    req.authUser = ctx;
    return true;
  }

  app.get('/api/private-notes', async (req: AuthedRequest, res) => {
    if (!requirePrivateNoteOwner(req, res)) return;
    try {
      const db = getDb();
      if (!Array.isArray(db.privateNotes)) db.privateNotes = [];
      const seedTitle = 'প্রস্তাবিত Registration & Profile Linking Workflow ও বিশেষ নিয়ম';
      const alreadySeeded = db.privateNotes.some((note) => note.ownerUserId === req.authUser!.userId && note.seedKey === 'registration-profile-linking-v1');
      if (!alreadySeeded) {
        const now = new Date().toISOString();
        const encrypted = encryptPrivateNote({ title: seedTitle, content: "প্রস্তাবিত Registration & Profile Linking Workflow ও বিশেষ নিয়ম\n\n১. নিবন্ধন (Registration)\n• ব্যবহারকারী মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট খুলবেন।\n• OTP ব্যবহার করা হবে না।\n• মোবাইল নম্বর স্বাভাবিকীকরণ (যেমন +880/880/01 ফরম্যাট) করে ইউনিক রাখতে হবে; একই নম্বর দিয়ে একাধিক লগইন অ্যাকাউন্ট তৈরি করা যাবে না।\n• প্রোফাইলে নম্বরটি “যাচাই হয়নি” হিসেবে দেখাতে হবে, যতক্ষণ না Admin/Creator যাচাই করেন।\n\n২. পুরোনো Provider Profile খুঁজে পাওয়া ও Claim\n• নিবন্ধনের পর নতুন অ্যাকাউন্টের মোবাইল নম্বরের সঙ্গে আগে থেকে থাকা unclaimed Provider Profile-এর নম্বর মিলিয়ে সম্ভাব্য প্রোফাইল দেখাতে হবে।\n• শুধু ফোন নম্বর মিলে গেলেই স্বয়ংক্রিয়ভাবে প্রোফাইল যুক্ত করা যাবে না; নম্বর যাচাই না থাকায় এটি নিরাপদ নয়।\n• ব্যবহারকারী Claim Request পাঠাবেন; Admin/Creator যাচাই করে অনুমোদন বা বাতিল করবেন।\n• অনুমোদিত হলে পুরোনো Provider Profile-টি নতুন User ID-এর সঙ্গে লিংক হবে। পুরোনো Provider ID অপরিবর্তিত থাকবে এবং প্রোফাইলের নাম, ছবি, ঠিকানা, ক্যাটাগরি, রেটিং, বুকিং, কোটেশন ও অন্যান্য সম্পর্কিত তথ্য অক্ষত থাকবে।\n\n৩. যাচাই ও অনুমোদন\n• Claim Request Admin/Creator-এর Review Queue-তে দেখাতে হবে।\n• যাচাইয়ের সময় প্রোফাইলের মালিকানা, যোগাযোগের তথ্য এবং প্রয়োজনীয় প্রমাণ পরীক্ষা করতে হবে।\n• একই নম্বরে একাধিক প্রোফাইল পাওয়া গেলে বা নম্বর একাধিক ব্যক্তি ব্যবহার করলে স্বয়ংক্রিয় লিংক নয়—ম্যানুয়াল যাচাই বাধ্যতামূলক।\n• অনুমোদন/বাতিলের সিদ্ধান্ত, দায়িত্বপ্রাপ্ত Admin/Creator, সময় ও কারণ Audit Log-এ রাখতে হবে।\n• প্রত্যাখ্যাত Claim-এ কোনো Provider ID, User ID বা পুরোনো ডেটা মুছে ফেলা যাবে না।\n\n৪. বিশেষ নিয়ম\n• Provider ID হলো ব্যক্তি/দোকান/সেবা-প্রোফাইলের স্থায়ী পরিচয়; User ID হলো লগইন অ্যাকাউন্টের পরিচয়। দুটি আলাদা রাখতে হবে।\n• একজন User একাধিক পৃথক Provider Profile পরিচালনা করতে পারবেন; প্রতিটি প্রোফাইলের নিজস্ব স্থায়ী Provider ID থাকবে।\n• একই Provider Profile একাধিক User-এর সঙ্গে অনুমতি ছাড়া যুক্ত করা যাবে না। প্রয়োজনে Creator-এর নিয়ন্ত্রিত প্রতিনিধি/ম্যানেজার অনুমতি ব্যবস্থা ব্যবহার করতে হবে।\n• একই ফোন নম্বর একাধিক প্রোফাইলে থাকলে সেগুলো একত্র বা merge করা যাবে না; মালিকানা যাচাই করে আলাদা সিদ্ধান্ত নিতে হবে।\n• Profile Claim-এর সময় নতুন Provider Profile তৈরি করে পুরোনোটি বাদ দেওয়া যাবে না; বিদ্যমান রেকর্ডেই User ID সংযুক্ত করতে হবে।\n• নম্বর পরিবর্তন, মালিকানা পরিবর্তন, অ্যাকাউন্ট পুনরুদ্ধার ও unlink করার কাজ Audit Log-সহ Admin/Creator নিয়ন্ত্রিত হতে হবে।\n• কোনো অবস্থায় Provider ID পুনর্ব্যবহার বা পরিবর্তন করা যাবে না।\n• এই workflow Preview-তে পরীক্ষা করে অনুমোদনের পরই Production-এ নেওয়ার প্রস্তাব; Production বা PRINT CHARU-তে এই পরিবর্তন স্বয়ংক্রিয়ভাবে প্রয়োগ করা যাবে না।\n\n৫. বাস্তবায়ন যাচাই তালিকা\n• Duplicate mobile registration প্রতিরোধ।\n• OTP ছাড়া mobile + password registration।\n• Unclaimed profile matching এবং নিরাপদ Claim Request।\n• Admin/Creator review, approve/reject এবং audit trail।\n• পুরোনো Provider ID ও সংশ্লিষ্ট সব ডেটা অক্ষত রাখা।\n• এক User-এর একাধিক Provider Profile পরিচালনা।\n• Shared phone / multiple matches-এর manual review।\n• Unauthorized account/profile linking প্রতিরোধ।" });
        db.privateNotes.push({
          id: `pnote-${crypto.randomUUID()}`,
          ownerUserId: req.authUser!.userId,
          ...encrypted,
          seedKey: 'registration-profile-linking-v1',
          createdAt: now,
          updatedAt: now,
        });
        appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PRIVATE_NOTE_CREATED', entity: 'private_note', entityId: db.privateNotes[db.privateNotes.length - 1].id, summary: 'Added the registration and profile-linking workflow to the Creator private notes.' });
        await persistDb();
      }
      const items = db.privateNotes.filter((note) => note.ownerUserId === req.authUser!.userId)
        .map((note) => ({ id: note.id, ...decryptPrivateNote(note), createdAt: note.createdAt, updatedAt: note.updatedAt }))
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
      res.json({ items });
    } catch (error) {
      console.error('Private notes read failed:', error instanceof Error ? error.message : 'unknown');
      res.status(503).json({ error: 'ব্যক্তিগত নোট নিরাপদভাবে খোলা যাচ্ছে না। Server Secret যাচাই করুন।' });
    }
  });

  app.post('/api/private-notes', async (req: AuthedRequest, res) => {
    if (!requirePrivateNoteOwner(req, res)) return;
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
      appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PRIVATE_NOTE_CREATED', entity: 'private_note', entityId: note.id, summary: 'Created an owner-private note.' });
      await persistDb();
      res.status(201).json({ item: { id: note.id, title, content, createdAt: now, updatedAt: now } });
    } catch (error) {
      console.error('Private note save failed:', error instanceof Error ? error.message : 'unknown');
      res.status(503).json({ error: 'ব্যক্তিগত নোট নিরাপদভাবে সংরক্ষণ করা যায়নি। Server Secret যাচাই করুন।' });
    }
  });

  app.put('/api/private-notes/:id', async (req: AuthedRequest, res) => {
    if (!requirePrivateNoteOwner(req, res)) return;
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
      appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PRIVATE_NOTE_UPDATED', entity: 'private_note', entityId: note.id, summary: 'Updated an owner-private note.' });
      await persistDb();
      res.json({ item: { id: note.id, title, content, createdAt: note.createdAt, updatedAt: note.updatedAt } });
    } catch (error) {
      console.error('Private note update failed:', error instanceof Error ? error.message : 'unknown');
      res.status(503).json({ error: 'ব্যক্তিগত নোট নিরাপদভাবে আপডেট করা যায়নি।' });
    }
  });

  app.delete('/api/private-notes/:id', async (req: AuthedRequest, res) => {
    if (!requirePrivateNoteOwner(req, res)) return;
    const db = getDb();
    if (!Array.isArray(db.privateNotes)) db.privateNotes = [];
    const index = db.privateNotes.findIndex((item) => item.id === req.params.id && item.ownerUserId === req.authUser!.userId);
    if (index < 0) return res.status(404).json({ error: 'নোট পাওয়া যায়নি।' });
    const [removed] = db.privateNotes.splice(index, 1);
    appendAuditLog({ actorId: req.authUser!.userId, actorName: req.authUser!.fullName, actorRole: req.authUser!.role, action: 'PRIVATE_NOTE_DELETED', entity: 'private_note', entityId: removed.id, summary: 'Deleted an owner-private note.' });
    await persistDb();
    res.json({ ok: true });
  });

  return app;
}

async function repairVerifiedLocationEntityMismatches() {
  const db = getDb();
  const verifiedUnionIds = ['bd-area-1322', 'bd-area-3592', 'bd-area-4229', 'bd-area-4296'];
  let changed = false;
  for (const id of verifiedUnionIds) {
    const location = db.locations.find((item) => item.id === id);
    if (location && location.type === 'ward' && location.parentId) {
      location.type = 'union';
      changed = true;
      console.log(`[location-migration] Corrected ${id} from ward to union; preserved its ID and parent.`);
    }
  }
  // Habilas Dwip Ward 1 is confirmed by the Union Parishad's own project register.
  const habilasUnion = db.locations.find((item) => item.id === 'uni-habilasdwip');
  const preferredHabilasWard1 = db.locations.find((item) => item.id === 'ward-habilasdwip-01');
  const provisionalHabilasWard1 = db.locations.find((item) => item.id === 'ward-habilas-01');
  let habilasWard1 = preferredHabilasWard1 || provisionalHabilasWard1;
  if (habilasUnion && !habilasWard1) {
    habilasWard1 = {
      id: 'ward-habilasdwip-01', type: 'ward', nameBn: '১ নং ওয়ার্ড', nameEn: 'Ward 1',
      parentId: habilasUnion.id, divisionId: habilasUnion.divisionId, districtId: habilasUnion.districtId,
      upazilaId: habilasUnion.upazilaId, aliases: ['ওয়ার্ড ১','১ নং ওয়ার্ড','Ward No. 1'],
      code: 'WARD-HAB-01', lat: habilasUnion.lat, lng: habilasUnion.lng, status: 'active',
    };
    db.locations.push(habilasWard1);
    changed = true;
    console.log('[location-migration] Added Habilas Dwip Ward 1 using the Union Parishad ward reference.');
  }
  if (habilasUnion && habilasWard1 && habilasWard1.parentId !== habilasUnion.id) {
    habilasWard1.parentId = habilasUnion.id;
    changed = true;
  }
  if (preferredHabilasWard1 && provisionalHabilasWard1 && preferredHabilasWard1.id !== provisionalHabilasWard1.id) {
    for (const child of db.locations) if (child.parentId === provisionalHabilasWard1.id) child.parentId = preferredHabilasWard1.id;
    for (const user of db.users) {
      if (user.locationId === provisionalHabilasWard1.id) user.locationId = preferredHabilasWard1.id;
      if (user.wardId === provisionalHabilasWard1.id) user.wardId = preferredHabilasWard1.id;
    }
    for (const provider of db.providers) {
      if (provider.wardId === provisionalHabilasWard1.id) provider.wardId = preferredHabilasWard1.id;
      if (Array.isArray(provider.serviceAreaIds)) provider.serviceAreaIds = provider.serviceAreaIds.map((id) => id === provisionalHabilasWard1.id ? preferredHabilasWard1.id : id);
    }
    for (const booking of db.bookings) if (booking.requestedLocationId === provisionalHabilasWard1.id) booking.requestedLocationId = preferredHabilasWard1.id;
    const duplicateIndex = db.locations.findIndex((item) => item.id === provisionalHabilasWard1.id);
    if (duplicateIndex >= 0) db.locations.splice(duplicateIndex, 1);
    habilasWard1 = preferredHabilasWard1;
    changed = true;
    console.log('[location-migration] Consolidated duplicate Ward 1 into the original permanent location ID.');
  }
  const southHulaine = db.locations.find((item) => item.id === 'village-south-hulaine');
  if (habilasWard1 && southHulaine && (southHulaine.parentId === 'uni-habilasdwip' || southHulaine.parentId === 'ward-habilas-01')) {
    southHulaine.parentId = habilasWard1.id;
    changed = true;
    console.log('[location-migration] Linked South Hulaine village to Habilas Dwip Ward 1; preserved its ID.');
  }
  const jamalKhanWard = db.locations.find((item) => item.id === 'ward-jamalkhan');
  const chattogramCityCorporation = db.locations.find((item) => item.id === 'cc-ctg');
  if (jamalKhanWard && chattogramCityCorporation && jamalKhanWard.type === 'ward' && jamalKhanWard.parentId === 'thn-kotwali-ctg') {
    jamalKhanWard.parentId = chattogramCityCorporation.id;
    jamalKhanWard.divisionId = chattogramCityCorporation.divisionId;
    jamalKhanWard.districtId = chattogramCityCorporation.districtId;
    jamalKhanWard.upazilaId = null;
    changed = true;
    console.log('[location-migration] Re-parented Jamal Khan Ward 21 under Chattogram City Corporation; preserved its ID.');
  }
  if (changed) {
    // Recalculate cached ancestors for descendants while preserving every location ID and reference.
    const byId = new Map(db.locations.map((item) => [item.id, item]));
    const affected = new Set<string>(['bd-area-1322','bd-area-3592','bd-area-4229','bd-area-4296','ward-jamalkhan','ward-habilasdwip-01','ward-habilas-01','village-south-hulaine']);
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (const child of db.locations) {
        if (child.parentId && affected.has(child.parentId) && !affected.has(child.id)) {
          affected.add(child.id);
          expanded = true;
        }
      }
    }
    for (const id of affected) {
      const item = byId.get(id);
      if (!item || !item.parentId) continue;
      let parent = byId.get(item.parentId);
      let divisionId: string | null = null, districtId: string | null = null, upazilaId: string | null = null;
      const seen = new Set<string>();
      while (parent && !seen.has(parent.id)) {
        seen.add(parent.id);
        if (parent.type === 'division') divisionId = parent.id;
        if (parent.type === 'district') districtId = parent.id;
        if (parent.type === 'upazila') upazilaId = parent.id;
        parent = parent.parentId ? byId.get(parent.parentId) : undefined;
      }
      item.divisionId = divisionId;
      item.districtId = districtId;
      item.upazilaId = upazilaId;
    }
    await persistDb();
  }
}

async function startServer() {
  await initializePersistentStore();
  await repairVerifiedLocationEntityMismatches();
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
