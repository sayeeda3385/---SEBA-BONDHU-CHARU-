import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLast30DaysKeys,
  calculateDistanceKm,
  getUsableProviderCoordinates,
  calculateProviderRatingStats,
  calculateQuotationTotal,
  hasBookingSlotConflict,
  canTransitionBookingStatus,
  isBookingVersionCurrent,
  computeAdminAnalytics,
  matchesServiceLocationFilter,
  normalizeBdPhone,
  searchLocations,
  validateReviewSubmission,
} from './domain';
import { SEED_LOCATIONS } from '../server/seedData';
import { createInitialDbForEnv } from '../server/store';

test('normalizeBdPhone normalizes 01XXXXXXXXX, +8801XXXXXXXXX, and Bengali numerals without OTP', () => {
  const local = normalizeBdPhone('01711000001');
  assert.equal(local.valid, true);
  assert.equal(local.normalized, '+8801711000001');

  const intl = normalizeBdPhone('+880 1711-000001');
  assert.equal(intl.valid, true);
  assert.equal(intl.normalized, '+8801711000001');

  const bnDigits = normalizeBdPhone('০১৭১১০০০০০১');
  assert.equal(bnDigits.valid, true);
  assert.equal(bnDigits.normalized, '+8801711000001');

  const invalid = normalizeBdPhone('01234567890');
  assert.equal(invalid.valid, false);
});

test('searchLocations separates Police Station (Thana) and Upazila and supports Union search in Bangla & English', () => {
  const kotwaliResults = searchLocations(SEED_LOCATIONS, 'কোতোয়ালি');
  assert.ok(kotwaliResults.length >= 1, 'Expected Kotwali Thana results');
  assert.ok(
    kotwaliResults.some((r) => r.location.type === 'police_station' && r.displayBn.includes('থানা')),
    'Kotwali must show as police_station (থানা), separate from Upazila'
  );

  const fatepurResults = searchLocations(SEED_LOCATIONS, 'ফতেপুর');
  assert.ok(fatepurResults.length >= 1, 'Expected Fatepur Union results');
  assert.ok(
    fatepurResults.some((r) => r.location.type === 'union' && r.displayBn.includes('ইউনিয়ন') && r.displayBn.includes('হাটহাজারী')),
    'Fatepur must show as union under Hathazari Upazila'
  );

  const translitResults = searchLocations(SEED_LOCATIONS, 'kotwali');
  assert.ok(translitResults.some((r) => r.location.type === 'police_station'));
});

test('Patiya Upazila and Habilas Dwip Union are searchable in Bangla and English', () => {
  const patiyaEnglish = searchLocations(SEED_LOCATIONS, 'Patiya', { type: 'upazila' });
  const patiyaBangla = searchLocations(SEED_LOCATIONS, 'পটিয়া', { type: 'upazila' });
  assert.ok(patiyaEnglish.some((result) => result.location.id === 'upz-patiya'));
  assert.ok(patiyaBangla.some((result) => result.location.id === 'upz-patiya'));

  const habilasBangla = searchLocations(SEED_LOCATIONS, 'হাবিলাসদ্বীপ', { type: 'union' });
  const habilasEnglish = searchLocations(SEED_LOCATIONS, 'Habilas Dwip', { type: 'union' });
  for (const result of [...habilasBangla, ...habilasEnglish]) {
    assert.equal(result.location.id, 'uni-habilasdwip');
    assert.equal(result.location.upazilaId, 'upz-patiya');
    assert.ok(result.displayBn.includes('পটিয়া উপজেলা'));
  }
  assert.ok(habilasBangla.length > 0);
  assert.ok(habilasEnglish.length > 0);
});

test('matchesServiceLocationFilter handles Home, Shop, and Both modes accurately', () => {
  assert.equal(matchesServiceLocationFilter('home', 'home'), true);
  assert.equal(matchesServiceLocationFilter('home', 'shop'), false);
  assert.equal(matchesServiceLocationFilter('shop', 'shop'), true);
  assert.equal(matchesServiceLocationFilter('both', 'home'), true);
  assert.equal(matchesServiceLocationFilter('both', 'shop'), true);
  assert.equal(matchesServiceLocationFilter('home', 'both'), false);
});

test('calculateQuotationTotal computes itemized total and clamps floor at zero', () => {
  assert.equal(calculateQuotationTotal({ labour: 500, materials: 350, travelFee: 100, discount: 50 }), 900);
  assert.equal(calculateQuotationTotal({ labour: 200, materials: 0, travelFee: 50, discount: 500 }), 0);
});

test('hasBookingSlotConflict blocks duplicate active provider slots but allows cancelled/completed and separate explicit shop branches', () => {
  const existing = {
    providerId: 'provider-1',
    scheduledDate: '2026-12-02',
    scheduledTime: '10:00',
    serviceMode: 'home' as const,
    selectedBranchId: undefined,
    status: 'confirmed' as const,
  };
  const candidate = {
    providerId: 'provider-1',
    scheduledDate: '2026-12-02',
    scheduledTime: '10:00',
    serviceMode: 'home' as const,
    selectedBranchId: undefined,
  };
  assert.equal(hasBookingSlotConflict([existing], candidate), true);
  assert.equal(hasBookingSlotConflict([{ ...existing, status: 'cancelled' }], candidate), false);
  assert.equal(hasBookingSlotConflict([{ ...existing, status: 'completed' }], candidate), false);
  assert.equal(hasBookingSlotConflict([
    { ...existing, serviceMode: 'shop', selectedBranchId: 'branch-a' },
  ], { ...candidate, serviceMode: 'shop', selectedBranchId: 'branch-b' }), false);
});

test('isBookingVersionCurrent rejects stale or missing booking versions and supports legacy version 1', () => {
  assert.equal(isBookingVersionCurrent(undefined, 1), true);
  assert.equal(isBookingVersionCurrent(1, 1), true);
  assert.equal(isBookingVersionCurrent(4, 4), true);
  assert.equal(isBookingVersionCurrent(4, 3), false);
  assert.equal(isBookingVersionCurrent(4, undefined), false);
  assert.equal(isBookingVersionCurrent(4, 'not-a-version'), false);
});

test('canTransitionBookingStatus enforces server-side state machine and role constraints', () => {
  assert.equal(canTransitionBookingStatus('pending_provider_response', 'quotation_sent', 'provider'), true);
  assert.equal(canTransitionBookingStatus('pending_provider_response', 'quotation_sent', 'customer'), false);
  assert.equal(canTransitionBookingStatus('quotation_sent', 'accepted', 'customer'), true);
  assert.equal(canTransitionBookingStatus('completed', 'in_progress', 'provider'), false);
  assert.equal(canTransitionBookingStatus('completed', 'in_progress', 'admin'), true);
});

test('calculateDistanceKm computes Haversine distance accurately', () => {
  const dist = calculateDistanceKm(22.3569, 91.7832, 22.3375, 91.8389);
  assert.ok(dist > 4 && dist < 8, `Expected ~6km between Agrabad and Kotwali, got ${dist}`);
});

test('createInitialDbForEnv(true) omits all demo users, providers, bookings, and notices for production publish', () => {
  const prodDb = createInitialDbForEnv(true);
  assert.equal(prodDb.users.length, 0);
  assert.equal(prodDb.providers.length, 0);
  assert.equal(prodDb.bookings.length, 0);
  assert.equal(prodDb.reviews.length, 0);
  assert.equal(prodDb.messages.length, 0);
  assert.equal(prodDb.complaints.length, 0);
  assert.equal(prodDb.auditLogs.length, 0);
  assert.equal(prodDb.notices.length, 0);
  assert.equal(prodDb.creatorSetupClaimed, false);
  assert.ok(prodDb.locations.length > 0, 'Official Bangladesh locations must remain in production');
  assert.ok(prodDb.categories.length > 0, 'Service categories must remain in production');
});

test('validateReviewSubmission enforces integer 1-5 rating and non-empty comment >= 3 chars', () => {
  const ok = validateReviewSubmission(4, 'দ্রুত এবং ভালো কাজ করেছেন।');
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.rating, 4);
    assert.equal(ok.comment, 'দ্রুত এবং ভালো কাজ করেছেন।');
  }

  assert.equal(validateReviewSubmission(0, 'ভালো কাজ').valid, false);
  assert.equal(validateReviewSubmission(6, 'ভালো কাজ').valid, false);
  assert.equal(validateReviewSubmission(4.5, 'ভালো কাজ').valid, false);
  assert.equal(validateReviewSubmission(5, '  ').valid, false);
  assert.equal(validateReviewSubmission(5, 'ok').valid, false);
});

test('calculateProviderRatingStats aggregates approved reviews only and builds distribution', () => {
  const stats = calculateProviderRatingStats([
    { rating: 5, moderationStatus: 'approved' },
    { rating: 4, moderationStatus: 'approved' },
    { rating: 5, moderationStatus: 'approved' },
    { rating: 1, moderationStatus: 'hidden' },
  ]);
  assert.equal(stats.reviewCount, 3);
  assert.equal(stats.ratingAvg, 4.7);
  assert.deepEqual(stats.distribution, { 1: 0, 2: 0, 3: 0, 4: 1, 5: 2 });

  const empty = calculateProviderRatingStats([{ rating: 2, moderationStatus: 'hidden' }]);
  assert.equal(empty.reviewCount, 0);
  assert.equal(empty.ratingAvg, 0);
});

test('buildLast30DaysKeys returns continuous 30-day UTC date sequence ending at referenceDate', () => {
  const ref = new Date('2026-11-29T08:00:00.000Z');
  const keys = buildLast30DaysKeys(ref);
  assert.equal(keys.length, 30);
  assert.equal(keys[0], '2026-10-31');
  assert.equal(keys[29], '2026-11-29');
});

test('computeAdminAnalytics aggregates 30d booking trends, top categories, and cumulative user growth', () => {
  const ref = new Date('2026-11-29T08:00:00.000Z');
  const result = computeAdminAnalytics({
    referenceDate: ref,
    categories: [
      { id: 'cat-electric', nameBn: 'ইলেকট্রিক', nameEn: 'Electrical', status: 'active' },
      { id: 'cat-ac', nameBn: 'এসি সার্ভিস', nameEn: 'AC Service', status: 'active' },
      { id: 'cat-unused', nameBn: 'অব্যবহৃত', nameEn: 'Unused', status: 'active' },
    ],
    providers: [
      { categoryIds: ['cat-electric'], completedJobs: 15 },
      { categoryIds: ['cat-ac'], completedJobs: 8 },
    ],
    bookings: [
      {
        categoryId: 'cat-electric',
        status: 'completed',
        quotation: {
          id: 'q1',
          bookingId: 'b1',
          labour: 500,
          materials: 100,
          travelFee: 50,
          discount: 0,
          total: 650,
          validityHours: 24,
          terms: '',
          status: 'accepted',
          createdAt: '2026-11-25T10:00:00.000Z',
        },
        createdAt: '2026-11-25T10:00:00.000Z',
      },
      {
        categoryId: 'cat-electric',
        status: 'quotation_sent',
        quotation: null,
        createdAt: '2026-11-28T11:00:00.000Z',
      },
      {
        categoryId: 'cat-ac',
        status: 'completed',
        quotation: null,
        createdAt: '2026-11-28T12:00:00.000Z',
      },
      {
        // Outside 30d window -> ignored from 30d trend
        categoryId: 'cat-ac',
        status: 'completed',
        quotation: null,
        createdAt: '2026-10-01T12:00:00.000Z',
      },
    ],
    users: [
      { role: 'customer', createdAt: '2026-10-15T10:00:00.000Z' }, // baseline before window
      { role: 'customer', createdAt: '2026-11-20T09:00:00.000Z' },
      { role: 'provider', createdAt: '2026-11-20T10:00:00.000Z' },
      { role: 'shop_owner', createdAt: '2026-11-28T12:00:00.000Z' },
    ],
  });

  assert.equal(result.bookingTrends.length, 30);
  assert.equal(result.userGrowth.length, 30);
  assert.equal(result.summary.totalBookings30d, 3);
  assert.equal(result.summary.completedBookings30d, 2);
  assert.equal(result.summary.completionRatePct, 67);
  assert.equal(result.summary.newUsers30d, 3);
  assert.equal(result.summary.totalUsers, 4);
  assert.equal(result.summary.totalRevenueEstimate30d, 650);
  assert.equal(result.summary.topCategoryNameBn, 'ইলেকট্রিক');

  // Top categories excludes unused 0-activity category and ranks electric first
  assert.equal(result.topCategories.length, 2);
  assert.equal(result.topCategories[0].categoryId, 'cat-electric');
  assert.equal(result.topCategories[0].bookingsCount, 2);

  // User growth cumulative starts with baseline 1 before 2026-11-20, reaches 3 on 11-20, 4 on 11-28
  const nov19 = result.userGrowth.find((u) => u.date === '2026-11-19');
  const nov20 = result.userGrowth.find((u) => u.date === '2026-11-20');
  const nov28 = result.userGrowth.find((u) => u.date === '2026-11-28');
  assert.equal(nov19?.cumulativeUsers, 1);
  assert.equal(nov20?.newUsers, 2);
  assert.equal(nov20?.cumulativeUsers, 3);
  assert.equal(nov28?.providersJoined, 1);
  assert.equal(nov28?.cumulativeUsers, 4);
});

test('getUsableProviderCoordinates supports legacy geocoder metadata and rejects invalid or unknown points', () => {
  assert.deepEqual(
    getUsableProviderCoordinates({ lat: 23.8, lng: 90.4, coordinateAccuracy: undefined, mapLocationPrecision: 'exact' }),
    { lat: 23.8, lng: 90.4 }
  );
  assert.deepEqual(
    getUsableProviderCoordinates({ lat: 23.8, lng: 90.4, coordinateAccuracy: undefined, mapLocationPrecision: 'area' }),
    { lat: 23.8, lng: 90.4 }
  );
  assert.deepEqual(
    getUsableProviderCoordinates({ lat: 23.8, lng: 90.4, coordinateAccuracy: 'gps', mapLocationPrecision: undefined }),
    { lat: 23.8, lng: 90.4 }
  );
  assert.equal(
    getUsableProviderCoordinates({ lat: 23.8, lng: 90.4, coordinateAccuracy: 'unknown', mapLocationPrecision: 'unknown' }),
    null
  );
  assert.equal(
    getUsableProviderCoordinates({ lat: 0, lng: 0, coordinateAccuracy: 'gps', mapLocationPrecision: 'exact' }),
    null
  );
  assert.equal(
    getUsableProviderCoordinates({ lat: 91, lng: 90.4, coordinateAccuracy: 'gps', mapLocationPrecision: 'exact' }),
    null
  );
});
