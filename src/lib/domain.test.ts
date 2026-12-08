import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLast30DaysKeys,
  calculateDistanceKm,
  calculateProviderRatingStats,
  calculateQuotationTotal,
  canTransitionBookingStatus,
  computeAdminAnalytics,
  isProviderPendingReview,
  matchesServiceLocationFilter,
  normalizeBdPhone,
  remapLegacyProviderCategoryIds,
  resolveProviderSearchRadiusKm,
  normalizeBangladeshLocationHierarchy,
  resolveProviderMapCoordinates,
  searchLocations,
  validateReviewSubmission,
} from './domain';
import { SEED_LOCATIONS } from '../server/seedData';
import { createInitialDbForEnv } from '../server/store';

test('community-submitted unverified profiles appear in the Admin review inbox until reviewed', () => {
  assert.equal(isProviderPendingReview({ verificationStatus: 'pending_review', source: 'self_registered' } as any), true);
  assert.equal(isProviderPendingReview({ verificationStatus: 'unverified', source: 'community_submitted' } as any), true);
  assert.equal(isProviderPendingReview({ verificationStatus: 'unverified', source: 'admin_created' } as any), false);
  assert.equal(isProviderPendingReview({ verificationStatus: 'verified', source: 'community_submitted' } as any), false);
});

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
    fatepurResults.some((r) => r.location.type === 'union' && r.displayBn.includes('ইউনিয়ন') && !r.displayBn.includes('হাটহাজারী') && r.parentContextBn.includes('হাটহাজারী')),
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
    assert.ok(result.displayBn.includes('ইউনিয়ন'));
    assert.ok(!result.displayBn.includes('পটিয়া উপজেলা'));
    assert.ok(result.parentContextBn.includes('পটিয়া উপজেলা'));
  }
  assert.ok(habilasBangla.length > 0);
  assert.ok(habilasEnglish.length > 0);
});

test('location search safely normalizes null, string, and object aliases and hides 0,0 coordinates', () => {
  const patiya = SEED_LOCATIONS.find((location) => location.id === 'upz-patiya')!;
  const missingAliases = { ...patiya, aliases: null, lat: 0, lng: 0 } as any;
  const nullAliasResult = searchLocations([missingAliases], '', { type: 'upazila' })[0];
  assert.deepEqual(nullAliasResult.location.aliases, []);
  assert.equal(nullAliasResult.location.lat, null);
  assert.equal(nullAliasResult.location.lng, null);

  const stringAliases = { ...patiya, aliases: 'Patiya, Patia' } as any;
  assert.ok(searchLocations([stringAliases], 'Patia', { type: 'upazila' }).length > 0);

  const objectAliases = { ...patiya, aliases: { legacy: 'Patiya', alternate: 'Patia' } } as any;
  const objectAliasResult = searchLocations([objectAliases], 'Patia', { type: 'upazila' })[0];
  assert.deepEqual(objectAliasResult.location.aliases, ['Patiya', 'Patia']);
});

test('location hierarchy repairs union records incorrectly nested under a matching police station', () => {
  const upazila = SEED_LOCATIONS.find((location) => location.id === 'upz-patiya')!;
  const station = {
    ...upazila,
    id: 'test-patiya-police-station',
    type: 'police_station' as const,
    parentId: upazila.id,
    upazilaId: upazila.id,
  };
  const union = {
    ...SEED_LOCATIONS.find((location) => location.id === 'uni-habilasdwip')!,
    parentId: station.id,
  };
  const result = normalizeBangladeshLocationHierarchy([upazila, station, union]);
  const repairedUnion = result.locations.find((location) => location.id === union.id)!;
  assert.equal(result.reparentedUnionCount, 1);
  assert.equal(repairedUnion.parentId, upazila.id);
  assert.equal(repairedUnion.upazilaId, upazila.id);
  assert.equal(repairedUnion.districtId, upazila.districtId);
});

test('provider map resolver finds village coordinates from address text without an explicit village field', () => {
  const result = resolveProviderMapCoordinates({
    addressBn: 'হুলাইন, পটিয়া, চট্টগ্রাম',
    unionOrAreaId: 'uni-habilasdwip',
    policeStationId: 'thn-patiya',
    upazilaId: 'upz-patiya',
    districtId: 'dist-ctg',
    divisionId: 'div-ctg',
  } as any, SEED_LOCATIONS);
  assert.equal(result.precision, 'area');
  assert.equal(result.lat, 22.2415);
  assert.equal(result.lng, 91.9845);
});

test('provider area coordinates prefer the selected union village over a stale upazila coordinate', () => {
  const result = resolveProviderMapCoordinates({
    villageName: 'হুলাইন',
    unionOrAreaId: 'uni-habilasdwip',
    policeStationId: 'thn-patiya',
    upazilaId: 'upz-patiya',
    districtId: 'dist-ctg',
    divisionId: 'div-ctg',
    lat: 22.2952,
    lng: 91.9797,
    mapLocationPrecision: 'area',
  } as any, SEED_LOCATIONS);
  assert.equal(result.precision, 'area');
  assert.equal(result.lat, 22.2415);
  assert.equal(result.lng, 91.9845);
});

test('provider map resolver rejects stale unlabelled GPS and falls back to deepest valid address area', () => {
  const staleDhaka = resolveProviderMapCoordinates({
    villageName: 'পূর্ব কোলাগাঁও',
    unionOrAreaId: 'bd-area-663',
    upazilaId: 'upz-patiya',
    districtId: 'dist-ctg',
    divisionId: 'div-ctg',
    lat: 23.8103,
    lng: 90.4125,
  } as any, SEED_LOCATIONS);
  assert.equal(staleDhaka.precision, 'area');
  assert.equal(staleDhaka.lat, 22.2952);
  assert.equal(staleDhaka.lng, 91.9797);

  const zeroGps = resolveProviderMapCoordinates({
    unionOrAreaId: 'bd-area-663',
    upazilaId: 'upz-patiya',
    districtId: 'dist-ctg',
    divisionId: 'div-ctg',
    lat: 0,
    lng: 0,
  } as any, SEED_LOCATIONS);
  assert.equal(zeroGps.lat, 22.2952);
  assert.equal(zeroGps.lng, 91.9797);

  const noAddressAndLegacyGps = resolveProviderMapCoordinates({
    lat: 22.2415,
    lng: 91.9845,
  } as any, SEED_LOCATIONS);
  assert.equal(noAddressAndLegacyGps.lat, null);
  assert.equal(noAddressAndLegacyGps.lng, null);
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

test('canTransitionBookingStatus enforces server-side state machine and role constraints', () => {
  assert.equal(canTransitionBookingStatus('pending_provider_response', 'quotation_sent', 'provider'), true);
  assert.equal(canTransitionBookingStatus('pending_provider_response', 'quotation_sent', 'customer'), false);
  assert.equal(canTransitionBookingStatus('quotation_sent', 'accepted', 'customer'), true);
  assert.equal(canTransitionBookingStatus('quotation_sent', 'accepted', 'provider'), false);
  assert.equal(canTransitionBookingStatus('quotation_sent', 'accepted', 'shop_owner'), false);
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

test('remapLegacyProviderCategoryIds repairs stale IDs idempotently without mutating source records', () => {
  const providers = [
    { id: 'provider-1', categoryIds: ['cat-laundry-shop', 'cat-electrical', 'cat-laundry-shop'] },
    { id: 'provider-2', categoryIds: ['cat-electrical'] },
  ] as unknown as import('./types').ProviderProfile[];

  const repaired = remapLegacyProviderCategoryIds(providers, 'cat-laundry-shop', 'cat-laundry-shop-19da');
  assert.equal(repaired.updatedCount, 1);
  assert.deepEqual(repaired.providers[0].categoryIds, ['cat-laundry-shop-19da', 'cat-electrical']);
  assert.deepEqual(providers[0].categoryIds, ['cat-laundry-shop', 'cat-electrical', 'cat-laundry-shop']);

  const repeated = remapLegacyProviderCategoryIds(repaired.providers, 'cat-laundry-shop', 'cat-laundry-shop-19da');
  assert.equal(repeated.updatedCount, 0);
  assert.equal(repeated.providers, repaired.providers);
});

test('resolveProviderSearchRadiusKm respects explicit unlimited and selected-area defaults', () => {
  assert.deepEqual(resolveProviderSearchRadiusKm('all', true), { valid: true, radiusKm: null });
  assert.deepEqual(resolveProviderSearchRadiusKm(undefined, true), { valid: true, radiusKm: 25 });
  assert.deepEqual(resolveProviderSearchRadiusKm(undefined, false), { valid: true, radiusKm: null });
  assert.deepEqual(resolveProviderSearchRadiusKm('10', true), { valid: true, radiusKm: 10 });
  assert.deepEqual(resolveProviderSearchRadiusKm('0', true), { valid: false, radiusKm: null });
  assert.deepEqual(resolveProviderSearchRadiusKm('501', true), { valid: false, radiusKm: null });
});
