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
  isProviderInLocationScope,
  matchesServiceLocationFilter,
  normalizeBdPhone,
  normalizeSearchText,
  searchLocations,
  resolveProviderMapCoordinates,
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
  backupCurrentDatabaseState,
  replaceDatabaseState,
} from './src/server/store';
import { validateDatabaseBackupEnvelope } from './src/server/backupValidation';

dotenv.config();

interface AuthedRequest extends Request {
  authUser?: {
    userId: string;
    role: UserRole;
    sessionId: string;
    fullName: string;
  };
}

function normalizeContactPhones(primary: string, raw: unknown, legacyAlt?: unknown): string[] | null {
  const extras = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[,;\n]+/) : [];
  const candidates = [primary, ...extras, ...(typeof legacyAlt === 'string' && legacyAlt.trim() ? [legacyAlt] : [])];
  const normalized: string[] = [];
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || !candidate.trim()) continue;
    const result = normalizeBdPhone(candidate);
    if (!result.valid || !result.normalized) return null;
    if (!normalized.includes(result.normalized)) normalized.push(result.normalized);
  }
  return normalized.length <= 5 ? normalized : null;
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
  const isReviewWorkflowPath =
    pathName === '/api/admin/providers/pending-review' ||
    (pathName.startsWith('/api/admin/workers/') &&
      (pathName.endsWith('/reviewer') || pathName.endsWith('/verify')));
  const moduleForPath = isReviewWorkflowPath ? 'reviewInbox'
    : pathName.startsWith('/api/admin/analytics') ? 'analytics'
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
  if (db.systemConfig.moduleEnabled?.[moduleForPath] === false && ctx.role !== 'super_admin') return res.status(403).json({ error: 'এই মডিউলটি বর্তমানে Super Admin দ্বারা বন্ধ রাখা হয়েছে।' });
  const allowedModules = db.systemConfig.roleModulePermissions?.[ctx.role];
  if (Array.isArray(allowedModules) && !allowedModules.includes(moduleForPath) && ctx.role !== 'super_admin') {
    return res.status(403).json({ error: 'এই মডিউল ব্যবহারের অনুমতি আপনার নেই।' });
  }
  req.authUser = ctx;
  next();
}

function createSessionForUser(userId: string, role: UserRole) {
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
  app.use(express.json({ limit: '25mb' }));
  app.use((_req, res, next) => {
    const sendJson = res.json.bind(res);
    res.json = ((body: unknown) => {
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
    const { fullName, shopName, profileImageUrl, phone, phoneNumbers, password, confirmPassword, role, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, postOfficeName, postOfficeCode, detailedAddress, startingWage, acceptedTerms } = req.body || {};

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
    const normalizedContactPhones = normalizeContactPhones(phoneRes.normalized, phoneNumbers);
    if (!normalizedContactPhones) return res.status(400).json({ error: 'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।' });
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

    const now = new Date().toISOString();
    const newUserId = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const userRecord = {
      id: newUserId,
      fullName: fullName.trim(),
      profileImageUrl: typeof profileImageUrl === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl) && profileImageUrl.length <= 950_000 ? profileImageUrl : undefined,
      phoneNormalized: phoneRes.normalized,
      phoneNumbers: normalizedContactPhones,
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
      startingWage: startingWage === null || startingWage === undefined || startingWage === '' ? null : Math.max(0, Number(startingWage) || 0),
      createdAt: now,
      updatedAt: now,
    };

    db.users.push(userRecord);

    // If registering as provider/shop_owner, first claim a previously community-added profile by normalized phone.
    if (requestedRole === 'provider' || requestedRole === 'shop_owner') {
      const expectedEntityKind = requestedRole === 'shop_owner' ? 'shop' : 'worker';
      const unclaimedMatch = db.providers.find((p) => p.phoneNormalized === userRecord.phoneNormalized && p.entityKind === expectedEntityKind && (!p.userId || p.userId === 'community-unclaimed') && p.verificationStatus !== 'suspended');
      if (unclaimedMatch) {
        // Preserve the original Provider ID and all contributed history; attach the new account.
        unclaimedMatch.userId = newUserId;
        unclaimedMatch.phoneNumbers = userRecord.phoneNumbers;
        unclaimedMatch.displayName = requestedRole === 'shop_owner' ? String(shopName).trim().slice(0, 120) : userRecord.fullName;
        if (userRecord.profileImageUrl) unclaimedMatch.profileImageUrl = userRecord.profileImageUrl;
        if (requestedRole === 'shop_owner') {
          unclaimedMatch.entityKind = 'shop';
          unclaimedMatch.shopName = String(shopName).trim().slice(0, 120);
          unclaimedMatch.ownerName = userRecord.fullName;
        }
        unclaimedMatch.verificationStatus = 'pending_review';
        if (userRecord.divisionId) unclaimedMatch.divisionId = userRecord.divisionId;
        if (userRecord.districtId) unclaimedMatch.districtId = userRecord.districtId;
        if (userRecord.upazilaId) unclaimedMatch.upazilaId = userRecord.upazilaId;
        if (userRecord.policeStationId) unclaimedMatch.policeStationId = userRecord.policeStationId;
        if (userRecord.policeStationName) unclaimedMatch.policeStationName = userRecord.policeStationName;
        if (userRecord.municipalityId) unclaimedMatch.municipalityId = userRecord.municipalityId;
        if (userRecord.cityCorporationId) unclaimedMatch.cityCorporationId = userRecord.cityCorporationId;
        if (userRecord.unionOrAreaId) unclaimedMatch.unionOrAreaId = userRecord.unionOrAreaId;
        if (userRecord.wardId) unclaimedMatch.wardId = userRecord.wardId;
        if (userRecord.wardName) unclaimedMatch.wardName = userRecord.wardName;
        if (userRecord.localAreaName) unclaimedMatch.localAreaName = userRecord.localAreaName;
        if (userRecord.villageName) unclaimedMatch.villageName = userRecord.villageName;
        if (userRecord.stationName) unclaimedMatch.stationName = userRecord.stationName;
        if (userRecord.locationId) {
          const selectedLocation = db.locations.find((location) => location.id === userRecord.locationId);
          unclaimedMatch.serviceAreaIds = [userRecord.locationId];
          if (selectedLocation && Number.isFinite(selectedLocation.lat) && Number.isFinite(selectedLocation.lng) && selectedLocation.lat !== 0 && selectedLocation.lng !== 0) {
            unclaimedMatch.lat = selectedLocation.lat;
            unclaimedMatch.lng = selectedLocation.lng;
            unclaimedMatch.mapLocationPrecision = 'area';
          }
        }
        unclaimedMatch.updatedAt = now;
        unclaimedMatch.source = 'self_registered';
        appendAuditLog({actorId:newUserId,actorName:userRecord.fullName,actorRole:requestedRole,action:'PROVIDER_PROFILE_CLAIMED',entity:'provider',entityId:unclaimedMatch.id,summary:`Claimed existing community provider profile by matching phone ${userRecord.phoneNormalized}`});
      } else {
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
        lat: loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lat : null,
        lng: loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lng : null,
        mapLocationPrecision: loc ? 'area' : undefined,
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

    persistDb();
    const tokens = createSessionForUser(userRecord.id, userRecord.role);
    await persistDb();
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

    if (user.archivedAt) return res.status(403).json({ error: 'এই অ্যাকাউন্টটি আর্কাইভ করা হয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।' });
    if (user.accountStatus === 'suspended') {
      return res.status(403).json({ error: 'এই অ্যাকাউন্টটি সাময়িকভাবে স্থগিত রয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।' });
    }

    clearLoginFailures(phoneRes.normalized);
    const tokens = createSessionForUser(user.id, user.role);
    await persistDb();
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
    const nextTokens = createSessionForUser(user.id, user.role);
    await persistDb();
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
    const canClaimInitialCreator = !hasConfiguredSetupCode && !db.creatorSetupClaimed;
    res.json({
      canClaimInitialCreator,
      requiresSetupCode: hasConfiguredSetupCode,
      creatorSetupClaimed: Boolean(db.creatorSetupClaimed),
      demoMode: !isProductionCleanMode(),
    });
  });

  app.post('/api/auth/setup-creator', async (req, res) => {
    const { fullName, phone, phoneNumbers, email, password, confirmPassword, setupCode } = req.body || {};

    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'পূর্ণ নাম লিখুন (কমপক্ষে ২ অক্ষর)।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const normalizedContactPhones = normalizeContactPhones(phoneRes.normalized, phoneNumbers);
    if (!normalizedContactPhones) return res.status(400).json({ error: 'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।' });
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।' });
    }

    const db = getDb();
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
      phoneNormalized: phoneRes.normalized,
      phoneNumbers: normalizedContactPhones,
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

    const tokens = createSessionForUser(creatorRecord.id, creatorRecord.role);
    await persistDb();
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

    const { fullName, email, phoneNumbers, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, detailedAddress, profileImageUrl } = req.body || {};
    if (phoneNumbers !== undefined) {
      const normalized = normalizeContactPhones(user.phoneNormalized, phoneNumbers);
      if (!normalized) return res.status(400).json({ error: 'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।' });
      user.phoneNumbers = normalized;
      // A provider editing their account profile must keep the linked public worker/shop profile in sync.
      const linkedProvider = db.providers.find((provider) => provider.userId === user.id);
      if (linkedProvider) {
        linkedProvider.phoneNumbers = normalized;
        linkedProvider.altPhone = normalized[1];
        linkedProvider.updatedAt = new Date().toISOString();
      }
    }
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      user.fullName = fullName.trim().slice(0, 100);
    }
    if (typeof email === 'string') {
      user.email = email.trim() ? email.trim().slice(0, 120) : undefined;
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
    if (typeof profileImageUrl === 'string' && profileImageUrl.length <= 950_000 && (profileImageUrl === '' || /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl))) {
      user.profileImageUrl = profileImageUrl || undefined;
    }
    user.updatedAt = new Date().toISOString();
    await persistDb();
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

  // Admin-assisted password reset (NO OTP)
  app.post('/api/auth/password-reset/request', (req, res) => {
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
    persistDb();
    res.json({
      ok: true,
      requestId: resetReq.id,
      message: 'অ্যাডমিন-সহায়তা পাসওয়ার্ড রিকভারি অনুরোধ জমা হয়েছে (OTP ছাড়া)।',
    });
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

  // Public geocoding: use only broad locality names, never personal/unit/phone details.
  const geocodeCache = new Map<string, { items: Array<{ lat: number; lng: number; displayName: string; importance: number }> ; cachedAt: number }>();
  let lastNominatimRequestAt = 0;
  app.get('/api/locations/geocode', async (req, res) => {
    const rawQuery = String(req.query.q || '').trim();
    if (rawQuery.length < 3 || rawQuery.length > 180) {
      return res.status(400).json({ error: 'কমপক্ষে ৩ অক্ষরের সাধারণ এলাকার নাম লিখুন।' });
    }
    // Remove phone numbers, house/holding numbers and detailed personal address fragments.
    const broadQuery = rawQuery
      .replace(/(?:\\+?\\d[\\d\\s().-]{7,}\\d)/g, ' ')
      .replace(/\\b(?:house|holding|flat|floor|road|বাসা|বাড়ি|বাড়ি|হোল্ডিং|ফ্ল্যাট|রোড|ফোন|মোবাইল)\\b[^,;]*/gi, ' ')
      .replace(/\\d+/g, ' ')
      .replace(/[;,]+/g, ' ')
      .replace(/\\s+/g, ' ')
      .trim();
    if (broadQuery.length < 3) {
      return res.status(400).json({ error: 'শুধু গ্রাম, ইউনিয়ন, উপজেলা বা জেলার নাম দিয়ে খুঁজুন।' });
    }
    const cacheKey = normalizeSearchText(broadQuery);
    const cached = geocodeCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < 30 * 24 * 60 * 60 * 1000) {
      return res.json({ items: cached.items, source: 'cache', attribution: '© OpenStreetMap contributors' });
    }
    try {
      const waitMs = Math.max(0, 1100 - (Date.now() - lastNominatimRequestAt));
      if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
      lastNominatimRequestAt = Date.now();
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', `${broadQuery}, Bangladesh`);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('limit', '5');
      url.searchParams.set('countrycodes', 'bd');
      url.searchParams.set('addressdetails', '1');
      const response = await fetch(url, {
        headers: { 'User-Agent': 'SebaBondhuCharu/1.0 (location lookup; contact: support@seba-bondhu-charu.com)', 'Accept-Language': 'bn,en' },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) return res.status(502).json({ error: 'লোকেশন সার্চ সার্ভিস সাময়িকভাবে পাওয়া যাচ্ছে না।' });
      const data = await response.json() as Array<{ lat?: string; lon?: string; display_name?: string; importance?: number; address?: { country_code?: string } }>;
      const items = data
        .filter((item) => item.address?.country_code === 'bd')
        .map((item) => ({ lat: Number(item.lat), lng: Number(item.lon), displayName: String(item.display_name || ''), importance: Number(item.importance || 0) }))
        .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng) && item.lat >= 20.5 && item.lat <= 26.8 && item.lng >= 88 && item.lng <= 93);
      geocodeCache.set(cacheKey, { items, cachedAt: Date.now() });
      if (geocodeCache.size > 1000) geocodeCache.delete(geocodeCache.keys().next().value!);
      res.json({ items, source: 'openstreetmap', attribution: '© OpenStreetMap contributors', requiresConfirmation: true });
    } catch (error) {
      console.warn('Geocoding lookup failed:', error);
      res.status(503).json({ error: 'এই মুহূর্তে ঠিকানা থেকে লোকেশন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।' });
    }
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
      .sort((a, b) => a.nameBn.localeCompare(b.nameBn, 'bn'))
      .map((location) => formatLocationResult(location, map));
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
    const radiusKm = req.query.radius_km ? Number(req.query.radius_km) : null;

    const selectedLocation = locationId ? db.locations.find((l) => l.id === locationId) || null : null;
    const selectedPointIsValid = Boolean(selectedLocation &&
      typeof selectedLocation.lat === 'number' && typeof selectedLocation.lng === 'number' &&
      Number.isFinite(selectedLocation.lat) && Number.isFinite(selectedLocation.lng) &&
      selectedLocation.lat >= 20.5 && selectedLocation.lat <= 26.8 &&
      selectedLocation.lng >= 88 && selectedLocation.lng <= 93);
    const selectedPoint = selectedPointIsValid ? selectedLocation : null;
    const refLat = lat ?? selectedPoint?.lat ?? null;
    const refLng = lng ?? selectedPoint?.lng ?? null;
    // A selected address should return its nearby providers by default, not only
    // providers whose hierarchy ID is an exact match.
    const effectiveRadiusKm = radiusKm ?? (selectedLocation ? 25 : null);

    const matchingLocIds = q
      ? new Set(searchLocations(db.locations, q).map((r) => r.location.id))
      : new Set<string>();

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
        if (selectedLocation) {
          // A selected upazila (or any child location carrying its upazilaId)
          // is a hard administrative boundary. Nearby radius must never leak
          // providers from another upazila into this result set.
          const selectedUpazilaId = selectedLocation.type === 'upazila'
            ? selectedLocation.id
            : selectedLocation.upazilaId;
          if (selectedUpazilaId && p.upazilaId !== selectedUpazilaId) return false;
          if (!isProviderInLocationScope(p, selectedLocation)) {
            if (refLat === null || refLng === null) return false;
            const resolved = resolveProviderMapCoordinates(p, db.locations);
            if (resolved.lat === null || resolved.lng === null) return false;
            const dist = calculateDistanceKm(refLat, refLng, resolved.lat, resolved.lng);
            if (effectiveRadiusKm !== null && dist > effectiveRadiusKm) return false;
          }
        }
        if (q) {
          const catNames = db.categories
            .filter((c) => p.categoryIds.includes(c.id))
            .map((c) => `${c.nameBn} ${c.nameEn}`)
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
        const mapCoordinates = resolveProviderMapCoordinates(p, db.locations);
        const hasResolvedCoordinates = mapCoordinates.lat !== null && mapCoordinates.lng !== null;
        const distanceKm =
          refLat !== null && refLng !== null && hasResolvedCoordinates
            ? calculateDistanceKm(refLat, refLng, mapCoordinates.lat as number, mapCoordinates.lng as number)
            : null;
        return {
          ...p,
          lat: mapCoordinates.lat,
          lng: mapCoordinates.lng,
          mapLocationPrecision: mapCoordinates.precision,
          distanceKm,
        };
      })
      .filter((p) => {
        // When a usable reference point and radius exist, records without a
        // resolvable provider coordinate cannot be described as nearby.
        if (effectiveRadiusKm !== null && refLat !== null && refLng !== null) {
          return p.distanceKm !== null && p.distanceKm <= effectiveRadiusKm;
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
    const lat = req.query.lat !== undefined ? Number(req.query.lat) : null;
    const lng = req.query.lng !== undefined ? Number(req.query.lng) : null;
    const hasReference = lat !== null && lng !== null &&
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= 20.5 && lat <= 26.8 && lng >= 88 && lng <= 93;
    const shops = db.providers
      .filter((p) => p.entityKind === 'shop' && p.verificationStatus !== 'suspended' && p.verificationStatus !== 'rejected')
      .map((p) => {
        const point = resolveProviderMapCoordinates(p, db.locations);
        const distanceKm = hasReference && point.lat !== null && point.lng !== null
          ? calculateDistanceKm(lat as number, lng as number, point.lat, point.lng)
          : null;
        return { ...p, lat: point.lat, lng: point.lng, mapLocationPrecision: point.precision, distanceKm };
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
    const items = db.providers.filter((p) => p.userId === uid || p.submittedByUserId === uid);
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
      baseRate,
      skills,
      travelFeeBase,
      openingHours,
      bioBn,
      profileImageUrl,
    } = req.body || {};

    if (!displayName || typeof displayName !== 'string' || displayName.trim().length < 2) {
      return res.status(400).json({ error: 'কর্মী বা প্রতিষ্ঠানের নাম লিখুন (কমপক্ষে ২ অক্ষর)।' });
    }
    const kind = entityKind === 'shop' ? 'shop' : 'worker';
    if (kind === 'shop' && (typeof ownerName !== 'string' || ownerName.trim().length < 2)) {
      return res.status(400).json({ error: 'প্রতিষ্ঠান / দোকানের মালিক বা দায়িত্বপ্রাপ্ত ব্যক্তির নাম কমপক্ষে ২ অক্ষরে লিখুন।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    let normalizedAltPhone: string | undefined;
    if (typeof altPhone === 'string' && altPhone.trim()) {
      const altPhoneRes = normalizeBdPhone(altPhone);
      if (!altPhoneRes.valid || !altPhoneRes.normalized) return res.status(400).json({ error: altPhoneRes.error || 'বিকল্প মোবাইল নম্বর সঠিক নয়।' });
      if (altPhoneRes.normalized === phoneRes.normalized) return res.status(400).json({ error: 'প্রধান ও বিকল্প মোবাইল নম্বর আলাদা হতে হবে।' });
      normalizedAltPhone = altPhoneRes.normalized;
    }

    const normalizedContactPhones = normalizeContactPhones(phoneRes.normalized, phoneNumbers, altPhone);
    if (!normalizedContactPhones) return res.status(400).json({ error: 'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।' });
    const db = getDb();
    const duplicate = db.providers.find(
      (p) => p.phoneNormalized === phoneRes.normalized && p.entityKind === kind
    );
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
    const exactGps = mapLat !== undefined || mapLng !== undefined;
    const parsedLat = Number(mapLat);
    const parsedLng = Number(mapLng);
    if (exactGps && (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng) || parsedLat < 20.5 || parsedLat > 26.8 || parsedLng < 88 || parsedLng > 93 || parsedLat === 0 || parsedLng === 0)) {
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
      phoneNormalized: phoneRes.normalized,
      phoneNumbers: normalizedContactPhones,
      altPhone: normalizedContactPhones[1],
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
      lat: exactGps ? parsedLat : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lat : null,
      lng: exactGps ? parsedLng : loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) && loc.lat !== 0 && loc.lng !== 0 ? loc.lng : null,
      mapLocationPrecision: exactGps ? 'exact' : loc ? 'area' : undefined,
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
    // Persist the submission and audit trail before confirming success to the client.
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
    const publicProvider = { ...provider, lat: mapPoint.lat, lng: mapPoint.lng, mapLocationPrecision: mapPoint.precision };
    const allProviderReviews = db.reviews.filter((r) => r.providerId === provider.id);
    const stats = calculateProviderRatingStats(allProviderReviews);
    const reviews = allProviderReviews
      .filter((r) => r.moderationStatus === 'approved')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ provider: publicProvider, reviews, ratingDistribution: stats.distribution });
  });

  app.put('/api/providers/:id', requireAuth, async (req: AuthedRequest, res) => {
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
    } = req.body || {};

    // Keep a claimed provider profile and its login account on the same primary/contact numbers.
    const linkedAccount = provider.userId ? db.users.find((user) => user.id === provider.userId) : undefined;
    // Validate all contact numbers before changing any provider fields.
    let validatedContactPhones:string[]|null=null;
    let validatedPrimaryPhone:string|undefined;
    if ((typeof phone==='string'&&phone.trim()) || phoneNumbers!==undefined || altPhone!==undefined) {
      let nextPrimary=provider.phoneNormalized;
      if(typeof phone==='string'&&phone.trim()){
        const primaryResult=normalizeBdPhone(phone);
        if(!primaryResult.valid||!primaryResult.normalized)return res.status(400).json({error:primaryResult.error||'প্রধান মোবাইল নম্বর সঠিক নয়।'});
        nextPrimary=primaryResult.normalized;
        if(db.users.some((user)=>user.phoneNormalized===nextPrimary&&user.id!==provider.userId))return res.status(409).json({error:'এই মোবাইল নম্বর অন্য অ্যাকাউন্টে ব্যবহৃত।'});
      }
      let nextExtras:unknown=phoneNumbers!==undefined?phoneNumbers:(provider.phoneNumbers||[]).filter(value=>value!==provider.phoneNormalized);
      if(altPhone!==undefined){
        const extras=Array.isArray(nextExtras)?[...nextExtras]:typeof nextExtras==='string'?nextExtras.split(/[,;\n]+/):[];
        if(typeof altPhone==='string'&&altPhone.trim()){if(extras.length)extras[0]=altPhone;else extras.push(altPhone);}
        else extras.splice(0,1);
        nextExtras=extras;
      }
      validatedContactPhones=normalizeContactPhones(nextPrimary,nextExtras);
      if(!validatedContactPhones)return res.status(400).json({error:'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।'});
      validatedPrimaryPhone=nextPrimary;
    }

    if (entityKind === 'worker' || entityKind === 'shop') {
      provider.entityKind = entityKind;
      provider.shopName = entityKind === 'shop' ? (displayName || provider.displayName) : undefined;
    }
    if (typeof displayName === 'string' && displayName.trim()) {
      provider.displayName = displayName.trim().slice(0, 120);
      if (provider.entityKind === 'shop') provider.shopName = provider.displayName;
    }
    if (provider.entityKind === 'shop' && typeof ownerName === 'string') provider.ownerName = ownerName.trim().slice(0, 120) || undefined;
    if(validatedContactPhones&&validatedPrimaryPhone){
      provider.phoneNormalized=validatedPrimaryPhone;
      provider.phoneNumbers=validatedContactPhones;
      provider.altPhone=validatedContactPhones[1];
      if(linkedAccount){linkedAccount.phoneNormalized=validatedPrimaryPhone;linkedAccount.phoneNumbers=validatedContactPhones;linkedAccount.updatedAt=new Date().toISOString();}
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
    if (typeof profileImageUrl === 'string' && profileImageUrl.length <= 950_000 && (profileImageUrl === '' || /^data:image\/(jpeg|png|webp);base64,/.test(profileImageUrl))) provider.profileImageUrl = profileImageUrl || undefined;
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
        provider.mapLocationPrecision = 'exact';
      }
    }

    // Editing a rejected community submission by its owner/submitting user is a resubmission.
    // Put it back into the review queue and clear the previous decision/assignment.
    if (provider.verificationStatus === 'rejected' && !isAdminRole(auth.role)) {
      provider.verificationStatus = 'pending_review';
      delete provider.reviewAssignedToUserId;
      delete provider.reviewAssignedToName;
      delete provider.reviewAssignedAt;
      delete provider.reviewedAt;
      delete provider.reviewedByUserId;
      delete provider.reviewedByName;
      delete provider.reviewReason;
    }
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
    res.json({ items: [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) });
  });

  // Consent-based live location sharing for an active booking. Only the assigned provider can publish GPS.
  app.get('/api/bookings/:id/location-sharing', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const auth = req.authUser!;
    const booking = db.bookings.find((item) => item.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const provider = db.providers.find((item) => item.id === booking.providerId);
    if (booking.customerId !== auth.userId && provider?.userId !== auth.userId && !isAdminRole(auth.role)) return res.status(403).json({ error: 'Access denied.' });
    const share = booking.locationSharing;
    if (!share?.enabled) return res.json({ locationSharing: { enabled: false, stoppedAt: share?.stoppedAt } });
    const { enabled, consentAt, lat, lng, accuracy, updatedAt } = share;
    res.json({ locationSharing: { enabled, consentAt, lat, lng, accuracy, updatedAt, stale: !updatedAt || Date.now() - Date.parse(updatedAt) > 120000 } });
  });

  app.post('/api/bookings/:id/location-sharing/start', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const auth = req.authUser!;
    const booking = db.bookings.find((item) => item.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const provider = db.providers.find((item) => item.id === booking.providerId);
    if (provider?.userId !== auth.userId) return res.status(403).json({ error: 'শুধু বুকিংয়ের নির্ধারিত সেবাদাতা নিজের সম্মতিতে লোকেশন শেয়ার শুরু করতে পারবেন।' });
    if (!['accepted', 'confirmed', 'in_progress'].includes(booking.status)) return res.status(400).json({ error: 'কাজ গ্রহণ/নিশ্চিত হওয়ার পর লোকেশন শেয়ার শুরু করা যাবে।' });
    booking.locationSharing = { enabled: true, consentAt: new Date().toISOString() };
    booking.updatedAt = new Date().toISOString();
    persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings/:id/location-sharing/point', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const auth = req.authUser!;
    const booking = db.bookings.find((item) => item.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const provider = db.providers.find((item) => item.id === booking.providerId);
    if (provider?.userId !== auth.userId) return res.status(403).json({ error: 'শুধু নির্ধারিত সেবাদাতা GPS পাঠাতে পারবেন।' });
    if (!booking.locationSharing?.enabled || ['completed', 'cancelled', 'rejected'].includes(booking.status)) return res.status(409).json({ error: 'এই বুকিংয়ে লাইভ লোকেশন শেয়ার চালু নেই।' });
    const lat = Number(req.body?.lat); const lng = Number(req.body?.lng); const accuracy = Number(req.body?.accuracy);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 20.5 || lat > 26.8 || lng < 88 || lng > 93 || (Number.isFinite(accuracy) && accuracy > 500)) return res.status(400).json({ error: 'GPS অবস্থান বৈধ নয় বা নির্ভুলতা খুব কম।' });
    booking.locationSharing = { ...booking.locationSharing, enabled: true, lat, lng, accuracy: Number.isFinite(accuracy) ? accuracy : undefined, updatedAt: new Date().toISOString() };
    persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings/:id/location-sharing/stop', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const auth = req.authUser!;
    const booking = db.bookings.find((item) => item.id === req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    const provider = db.providers.find((item) => item.id === booking.providerId);
    if (booking.customerId !== auth.userId && provider?.userId !== auth.userId && !isAdminRole(auth.role)) return res.status(403).json({ error: 'Access denied.' });
    booking.locationSharing = { enabled: false, stoppedAt: new Date().toISOString() };
    booking.updatedAt = new Date().toISOString();
    persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const {
      providerId,
      categoryId,
      serviceMode,
      requestedLocationId,
      requestedAddress,
      requestedLat,
      requestedLng,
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
    if ((requestedLat !== undefined || requestedLng !== undefined) && (!Number.isFinite(Number(requestedLat)) || !Number.isFinite(Number(requestedLng)) || Number(requestedLat) < 20.5 || Number(requestedLat) > 26.8 || Number(requestedLng) < 88 || Number(requestedLng) > 93)) return res.status(400).json({ error: 'ম্যাপ থেকে বৈধ বাংলাদেশি GPS অবস্থান নির্বাচন করুন।' });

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
      requestedLat: serviceMode === 'home' && Number.isFinite(Number(requestedLat)) ? Number(requestedLat) : undefined,
      requestedLng: serviceMode === 'home' && Number.isFinite(Number(requestedLng)) ? Number(requestedLng) : undefined,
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
    if (!canTransitionBookingStatus(booking.status, 'quotation_sent', auth.role)) {
      return res.status(400).json({ error: 'বর্তমান অবস্থায় কোটেশন পাঠানো সম্ভব নয়।' });
    }

    const { labour, materials, travelFee, discount, validityHours, terms, items } = req.body || {};
    if (items !== undefined && (!Array.isArray(items) || items.length > 50 || items.some((item: any) => !item || typeof item.label !== 'string' || !item.label.trim() || !Number.isFinite(Number(item.amount)) || Number(item.amount) < 0 || Number(item.amount) > 10000000))) return res.status(400).json({ error:'কোটেশনের আইটেমের নাম ও মূল্য সঠিকভাবে দিন (সর্বোচ্চ ৫০টি)।' });
    const cleanItems = (Array.isArray(items) ? items : []).map((item: any, index: number) => ({ id:String(item.id || `qti-${index+1}`).slice(0,80), label:item.label.trim().slice(0,160), amount:Math.round(Number(item.amount)*100)/100 }));
    const itemTotal = cleanItems.reduce((sum: number, item: {amount:number})=>sum+item.amount,0);
    const total = calculateQuotationTotal({ labour, materials:Number(materials||0)+itemTotal, travelFee, discount });
    const now = new Date().toISOString();

    booking.quotation = {
      id: `qt-${crypto.randomUUID().slice(0, 6)}`,
      bookingId: booking.id,
      labour: Math.max(0, Number(labour) || 0),
      materials: Math.max(0, Number(materials) || 0),
      items: cleanItems,
      travelFee: booking.serviceMode === 'shop' ? 0 : Math.max(0, Number(travelFee) || 0),
      discount: Math.max(0, Number(discount) || 0),
      total,
      validityHours: Math.max(1, Number(validityHours) || 24),
      terms: String(terms || 'স্ট্যান্ডার্ড সার্ভিস শর্তাবলী প্রযোজ্য'),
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
      note: `মোট ${total} টাকা কোটেশন পাঠানো হয়েছে`,
      timestamp: now,
    });
    persistDb();
    res.json({ booking });
  });

  app.post('/api/bookings/:id/reschedule', requireAuth, (req: AuthedRequest, res) => {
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
    persistDb(); res.json({ booking });
  });

  app.post('/api/bookings/:id/status', requireAuth, (req: AuthedRequest, res) => {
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
    if (['completed', 'cancelled', 'rejected'].includes(nextStatus) && booking.locationSharing?.enabled) booking.locationSharing = { enabled: false, stoppedAt: now };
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
      const activeReviewers = db.users.filter((user) => user.accountStatus === 'active' && user.role === 'admin' && !user.archivedAt);
      const activeReviewerIds = new Set(activeReviewers.map((user) => user.id));
      const reviewerLoads = new Map<string, number>();
      for (const reviewer of activeReviewers) reviewerLoads.set(reviewer.id, 0);
      for (const ticket of db.complaints) {
        if (ticket.status !== 'resolved' && ticket.assignedTo && activeReviewerIds.has(ticket.assignedTo)) {
          reviewerLoads.set(ticket.assignedTo, (reviewerLoads.get(ticket.assignedTo) || 0) + 1);
        }
      }
      let assignmentsChanged = false;
      for (const ticket of db.complaints) {
        if (ticket.status === 'resolved') continue;
        if (ticket.assignedTo && !activeReviewerIds.has(ticket.assignedTo)) {
          delete ticket.assignedTo;
          delete ticket.assignedToName;
          assignmentsChanged = true;
        }
        if (!ticket.assignedTo) {
          const reviewer = [...activeReviewers].sort((a, b) =>
            (reviewerLoads.get(a.id) || 0) - (reviewerLoads.get(b.id) || 0) ||
            String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
          )[0];
          if (reviewer) {
            ticket.assignedTo = reviewer.id;
            ticket.assignedToName = reviewer.fullName;
            reviewerLoads.set(reviewer.id, (reviewerLoads.get(reviewer.id) || 0) + 1);
            assignmentsChanged = true;
          }
        } else {
          const reviewer = db.users.find((user) => user.id === ticket.assignedTo);
          if (reviewer && ticket.assignedToName !== reviewer.fullName) {
            ticket.assignedToName = reviewer.fullName;
            assignmentsChanged = true;
          }
        }
      }
      if (assignmentsChanged) persistDb();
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
    const ctx = getAuthContext(req);
    const linkedBooking = bookingId ? db.bookings.find((b) => b.id === String(bookingId)) : undefined;
    const linkedProvider = linkedBooking ? db.providers.find((p) => p.id === linkedBooking.providerId) : undefined;
    const activeReviewers = db.users.filter((user) => user.accountStatus === 'active' && user.role === 'admin' && !user.archivedAt);
    const reviewerLoads = new Map<string, number>();
    for (const reviewer of activeReviewers) reviewerLoads.set(reviewer.id, 0);
    for (const existing of db.complaints) {
      if (existing.status !== 'resolved' && existing.assignedTo && reviewerLoads.has(existing.assignedTo)) {
        reviewerLoads.set(existing.assignedTo, (reviewerLoads.get(existing.assignedTo) || 0) + 1);
      }
    }
    const assignedReviewer = [...activeReviewers].sort((a, b) =>
      (reviewerLoads.get(a.id) || 0) - (reviewerLoads.get(b.id) || 0) ||
      String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
    )[0];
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
      assignedTo: assignedReviewer?.id,
      assignedToName: assignedReviewer?.fullName,
      replies: [],
      createdAt: now,
      updatedAt: now,
    };
    db.complaints.unshift(ticket);
    persistDb();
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
  app.post('/api/admin/complaints/:id/assign', requireAdmin, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    if (auth.role !== 'super_admin') return res.status(403).json({ error: 'শুধু Super Admin অভিযোগের রিভিউয়ার পুনর্বণ্টন করতে পারবেন।' });
    const db = getDb();
    const ticket = db.complaints.find((item) => item.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'অভিযোগ / বিরোধের টিকেট পাওয়া যায়নি।' });
    const reviewerId = typeof req.body?.assignedTo === 'string' ? req.body.assignedTo.trim() : '';
    const reviewer = reviewerId ? db.users.find((user) => user.id === reviewerId && user.accountStatus === 'active' && user.role === 'admin' && !user.archivedAt) : undefined;
    if (!reviewer) return res.status(400).json({ error: 'সক্রিয় Admin রিভিউয়ার নির্বাচন করুন।' });
    ticket.assignedTo = reviewer?.id;
    ticket.assignedToName = reviewer?.fullName;
    ticket.updatedAt = new Date().toISOString();
    appendAuditLog({ actorId: auth.userId, actorName: auth.fullName, actorRole: auth.role, action: 'COMPLAINT_REVIEW_REASSIGNED', entity: 'complaint', entityId: ticket.id, summary: `Reassigned complaint ${ticket.ticketNo} to ${reviewer?.fullName || 'unassigned'}` });
    await persistDb();
    res.json({ ticket });
  });

  app.post('/api/admin/complaints/:id/reply', requireAdmin, async (req: AuthedRequest, res) => {
    const auth = req.authUser!;
    const { message, status } = req.body || {};
    const db = getDb();
    const ticket = db.complaints.find((item) => item.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'অভিযোগ / বিরোধের টিকেট পাওয়া যায়নি।' });
    if (ticket.assignedTo && ticket.assignedTo !== auth.userId && auth.role !== 'super_admin') {
      return res.status(403).json({ error: 'এই অভিযোগটি অন্য Admin-এর দায়িত্বে বরাদ্দ। Super Admin-এর মাধ্যমে দায়িত্ব পরিবর্তন করুন।' });
    }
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
    items.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const userId = req.authUser!.userId;
    const readIds = new Set(db.systemConfig.adminNotificationReadIdsByUser?.[userId] || (!db.systemConfig.adminNotificationReadIdsByUser ? db.systemConfig.adminNotificationReadIds || [] : []));
    const visible = items.slice(0,200).map(item=>({ ...item, read:readIds.has(item.id) }));
    res.json({ items:visible, unreadCount:visible.filter(item=>!item.read).length });
  });

  app.post('/api/admin/notifications/read', requireAdmin, async (req: AuthedRequest, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id: unknown)=>typeof id==='string').slice(0,200) : [];
    const db = getDb();
    const userId = req.authUser!.userId;
    const byUser = db.systemConfig.adminNotificationReadIdsByUser || {};
    const current = new Set(byUser[userId] || (!db.systemConfig.adminNotificationReadIdsByUser ? db.systemConfig.adminNotificationReadIds || [] : []));
    ids.forEach((id:string)=>current.add(id));
    db.systemConfig.adminNotificationReadIdsByUser = { ...byUser, [userId]: [...current].slice(-1000) };
    await persistDb();
    res.json({ ok:true });
  });

  // Creator-managed AI knowledge base. Reading is admin-only; editing is Super Admin-only.
  app.get('/api/admin/ai/training', requireAdmin, (_req, res) => {
    const db = getDb();
    const items = [...(db.systemConfig.aiTrainingEntries || [])].sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ items });
  });

  app.post('/api/admin/ai/training', requireAdmin, (req: AuthedRequest, res) => {
    if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error:'AI Training পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।' });
    const { topic, question, answer, keywords, status } = req.body || {};
    if (typeof topic !== 'string' || !topic.trim() || topic.length > 100 ||
        typeof question !== 'string' || !question.trim() || question.length > 500 ||
        typeof answer !== 'string' || !answer.trim() || answer.length > 5000) {
      return res.status(400).json({ error:'বিষয়, নমুনা প্রশ্ন এবং নির্ভুল উত্তর দিন। সীমা: বিষয় ১০০, প্রশ্ন ৫০০, উত্তর ৫০০০ অক্ষর।' });
    }
    const db = getDb();
    const now = new Date().toISOString();
    const entry = {
      id: `ait-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      topic: topic.trim(),
      question: question.trim(),
      answer: answer.trim(),
      keywords: Array.isArray(keywords) ? keywords.filter((v: unknown) => typeof v === 'string').map((v: string) => v.trim()).filter(Boolean).slice(0,20) : [],
      status: (status === 'published' ? 'published' : 'draft') as 'published' | 'draft',
      createdAt: now,
      updatedAt: now,
      createdByUserId: req.authUser!.userId,
      createdByName: req.authUser!.fullName,
    };
    db.systemConfig.aiTrainingEntries = [...(db.systemConfig.aiTrainingEntries || []), entry];
    persistDb();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'AI_TRAINING_CREATED', entity:'ai_training', entityId:entry.id, summary:`Created AI training entry: ${entry.topic} (${entry.status}).` });
    res.status(201).json({ entry });
  });

  app.put('/api/admin/ai/training/:id', requireAdmin, (req: AuthedRequest, res) => {
    if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error:'AI Training পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।' });
    const db = getDb();
    const entries = db.systemConfig.aiTrainingEntries || [];
    const index = entries.findIndex((entry) => entry.id === req.params.id);
    if (index < 0) return res.status(404).json({ error:'Training entry পাওয়া যায়নি।' });
    const current = entries[index];
    const topic = req.body?.topic === undefined ? current.topic : String(req.body.topic).trim();
    const question = req.body?.question === undefined ? current.question : String(req.body.question).trim();
    const answer = req.body?.answer === undefined ? current.answer : String(req.body.answer).trim();
    if (!topic || topic.length > 100 || !question || question.length > 500 || !answer || answer.length > 5000) {
      return res.status(400).json({ error:'বিষয়, প্রশ্ন ও উত্তর সঠিকভাবে পূরণ করুন।' });
    }
    const entry = {
      ...current, topic, question, answer,
      keywords: req.body?.keywords === undefined ? current.keywords : (Array.isArray(req.body.keywords) ? req.body.keywords.filter((v: unknown) => typeof v === 'string').map((v: string) => v.trim()).filter(Boolean).slice(0,20) : []),
      status: ['draft','published','disabled'].includes(req.body?.status) ? req.body.status : current.status,
      updatedAt: new Date().toISOString(),
    };
    entries[index] = entry;
    db.systemConfig.aiTrainingEntries = entries;
    persistDb();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'AI_TRAINING_UPDATED', entity:'ai_training', entityId:entry.id, summary:`Updated AI training entry: ${entry.topic} (${entry.status}).` });
    res.json({ entry });
  });

  app.delete('/api/admin/ai/training/:id', requireAdmin, (req: AuthedRequest, res) => {
    if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error:'AI Training মুছতে Super Admin অনুমতি প্রয়োজন।' });
    const db = getDb();
    const entries = db.systemConfig.aiTrainingEntries || [];
    const entry = entries.find((item) => item.id === req.params.id);
    if (!entry) return res.status(404).json({ error:'Training entry পাওয়া যায়নি।' });
    db.systemConfig.aiTrainingEntries = entries.filter((item) => item.id !== req.params.id);
    persistDb();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'AI_TRAINING_DELETED', entity:'ai_training', entityId:entry.id, summary:`Deleted AI training entry: ${entry.topic}.` });
    res.json({ ok:true });
  });

  app.get('/api/admin/ai/status', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ keyConfigured:Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'), model:process.env.GEMINI_MODEL || 'gemini-2.5-flash', fallbackModel:process.env.GEMINI_FALLBACK_MODEL || 'gemini-2.0-flash', enabled:db.systemConfig.aiEnabled, dailyBudgetTokens:db.systemConfig.aiDailyBudgetTokens, tokensUsedToday:db.systemConfig.aiTokensUsedToday });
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
    const backupPayload = req.body?.backup;
    if (!validateDatabaseBackupEnvelope(backupPayload)) return res.status(400).json({ error:'Backup file-এর সংস্করণ, কাঠামো বা প্রয়োজনীয় তথ্য সঠিক নয়। সর্বশেষ Backup Download ফাইল ব্যবহার করুন।' });
    const incoming = structuredClone(backupPayload.state);
    if (incoming.users.length > 100000 || incoming.providers.length > 100000 || incoming.bookings.length > 500000 || incoming.locations.length > 100000) return res.status(413).json({ error:'Backup file-এর রেকর্ড সীমা অতিক্রম করেছে।' });
    // Never revive refresh sessions from an older backup: every account must sign in again after restore.
    incoming.sessions = {};
    await backupCurrentDatabaseState('pre-restore-automatic-safety-backup');
    replaceDatabaseState(incoming);
    await flushPersistentStore();
    appendAuditLog({ actorId:req.authUser!.userId, actorName:req.authUser!.fullName, actorRole:req.authUser!.role, action:'DATABASE_RESTORED', entity:'database', entityId:'preview', summary:'Super Admin restored a validated SEBA Preview backup after an automatic safety backup.' });
    await flushPersistentStore();
    res.json({ ok:true, message:'Backup restore সম্পন্ন হয়েছে। Restore-এর আগের ডেটার নিরাপত্তা ব্যাকআপ তৈরি হয়েছে এবং নিরাপত্তার জন্য সব পুরোনো লগইন সেশন বাতিল হয়েছে। আবার লগইন করুন।' });
  });

  app.post('/api/ai/chat', async (req, res) => {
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
      // Use the signed-in customer's saved locality for "আমার এলাকার" searches.
      // No phone/GPS tracking is performed by this assistant search.
      const authContext = getAuthContext(req as AuthedRequest);
      const currentUser = authContext ? db.users.find((user) => user.id === authContext.userId) : null;
      const userLocationIds = [currentUser?.locationId, currentUser?.wardId, currentUser?.unionOrAreaId, currentUser?.municipalityId, currentUser?.cityCorporationId, currentUser?.policeStationId, currentUser?.upazilaId, currentUser?.districtId, currentUser?.divisionId].filter((id): id is string => typeof id === 'string' && Boolean(id));
      const savedLocationNames = userLocationIds.map((id) => db.locations.find((location) => location.id === id)).filter(Boolean).map((location) => location!.nameBn);
      const userLocationQuery = [currentUser?.villageName, currentUser?.localAreaName, currentUser?.stationName, currentUser?.policeStationName, ...savedLocationNames].filter((value): value is string => typeof value === 'string' && Boolean(value.trim())).join(' ');
      const result = await runGroundedAiAssistant({ message: message.trim(), history, userLocationQuery });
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
    const { fullName, phone, phoneNumbers, email, locationId, divisionId, districtId, upazilaId, policeStationId, policeStationName, municipalityId, cityCorporationId, unionOrAreaId, wardId, wardName, localAreaName, villageName, stationName, postOfficeName, postOfficeCode, detailedAddress, mapLat, mapLng } = req.body || {};
    if (typeof fullName !== 'string' || fullName.trim().length < 2) return res.status(400).json({ error: 'পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।' });
    const phoneResult = normalizeBdPhone(String(phone || ''));
    if (!phoneResult.valid || !phoneResult.normalized) return res.status(400).json({ error: phoneResult.error });
    if (db.users.some((u) => u.id !== target.id && u.phoneNormalized === phoneResult.normalized)) return res.status(409).json({ error: 'এই মোবাইল নম্বর অন্য অ্যাকাউন্টে ব্যবহৃত।' });
    const locationIds = [divisionId,districtId,upazilaId,policeStationId,municipalityId,cityCorporationId,unionOrAreaId,wardId].filter((id): id is string => typeof id === 'string' && !!id);
    if (locationIds.some(id => !db.locations.some(location => location.id === id))) return res.status(400).json({ error: 'নির্বাচিত লোকেশন ডেটাবেসে পাওয়া যায়নি।' });
    const hasLat = mapLat !== undefined && mapLat !== null && mapLat !== '';
    const hasLng = mapLng !== undefined && mapLng !== null && mapLng !== '';
    if (hasLat !== hasLng) return res.status(400).json({ error: 'Latitude ও Longitude দুটোই দিতে হবে।' });
    if (hasLat && (!Number.isFinite(Number(mapLat)) || !Number.isFinite(Number(mapLng)) || Number(mapLat) < 20.5 || Number(mapLat) > 26.8 || Number(mapLng) < 88 || Number(mapLng) > 93)) return res.status(400).json({ error: 'বাংলাদেশের সঠিক GPS স্থানাঙ্ক দিন।' });
    const contactInput = phoneNumbers !== undefined
      ? phoneNumbers
      : (target.phoneNumbers || [target.phoneNormalized]).filter((value) => value !== target.phoneNormalized);
    const normalizedContactPhones = normalizeContactPhones(phoneResult.normalized, contactInput);
    if (!normalizedContactPhones) return res.status(400).json({ error: 'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।' });
    if (locationId && !db.locations.some(location => location.id === locationId)) return res.status(400).json({ error: 'প্রধান লোকেশনটি পাওয়া যায়নি।' });
    target.fullName = fullName.trim();
    target.phoneNormalized = phoneResult.normalized;
    target.phoneNumbers = normalizedContactPhones;
    // Keep an attached worker/shop profile's contact numbers in sync when an Admin edits its account.
    const linkedProvider = db.providers.find((provider) => provider.userId === target.id);
    if (linkedProvider) {
      linkedProvider.phoneNormalized = phoneResult.normalized;
      linkedProvider.phoneNumbers = normalizedContactPhones;
      linkedProvider.altPhone = normalizedContactPhones[1];
      linkedProvider.updatedAt = new Date().toISOString();
    }
    target.email = typeof email === 'string' && email.trim() ? email.trim().slice(0,120) : undefined;
    target.locationId = typeof locationId === 'string' && locationId ? locationId : null;
    target.divisionId = divisionId || null; target.districtId = districtId || null; target.upazilaId = upazilaId || null;
    target.policeStationId = policeStationId || null; target.policeStationName = typeof policeStationName === 'string' ? policeStationName.trim().slice(0,120) : '';
    target.municipalityId = municipalityId || null; target.cityCorporationId = cityCorporationId || null; target.unionOrAreaId = unionOrAreaId || null;
    target.wardId = wardId || null; target.wardName = typeof wardName === 'string' ? wardName.trim().slice(0,120) : '';
    target.localAreaName = typeof localAreaName === 'string' ? localAreaName.trim().slice(0,160) : '';
    target.villageName = typeof villageName === 'string' ? villageName.trim().slice(0,160) : '';
    target.stationName = typeof stationName === 'string' ? stationName.trim().slice(0,120) : '';
    target.postOfficeName = typeof postOfficeName === 'string' ? postOfficeName.trim().slice(0,160) : '';
    target.postOfficeCode = typeof postOfficeCode === 'string' ? postOfficeCode.trim().slice(0,20) : '';
    target.detailedAddress = typeof detailedAddress === 'string' ? detailedAddress.trim().slice(0,500) : '';
    target.mapLat = hasLat ? Number(mapLat) : null; target.mapLng = hasLng ? Number(mapLng) : null;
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
  app.post('/api/admin/users', requireAdmin, async (req:AuthedRequest,res)=>{
    const {fullName,phone,phoneNumbers,password,role}=req.body||{};
    if(!fullName||String(fullName).trim().length<2)return res.status(400).json({error:'নাম লিখুন।'});
    const pn=normalizeBdPhone(String(phone||''));if(!pn.valid||!pn.normalized)return res.status(400).json({error:pn.error});
    if(!password||String(password).length<6)return res.status(400).json({error:'পাসওয়ার্ড অন্তত ৬ অক্ষর।'});
    const allowed=['customer','provider','shop_owner'];if(!allowed.includes(role))return res.status(403).json({error:'Admin এই role তৈরি করতে পারবেন না।'});
    const db=getDb();if(db.users.some(u=>u.phoneNormalized===pn.normalized))return res.status(409).json({error:'এই নম্বর ইতোমধ্যে ব্যবহৃত।'});
    const normalizedContactPhones=normalizeContactPhones(pn.normalized,phoneNumbers);if(!normalizedContactPhones)return res.status(400).json({error:'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।'});
    const now=new Date().toISOString();const user={id:`usr-${crypto.randomUUID().slice(0,8)}`,fullName:String(fullName).trim(),phoneNormalized:pn.normalized,phoneNumbers:normalizedContactPhones,passwordHash:hashPassword(String(password)),role:role as UserRole,phoneVerificationStatus:'unverified' as const,accountStatus:'active' as const,locationId:null,mustChangePassword:true,createdAt:now,updatedAt:now};
    db.users.push(user);appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'ADMIN_CREATED_USER',entity:'user',entityId:user.id,summary:`Created user ${user.fullName} as ${user.role}`});await persistDb();
    res.status(201).json({user:sanitizeUser(user)});
  });
  app.post('/api/admin/admins', requireAdmin, async (req: AuthedRequest, res) => {
    if (req.authUser?.role !== 'super_admin') {
      return res.status(403).json({ error: 'নতুন অ্যাডমিন/ক্রিয়েটর তৈরি করতে Super Admin অনুমতি প্রয়োজন।' });
    }
    const { fullName, phone, phoneNumbers, email, password, role } = req.body || {};
    if (!fullName || String(fullName).trim().length < 2) {
      return res.status(400).json({ error: 'পূর্ণ নাম লিখুন।' });
    }
    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const normalizedContactPhones = normalizeContactPhones(phoneRes.normalized, phoneNumbers);
    if (!normalizedContactPhones) return res.status(400).json({ error: 'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।' });
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' });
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
      phoneNormalized: phoneRes.normalized,
      phoneNumbers: normalizedContactPhones,
      email: typeof email === 'string' && email.trim() ? email.trim().slice(0, 120) : undefined,
      passwordHash: hashPassword(String(password)),
      role: assignedRole,
      phoneVerificationStatus: 'admin_verified' as const,
      accountStatus: 'active' as const,
      locationId: null,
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
  app.post('/api/admin/users/:id/reset-password', requireAdmin, (req: AuthedRequest, res) => {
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
    res.json({ ok: true, user: sanitizeUser(target) });
  });

  // Admin-only review queue. Backfill unassigned pending records to the least-loaded active Admin.
  // Super Admin always sees every pending record, including records assigned to another reviewer.
  app.get('/api/admin/providers/pending-review', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const actor = req.authUser!;
    const activeAdmins = db.users.filter((user) =>
      user.accountStatus === 'active' && user.role === 'admin' && !user.archivedAt
    );
    const openCounts = new Map<string, number>();
    for (const admin of activeAdmins) openCounts.set(admin.id, 0);
    for (const provider of db.providers) {
      if (provider.verificationStatus === 'pending_review' && provider.reviewAssignedToUserId && openCounts.has(provider.reviewAssignedToUserId)) {
        openCounts.set(provider.reviewAssignedToUserId, (openCounts.get(provider.reviewAssignedToUserId) || 0) + 1);
      }
    }
    let assignmentsChanged = false;
    // Manual assignments may target an active Super Admin as well as an Admin.
    // Keep those assignments intact when rebuilding the queue; auto-assignment below
    // still distributes only to regular active Admins.
    const activeReviewerIds = new Set(db.users
      .filter((user) => user.accountStatus === 'active' && (user.role === 'admin' || user.role === 'super_admin') && !user.archivedAt)
      .map((user) => user.id));
    // Reclaim pending reviews assigned to admins who are now inactive, archived, or deleted.
    for (const provider of db.providers) {
      if (
        provider.verificationStatus === 'pending_review' &&
        provider.reviewAssignedToUserId &&
        !activeReviewerIds.has(provider.reviewAssignedToUserId)
      ) {
        delete provider.reviewAssignedToUserId;
        delete provider.reviewAssignedToName;
        delete provider.reviewAssignedAt;
        assignmentsChanged = true;
      }
    }
    const unassigned = db.providers
      .filter((provider) => provider.verificationStatus === 'pending_review' && !provider.reviewAssignedToUserId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    for (const provider of unassigned) {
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
    // Every Admin can see the full pending queue; assignment still controls who may approve/reject.
    const items = db.providers
      .filter((provider) => provider.verificationStatus === 'pending_review')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    res.json({ items, totalPending: db.providers.filter((provider) => provider.verificationStatus === 'pending_review').length });
  });

  // Admin Worker / Shop Creation (with phone deduplication)
  app.post('/api/admin/workers', requireAdmin, (req: AuthedRequest, res) => {
    const {
      entityKind,
      displayName,
      ownerName,
      phone,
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
      phoneNumbers,
    } = req.body || {};

    const phoneRes = normalizeBdPhone(String(phone || ''));
    if (!phoneRes.valid || !phoneRes.normalized) {
      return res.status(400).json({ error: phoneRes.error });
    }
    const normalizedContactPhones = normalizeContactPhones(phoneRes.normalized, phoneNumbers);
    if (!normalizedContactPhones) return res.status(400).json({ error: 'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।' });
    if (!displayName || String(displayName).trim().length < 2) {
      return res.status(400).json({ error: 'নাম লিখুন।' });
    }

    const db = getDb();
    let user = db.users.find((u) => u.phoneNormalized === phoneRes.normalized);
    let deduplicated = false;
    const now = new Date().toISOString();
    const kind = entityKind === 'shop' ? 'shop' : 'worker';
    const existingProvider = db.providers.find((p) => p.phoneNormalized === phoneRes.normalized && p.entityKind === kind);
    if (existingProvider && existingProvider.userId && existingProvider.userId !== 'community-unclaimed' && existingProvider.userId !== user?.id) {
      return res.status(409).json({ error: 'এই মোবাইল নম্বরের সেবা-প্রোফাইল অন্য অ্যাকাউন্টের সঙ্গে যুক্ত। অ্যাডমিন যাচাই ছাড়া নতুন আইডি তৈরি করা যাবে না।' });
    }

    if (user) {
      deduplicated = true;
    } else {
      const pw = String(initialPassword || 'Charu@2026');
      user = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        fullName: String(displayName).trim(),
        phoneNormalized: phoneRes.normalized,
        phoneNumbers: normalizedContactPhones,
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

    if (existingProvider) {
      user.phoneNumbers = normalizedContactPhones;
      existingProvider.userId = user.id;
      existingProvider.phoneNumbers = normalizedContactPhones;
      existingProvider.altPhone = normalizedContactPhones[1];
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
      persistDb();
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
      shopName: entityKind === 'shop' ? String(displayName).trim() : undefined,
      ownerName: entityKind === 'shop' && typeof ownerName === 'string' ? ownerName.trim().slice(0, 120) || undefined : undefined,
      phoneNormalized: phoneRes.normalized,
      phoneNumbers: normalizedContactPhones,
      altPhone: normalizedContactPhones[1],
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

    res.status(201).json({ provider: newProvider, deduplicated });
  });

  app.post('/api/admin/workers/merge', requireAdmin, (req: AuthedRequest, res) => {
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
    persistDb();
    return res.json({provider:target,mergedProviderId:source.id,transferredBookings,transferredReviews});
  });

  app.put('/api/admin/workers/:id', requireAdmin, async (req: AuthedRequest, res) => {
    const db=getDb(); const p=db.providers.find(x=>x.id===req.params.id); if(!p)return res.status(404).json({error:'Profile not found.'});
    const {displayName,ownerName,phone,altPhone,phoneNumbers,categoryIds,serviceMode,locationId,divisionId,districtId,upazilaId,policeStationId,policeStationName,municipalityId,cityCorporationId,unionOrAreaId,wardId,wardName,localAreaName,villageName,stationName,addressBn,addressEn,baseRate,travelFeeBase,openingHours,bioBn,bioEn,experienceYears,skills,availableNow,maxTravelRadiusKm,profileImageUrl,travelFeePolicy,quotationPolicy,appointmentRequired,workingDays,branches,staffNames,mapLat,mapLng}=req.body||{};
    // Preflight every field that can reject the request before changing the provider or linked user.
    if(locationId){const loc=db.locations.find(x=>x.id===locationId);if(!loc||loc.type==='post_office')return res.status(400).json({error:'সেবার এলাকার জন্য সঠিক লোকেশন নির্বাচন করুন; পোস্ট অফিস Map Location হিসেবে ব্যবহার করা যাবে না।'});}
    if(mapLat!==undefined||mapLng!==undefined){
      const latText=mapLat===null||mapLat===''?'':String(mapLat);const lngText=mapLng===null||mapLng===''?'':String(mapLng);
      if((latText&&!lngText)||(!latText&&lngText))return res.status(400).json({error:'Latitude ও Longitude দুটোই দিতে হবে।'});
      if(latText&&lngText){const lat=Number(latText),lng=Number(lngText);if(!Number.isFinite(lat)||!Number.isFinite(lng)||lat<20.5||lat>26.8||lng<88||lng>93||lat===0||lng===0)return res.status(400).json({error:'সঠিক Bangladesh Latitude (20.5–26.8) ও Longitude (88–93) দুটোই দিন।'});}
    }
    // Validate the complete phone update before mutating either provider or linked account.
    const linkedUser=db.users.find(u=>u.id===p.userId);
    let validatedPhones:string[]|null=null;
    let validatedPrimary:string|undefined;
    if(phone!==undefined||phoneNumbers!==undefined||altPhone!==undefined){
      let nextPrimary=p.phoneNormalized;
      if(phone!==undefined){
        const primaryResult=normalizeBdPhone(String(phone));
        if(!primaryResult.valid||!primaryResult.normalized)return res.status(400).json({error:primaryResult.error||'প্রধান মোবাইল নম্বর সঠিক নয়।'});
        if(db.users.some(u=>u.phoneNormalized===primaryResult.normalized&&u.id!==p.userId))return res.status(409).json({error:'এই মোবাইল অন্য অ্যাকাউন্টে ব্যবহৃত।'});
        nextPrimary=primaryResult.normalized;
      }
      let nextExtras:unknown=phoneNumbers!==undefined?phoneNumbers:(p.phoneNumbers||[]).filter(value=>value!==p.phoneNormalized);
      if(altPhone!==undefined){
        const extras=Array.isArray(nextExtras)?[...nextExtras]:typeof nextExtras==='string'?nextExtras.split(/[,;\n]+/):[];
        if(typeof altPhone==='string'&&altPhone.trim()){if(extras.length)extras[0]=altPhone;else extras.push(altPhone);}
        else extras.splice(0,1);
        nextExtras=extras;
      }
      validatedPhones=normalizeContactPhones(nextPrimary,nextExtras);
      if(!validatedPhones)return res.status(400).json({error:'প্রধান নম্বরসহ সর্বোচ্চ ৫টি সঠিক মোবাইল নম্বর দিন।'});
      validatedPrimary=nextPrimary;
    }
    if(displayName!==undefined){if(String(displayName).trim().length<2)return res.status(400).json({error:'নাম লিখুন।'});p.displayName=String(displayName).trim();if(p.entityKind==='shop')p.shopName=p.displayName;}
    if(p.entityKind==='shop' && ownerName!==undefined){p.ownerName=String(ownerName).trim().slice(0,120)||undefined;}
    if(validatedPhones&&validatedPrimary){
      p.phoneNormalized=validatedPrimary;
      p.phoneNumbers=validatedPhones;
      p.altPhone=validatedPhones[1];
      if(linkedUser){linkedUser.phoneNormalized=validatedPrimary;linkedUser.phoneNumbers=validatedPhones;}
    }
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
         p.lat=lat;p.lng=lng;p.mapLocationPrecision='exact';
       }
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
      const lat = Number(branch?.lat); const lng = Number(branch?.lng);
      if (!branch || typeof branch.id!=='string' || typeof branch.name!=='string' || branch.name.trim().length<2 || typeof branch.address!=='string' || branch.address.trim().length<5 || !location || !Number.isFinite(lat) || !Number.isFinite(lng) || lat<20.5 || lat>26.8 || lng<88 || lng>93 || lat===0 || lng===0) return res.status(400).json({ error:'প্রতিটি শাখার নাম, ঠিকানা, সক্রিয় লোকেশন এবং বৈধ বাংলাদেশ স্থানাঙ্ক প্রয়োজন।' });
      cleanBranches.push({ id:branch.id.slice(0,80), name:branch.name.trim().slice(0,120), address:branch.address.trim().slice(0,500), locationId:location.id, openingHours:String(branch.openingHours||'').slice(0,160), lat, lng });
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
    const reviewTime = new Date().toISOString();
    provider.updatedAt = reviewTime;
    if (verificationStatus === 'verified' || verificationStatus === 'rejected') {
      provider.reviewedAt = reviewTime;
      provider.reviewedByUserId = req.authUser!.userId;
      provider.reviewedByName = req.authUser!.fullName;
      if (verificationStatus === 'rejected') provider.reviewReason = reason || 'অনুমোদনের জন্য প্রয়োজনীয় তথ্য অসম্পূর্ণ বা যাচাইযোগ্য নয়।';
      else delete provider.reviewReason;
    } else {
      delete provider.reviewedAt;
      delete provider.reviewedByUserId;
      delete provider.reviewedByName;
      delete provider.reviewReason;
    }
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
const locationParentTypes: Record<LocationType, LocationType[]> = {division:[],district:['division'],upazila:['district'],police_station:['district'],union:['upazila'],municipality:['upazila'],city_corporation:['district'],ward:['union','municipality','city_corporation'],village:['union','municipality','ward','police_station','upazila'],post_office:['district','upazila','union']};
  const validLocationTypes=Object.keys(locationParentTypes) as LocationType[];
  const resolveLocationAncestors=(db:ReturnType<typeof getDb>,parent:BangladeshLocation|null)=>{
    let cursor=parent;let divisionId:string|null=null,districtId:string|null=null,upazilaId:string|null=null;const seen=new Set<string>();
    while(cursor&&!seen.has(cursor.id)){seen.add(cursor.id);if(cursor.type==='division')divisionId=cursor.id;if(cursor.type==='district')districtId=cursor.id;if(cursor.type==='upazila')upazilaId=cursor.id;cursor=cursor.parentId?db.locations.find(x=>x.id===cursor!.parentId)||null:null;}
    return {divisionId,districtId,upazilaId};
  };
  app.post('/api/admin/locations',requireAdmin, async (req:AuthedRequest,res)=>{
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
    const loc:BangladeshLocation={id:`loc-${crypto.randomUUID().slice(0,8)}`,type:type as LocationType,nameBn:String(nameBn).trim(),nameEn:String(nameEn).trim(),parentId:parent?.id||null,...resolveLocationAncestors(db,parent),aliases:Array.isArray(aliases)?aliases.map(String):String(aliases||'').split(',').map(x=>x.trim()).filter(Boolean),code:String(code||`BD-${crypto.randomUUID().slice(0,8).toUpperCase()}`).trim(),lat:lat!==undefined&&Number.isFinite(Number(lat))?Number(lat):null,lng:lng!==undefined&&Number.isFinite(Number(lng))?Number(lng):null,coordinateStatus:hasLat&&hasLng?'source_provided':'missing',status:'active'};
    db.locations.push(loc);appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'LOCATION_ADDED',entity:'location',entityId:loc.id,summary:`Added ${loc.type}: ${loc.nameBn} (${loc.nameEn})`});await persistDb();
    res.status(201).json({location:loc});
  });
  app.put('/api/admin/locations/:id',requireAdmin, async (req:AuthedRequest,res)=>{
    const db=getDb(),loc=db.locations.find(x=>x.id===req.params.id);if(!loc)return res.status(404).json({error:'Location not found'});
    const {nameBn,nameEn,parentId,aliases,status,lat,lng,type,code}=req.body||{};const nextType=(type??loc.type) as LocationType;
    if(!validLocationTypes.includes(nextType))return res.status(400).json({error:'Invalid location type'});
    const nextParentId=parentId===undefined?loc.parentId:(parentId||null),parent=nextParentId?db.locations.find(x=>x.id===nextParentId)||null:null,expected=locationParentTypes[nextType],hierarchyChanged=nextType!==loc.type||nextParentId!==loc.parentId;
    if(hierarchyChanged&&expected.length&&(!parent||!expected.includes(parent.type)))return res.status(400).json({error:`${nextType} Entity-এর জন্য সঠিক Parent নির্বাচন করুন: ${expected.join(', ')}`});
    if(hierarchyChanged&&!expected.length&&parent)return res.status(400).json({error:'বিভাগের কোনো Parent থাকবে না।'});
    let cursor=parent;const seen=new Set<string>([loc.id]);while(cursor){if(seen.has(cursor.id))return res.status(400).json({error:'Parent পরিবর্তনে circular hierarchy তৈরি হবে।'});seen.add(cursor.id);cursor=cursor.parentId?db.locations.find(x=>x.id===cursor!.parentId)||null:null;}
    loc.type=nextType;if(nameBn!==undefined)loc.nameBn=String(nameBn).trim();if(nameEn!==undefined)loc.nameEn=String(nameEn).trim();if(code!==undefined)loc.code=String(code).trim();loc.parentId=parent?.id||null;Object.assign(loc,resolveLocationAncestors(db,parent));
    if(aliases!==undefined)loc.aliases=Array.isArray(aliases)?aliases.map(String):String(aliases).split(',').map(x=>x.trim()).filter(Boolean);if(status==='active'||status==='inactive')loc.status=status;if(lat!==undefined&&Number.isFinite(Number(lat)))loc.lat=Number(lat);if(lng!==undefined&&Number.isFinite(Number(lng)))loc.lng=Number(lng);
    const descendants=new Set<string>([loc.id]);let changed=true;while(changed){changed=false;for(const child of db.locations){if(child.parentId&&descendants.has(child.parentId)&&!descendants.has(child.id)){descendants.add(child.id);Object.assign(child,resolveLocationAncestors(db,db.locations.find(x=>x.id===child.parentId)||null));changed=true;}}}
    appendAuditLog({actorId:req.authUser!.userId,actorName:req.authUser!.fullName,actorRole:req.authUser!.role,action:'LOCATION_UPDATED',entity:'location',entityId:loc.id,summary:`Updated location ${loc.nameBn}`});await persistDb();
    res.json({location:loc});
  });

    app.post('/api/admin/complaints/:id/reply', requireAdmin, (req: AuthedRequest, res) => {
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
    res.json({ ticket });
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ items: db.auditLogs.slice(0, 100) });
  });

  app.post('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res) => {
    const db = getDb();
    const { aiEnabled, aiDailyBudgetTokens, contactSharingPolicy, cancellationPolicyNote, heroImageUrl, creatorName, creatorTitle, creatorPhone, creatorPhones, creatorAddress, creatorPhotoUrl, appLogoUrl, moduleEnabled, roleModulePermissions } = req.body || {};
    if ([creatorName, creatorTitle, creatorPhone, creatorPhones, creatorAddress, creatorPhotoUrl, appLogoUrl].some((value) => value !== undefined) && req.authUser!.role !== 'super_admin') return res.status(403).json({ error: 'Creator Access পরিবর্তনের জন্য Super Admin অনুমতি প্রয়োজন।' });
    const normalizedCreatorPhones = Array.isArray(creatorPhones) ? normalizeContactPhones('', creatorPhones) : undefined;
    if (Array.isArray(creatorPhones) && normalizedCreatorPhones === null) return res.status(400).json({ error: 'ক্রিয়েটরের সর্বোচ্চ ৫টি সঠিক বাংলাদেশি মোবাইল নম্বর দিন।' });
    if ((aiEnabled !== undefined || aiDailyBudgetTokens !== undefined) && req.authUser!.role !== 'super_admin') return res.status(403).json({ error:'AI Management-এর কনফিগারেশন পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।' });
    if (typeof aiEnabled === 'boolean') db.systemConfig.aiEnabled = aiEnabled;
    if (aiDailyBudgetTokens !== undefined) {
      const budget = Number(aiDailyBudgetTokens);
      if (!Number.isInteger(budget) || budget < 1000 || budget > 5000000) return res.status(400).json({ error: 'AI দৈনিক বাজেট ১,০০০ থেকে ৫০,০০,০০০ টোকেনের মধ্যে হতে হবে।' });
      db.systemConfig.aiDailyBudgetTokens = budget;
    }
    if (moduleEnabled !== undefined || roleModulePermissions !== undefined) {
      if (req.authUser!.role !== 'super_admin') return res.status(403).json({ error: 'Module access ও role permission পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।' });
      const allowedModuleIds = ['overview','analytics','bookings','inbox','branches','notices','categories','providers','reviewInbox','reviews','locations','users','complaints','audit','publish','notifications','backup','ai','creator'];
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
    if (typeof heroImageUrl === 'string' && heroImageUrl.length <= 1900000) {
      db.systemConfig.heroImageUrl = heroImageUrl;
    }
    for (const [key, value, max] of [['creatorName', creatorName, 120], ['creatorTitle', creatorTitle, 180], ['creatorPhone', creatorPhone, 40], ['creatorAddress', creatorAddress, 300], ['creatorPhotoUrl', creatorPhotoUrl, 1900000], ['appLogoUrl', appLogoUrl, 1900000]] as const) {
      if (typeof value === 'string' && value.length <= max) (db.systemConfig as any)[key] = value;
    }
    if (Array.isArray(creatorPhones) && normalizedCreatorPhones) {
      db.systemConfig.creatorPhones = normalizedCreatorPhones;
      db.systemConfig.creatorPhone = normalizedCreatorPhones[0] || '';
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
    res.json({ heroImageUrl: db.systemConfig.heroImageUrl || '', creatorName: db.systemConfig.creatorName || 'এস এম মফিজুর রহমান', creatorTitle: db.systemConfig.creatorTitle || 'সফটওয়্যার স্থপতি ও ক্রিয়েটর', creatorPhone: db.systemConfig.creatorPhone || '০১৮১৬৮৮৩৩৮৫', creatorPhones: db.systemConfig.creatorPhones?.length ? db.systemConfig.creatorPhones : [db.systemConfig.creatorPhone || '০১৮১৬৮৮৩৩৮৫'], creatorAddress: db.systemConfig.creatorAddress || 'নয়াহাট, পটিয়া, চট্টগ্রাম', creatorPhotoUrl: db.systemConfig.creatorPhotoUrl || '', appLogoUrl: db.systemConfig.appLogoUrl || '/assets/aistudio/Charu_Logo_bb9943f1.jpeg' });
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
    res.json({ ok: true, deletedId: removed.id });
  });

  return app;
}

function repairVerifiedLocationEntityMismatches() {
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
    persistDb();
  }
}

async function startServer() {
  await initializePersistentStore();
  repairVerifiedLocationEntityMismatches();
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
