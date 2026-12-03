import type {
  AdminAnalyticsData,
  BangladeshLocation,
  Booking,
  BookingStatus,
  LocationSearchResult,
  LocationType,
  ProviderProfile,
  Review,
  ServiceCategory,
  ServiceLocationType,
  TopCategoryStat,
  UserAccount,
  UserRole,
} from './types';

const BENGALI_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BENGALI_DIGIT_MAP[ch] ?? ch);
}

export function normalizeSearchText(input: string): string {
  return normalizeDigits(input)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\s\-_.,]+/g, ' ')
    .trim();
}

export interface PhoneNormalizationResult {
  valid: boolean;
  normalized: string | null;
  localDisplay: string | null;
  error?: string;
}

export function normalizeBdPhone(rawInput: string): PhoneNormalizationResult {
  if (!rawInput || typeof rawInput !== 'string') {
    return { valid: false, normalized: null, localDisplay: null, error: 'Mobile number is required.' };
  }
  const digitsOnly = normalizeDigits(rawInput).replace(/[^\d+]/g, '');
  let local11 = '';

  if (/^\+8801[3-9]\d{8}$/.test(digitsOnly)) {
    local11 = digitsOnly.slice(3);
  } else if (/^8801[3-9]\d{8}$/.test(digitsOnly)) {
    local11 = digitsOnly.slice(2);
  } else if (/^01[3-9]\d{8}$/.test(digitsOnly)) {
    local11 = digitsOnly;
  } else {
    return {
      valid: false,
      normalized: null,
      localDisplay: null,
      error: 'Enter a valid Bangladesh mobile number (01XXXXXXXXX or +8801XXXXXXXXX).',
    };
  }

  return {
    valid: true,
    normalized: `+88${local11}`,
    localDisplay: local11,
  };
}

export const LOCATION_TYPE_LABELS: Record<LocationType, { bn: string; en: string }> = {
  division: { bn: 'বিভাগ', en: 'Division' },
  district: { bn: 'জেলা', en: 'District' },
  upazila: { bn: 'উপজেলা', en: 'Upazila' },
  police_station: { bn: 'থানা', en: 'Police Station' },
  union: { bn: 'ইউনিয়ন', en: 'Union' },
  municipality: { bn: 'পৌরসভা', en: 'Municipality' },
  city_corporation: { bn: 'সিটি কর্পোরেশন', en: 'City Corporation' },
  ward: { bn: 'ওয়ার্ড নম্বর', en: 'Ward Number' },
  village: { bn: 'গ্রাম/এলাকা', en: 'Village / Area' },
  post_office: { bn: 'পোস্ট অফিস', en: 'Post Office' },
};

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(matrix[i - 1][j] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost);
    }
  }
  return matrix[a.length][b.length];
}

export function formatLocationResult(
  loc: BangladeshLocation,
  allLocationsMap: Map<string, BangladeshLocation>
): LocationSearchResult {
  const typeLabel = LOCATION_TYPE_LABELS[loc.type];
  const parent = loc.parentId ? allLocationsMap.get(loc.parentId) : undefined;
  const district = loc.districtId ? allLocationsMap.get(loc.districtId) : undefined;

  let parentContextBn = '';
  let parentContextEn = '';

  if (parent && district && parent.id !== district.id && loc.type !== 'district') {
    parentContextBn = `${parent.nameBn} ${LOCATION_TYPE_LABELS[parent.type].bn}, ${district.nameBn} জেলা`;
    parentContextEn = `${parent.nameEn} ${LOCATION_TYPE_LABELS[parent.type].en}, ${district.nameEn} District`;
  } else if (parent) {
    const pSuffixBn = parent.type === 'district' ? 'জেলা' : LOCATION_TYPE_LABELS[parent.type].bn;
    const pSuffixEn = parent.type === 'district' ? 'District' : LOCATION_TYPE_LABELS[parent.type].en;
    parentContextBn = `${parent.nameBn} ${pSuffixBn}`;
    parentContextEn = `${parent.nameEn} ${pSuffixEn}`;
  } else if (district && district.id !== loc.id) {
    parentContextBn = `${district.nameBn} জেলা`;
    parentContextEn = `${district.nameEn} District`;
  }

  const displayBn = parentContextBn
    ? `${loc.nameBn} — ${typeLabel.bn} · ${parentContextBn}`
    : `${loc.nameBn} — ${typeLabel.bn}`;
  const displayEn = parentContextEn
    ? `${loc.nameEn} — ${typeLabel.en} · ${parentContextEn}`
    : `${loc.nameEn} — ${typeLabel.en}`;

  return {
    location: loc,
    parentContextBn,
    parentContextEn,
    typeLabelBn: typeLabel.bn,
    typeLabelEn: typeLabel.en,
    displayBn,
    displayEn,
  };
}

export function searchLocations(
  locations: BangladeshLocation[],
  query: string,
  filters?: {
    type?: LocationType;
    types?: LocationType[];
    districtId?: string;
    upazilaId?: string;
    parentId?: string;
    includeInactive?: boolean;
  }
): LocationSearchResult[] {
  const allMap = new Map(locations.map((l) => [l.id, l]));
  const qNorm = normalizeSearchText(query);

  const filtered = locations.filter((loc) => {
    if (!filters?.includeInactive && loc.status !== 'active') return false;
    if (filters?.type && loc.type !== filters.type) return false;
    if (filters?.types?.length && !filters.types.includes(loc.type)) return false;
    if (filters?.districtId && loc.districtId !== filters.districtId && loc.id !== filters.districtId) return false;
    if (filters?.upazilaId && loc.upazilaId !== filters.upazilaId && loc.id !== filters.upazilaId) return false;
    if (filters?.parentId && loc.parentId !== filters.parentId) return false;
    return true;
  });

  if (!qNorm) {
    return filtered.slice(0, 30).map((loc) => formatLocationResult(loc, allMap));
  }

  const scored: { loc: BangladeshLocation; score: number }[] = [];
  for (const loc of filtered) {
    const candidates = [loc.nameBn, loc.nameEn, ...loc.aliases].map(normalizeSearchText);
    let bestScore = Infinity;

    for (const c of candidates) {
      if (!c) continue;
      if (c === qNorm) {
        bestScore = Math.min(bestScore, 0);
      } else if (c.startsWith(qNorm)) {
        bestScore = Math.min(bestScore, 1);
      } else if (c.includes(qNorm)) {
        bestScore = Math.min(bestScore, 2);
      } else if (qNorm.length >= 4) {
        const words = c.split(' ');
        for (const w of words) {
          const dist = levenshtein(qNorm, w);
          const threshold = qNorm.length >= 6 ? 2 : 1;
          if (dist <= threshold) {
            bestScore = Math.min(bestScore, 3 + dist);
          }
        }
      }
    }

    if (bestScore < Infinity) {
      scored.push({ loc, score: bestScore });
    }
  }

  scored.sort((a, b) => a.score - b.score || a.loc.nameEn.localeCompare(b.loc.nameEn));
  return scored.slice(0, 30).map((item) => formatLocationResult(item.loc, allMap));
}

export function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function matchesServiceLocationFilter(
  providerMode: ServiceLocationType,
  filterMode: ServiceLocationType | 'all'
): boolean {
  if (filterMode === 'all') return true;
  if (filterMode === 'home') return providerMode === 'home' || providerMode === 'both';
  if (filterMode === 'shop') return providerMode === 'shop' || providerMode === 'both';
  return providerMode === 'both';
}

export function resolveProviderMapCoordinates(
  provider: ProviderProfile,
  locations: BangladeshLocation[]
): { lat: number | null; lng: number | null; precision: 'exact' | 'area' } {
  const isValid = (lat: number | null | undefined, lng: number | null | undefined) =>
    typeof lat === 'number' && typeof lng === 'number' &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= 20.5 && lat <= 26.8 && lng >= 88 && lng <= 93 &&
    lat !== 0 && lng !== 0;

  const byId = new Map(locations.map((location) => [location.id, location]));
  const villageQuery = normalizeSearchText([provider.villageName, provider.localAreaName, provider.addressBn].filter(Boolean).join(' '));
  // Provider forms store village/area as text in older records. Resolve that
  // text against the selected district/upazila catalog so GPS-off map pins can
  // still use the village's registered representative coordinate.
  const villageLocations = villageQuery
    ? locations.filter((location) =>
        location.type === 'village' &&
        location.status === 'active' &&
        isValid(location.lat, location.lng) &&
        // Match the provider's saved village/area against one complete catalog
        // name or alias. Substring matching can select a different village
        // (for example, a short name contained inside a longer village name).
        [location.nameBn, location.nameEn, ...location.aliases]
          .some((candidate) => villageQuery.includes(normalizeSearchText(candidate))) &&
        (!provider.districtId || !location.districtId || location.districtId === provider.districtId) &&
        (!provider.upazilaId || !location.upazilaId || location.upazilaId === provider.upazilaId) &&
        (!provider.divisionId || !location.divisionId || location.divisionId === provider.divisionId)
      )
    : [];
  // Duplicate village names are common. Prefer the village that belongs to
  // the provider's selected ward/union/thana instead of the first catalog row.
  const villageLocation = villageLocations.sort((a, b) => {
    const score = (location: BangladeshLocation) =>
      (location.parentId === provider.wardId ? 0 :
        location.parentId === provider.unionOrAreaId ? 1 :
          location.parentId === provider.policeStationId ? 2 : 3);
    return score(a) - score(b);
  })[0] || null;
  const expectedIds = [
    provider.wardId,
    provider.unionOrAreaId,
    provider.municipalityId,
    provider.cityCorporationId,
    provider.policeStationId,
    provider.upazilaId,
    provider.districtId,
    provider.divisionId,
  ].filter((id): id is string => typeof id === 'string' && id.length > 0);

  // Only use locations that belong to the provider's selected Bangladesh hierarchy.
  // Post-office records are intentionally excluded: they are not a service-area level.
  const hierarchyCandidates = expectedIds
    .map((id) => byId.get(id))
    .filter((location): location is BangladeshLocation =>
      Boolean(location && location.status === 'active' && location.type !== 'post_office' &&
        isValid(location.lat, location.lng) &&
        (!provider.districtId || !location.districtId || location.districtId === provider.districtId) &&
        (!provider.upazilaId || !location.upazilaId || location.upazilaId === provider.upazilaId) &&
        (!provider.divisionId || !location.divisionId || location.divisionId === provider.divisionId))
    );

  const serviceAreaCandidates = (provider.serviceAreaIds || [])
    .map((id) => byId.get(id))
    .filter((location): location is BangladeshLocation =>
      Boolean(location && location.status === 'active' && location.type !== 'post_office' &&
        isValid(location.lat, location.lng) &&
        (!provider.districtId || !location.districtId || location.districtId === provider.districtId) &&
        (!provider.upazilaId || !location.upazilaId || location.upazilaId === provider.upazilaId) &&
        (!provider.divisionId || !location.divisionId || location.divisionId === provider.divisionId))
    );

  const areaLocation = villageLocation || [...hierarchyCandidates, ...serviceAreaCandidates][0] || null;
  const currentIsValid = isValid(provider.lat, provider.lng);
  const looksLikeLegacyDhakaDefault = currentIsValid &&
    Math.abs((provider.lat as number) - 23.8103) < 0.0002 &&
    Math.abs((provider.lng as number) - 90.4125) < 0.0002;
  const providerDistrict = provider.districtId ? byId.get(provider.districtId) : null;
  const providerIsDhaka = Boolean(providerDistrict &&
    /dhaka|ঢাকা/i.test(`${providerDistrict.nameBn} ${providerDistrict.nameEn}`));

  // Address hierarchy is authoritative for legacy records. A saved GPS pin is
  // accepted only when it is explicitly marked exact and geographically plausible
  // for the deepest selected address area. This prevents stale/default GPS values
  // from overriding a provider's registered village, ward, union or upazila.
  const isLegacyDhakaDefault = currentIsValid &&
    Math.abs((provider.lat as number) - 23.8103) < 0.0002 &&
    Math.abs((provider.lng as number) - 90.4125) < 0.0002;
  const providerDistrict = provider.districtId ? byId.get(provider.districtId) : null;
  const providerIsDhaka = Boolean(providerDistrict &&
    /dhaka|ঢাকা/i.test(`${providerDistrict.nameBn} ${providerDistrict.nameEn}`));
  const districtMismatchDefault = isLegacyDhakaDefault && provider.districtId && !providerIsDhaka;

  if (areaLocation) {
    const distanceFromAddressKm = currentIsValid && !districtMismatchDefault
      ? calculateDistanceKm(provider.lat as number, provider.lng as number, areaLocation.lat, areaLocation.lng)
      : Infinity;
    const plausibleGpsRadiusKm =
      areaLocation.type === 'village' || areaLocation.type === 'ward' ? 15 :
      areaLocation.type === 'union' || areaLocation.type === 'municipality' ||
      areaLocation.type === 'city_corporation' ? 25 :
      areaLocation.type === 'police_station' || areaLocation.type === 'upazila' ? 40 :
      areaLocation.type === 'district' ? 100 : 200;

    if (provider.mapLocationPrecision === 'exact' && currentIsValid &&
      distanceFromAddressKm <= plausibleGpsRadiusKm) {
      return { lat: provider.lat, lng: provider.lng, precision: 'exact' };
    }
    return { lat: areaLocation.lat, lng: areaLocation.lng, precision: 'area' };
  }

  // If no address catalog coordinate exists, retain a valid explicit exact GPS
  // as fallback. Legacy unlabelled coordinates remain a last resort only.
  if (currentIsValid && !districtMismatchDefault &&
    (provider.mapLocationPrecision === 'exact' || !provider.mapLocationPrecision)) {
    return { lat: provider.lat, lng: provider.lng, precision: 'exact' };
  }
  return { lat: null, lng: null, precision: 'area' };
}
export function isProviderInLocationScope(
  provider: ProviderProfile,
  location: BangladeshLocation
): boolean {
  if (provider.serviceAreaIds.includes(location.id)) return true;
  if (provider.unionOrAreaId === location.id) return true;
  if (provider.policeStationId === location.id) return true;
  if (provider.cityCorporationId === location.id) return true;
  if (provider.municipalityId === location.id) return true;
  if (provider.wardId === location.id) return true;
  if (location.type === 'village') {
    // Match the same complete name/alias used by the map-coordinate resolver.
    // Substring matches can include a different nearby village and bypass distance filtering.
    const acceptedNames = [location.nameBn, location.nameEn, ...location.aliases]
      .map(normalizeSearchText)
      .filter(Boolean);
    const providerVillage = normalizeSearchText(provider.villageName || '');
    const providerArea = normalizeSearchText(provider.localAreaName || '');
    if (acceptedNames.some((name) => name === providerVillage || name === providerArea)) return true;
  }
  if (location.type === 'ward') {
    const selectedWard = normalizeSearchText(location.nameBn);
    const providerWard = normalizeSearchText(provider.wardName || '');
    if (selectedWard && providerWard === selectedWard) return true;
  }
  if (provider.upazilaId === location.id) return true;
  if (provider.districtId === location.id) return true;
  if (provider.divisionId === location.id) return true;
  return false;
}

export function calculateQuotationTotal(params: {
  labour: number;
  materials: number;
  travelFee: number;
  discount: number;
}): number {
  const labour = Math.max(0, Number(params.labour) || 0);
  const materials = Math.max(0, Number(params.materials) || 0);
  const travelFee = Math.max(0, Number(params.travelFee) || 0);
  const discount = Math.max(0, Number(params.discount) || 0);
  return Math.max(0, Math.round((labour + materials + travelFee - discount) * 100) / 100);
}

const VALID_BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  draft: ['pending_provider_response', 'cancelled'],
  pending_provider_response: ['quotation_sent', 'accepted', 'rejected', 'cancelled', 'disputed'],
  quotation_sent: ['accepted', 'rejected', 'cancelled', 'disputed'],
  accepted: ['confirmed', 'cancelled', 'disputed'],
  confirmed: ['in_progress', 'cancelled', 'disputed'],
  in_progress: ['completed', 'disputed', 'cancelled'],
  completed: ['disputed'],
  cancelled: [],
  rejected: [],
  disputed: ['confirmed', 'completed', 'cancelled'],
};

export function canTransitionBookingStatus(
  fromStatus: BookingStatus,
  toStatus: BookingStatus,
  actorRole: UserRole
): boolean {
  if (actorRole === 'admin' || actorRole === 'super_admin') {
    return fromStatus !== toStatus;
  }
  const allowed = VALID_BOOKING_TRANSITIONS[fromStatus] || [];
  if (!allowed.includes(toStatus)) return false;

  if (toStatus === 'quotation_sent' || toStatus === 'in_progress' || toStatus === 'completed') {
    return actorRole === 'provider' || actorRole === 'shop_owner';
  }
  if (toStatus === 'accepted') return actorRole === 'customer';
  if (toStatus === 'rejected') return fromStatus === 'quotation_sent' ? actorRole === 'customer' : actorRole === 'provider' || actorRole === 'shop_owner';
  return true;
}

export function isAdminRole(role: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}

export type RatingDistribution = Record<1 | 2 | 3 | 4 | 5, number>;

export function calculateProviderRatingStats(
  reviews: Pick<Review, 'rating' | 'moderationStatus'>[]
): {
  ratingAvg: number;
  reviewCount: number;
  distribution: RatingDistribution;
} {
  const distribution: RatingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const approved = reviews.filter((r) => r.moderationStatus === 'approved');
  if (approved.length === 0) {
    return { ratingAvg: 0, reviewCount: 0, distribution };
  }

  let sum = 0;
  for (const rev of approved) {
    const clamped = Math.min(5, Math.max(1, Math.round(rev.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[clamped] += 1;
    sum += clamped;
  }

  return {
    ratingAvg: Math.round((sum / approved.length) * 10) / 10,
    reviewCount: approved.length,
    distribution,
  };
}

export function validateReviewSubmission(
  rating: unknown,
  comment: unknown
): { valid: true; rating: number; comment: string } | { valid: false; error: string } {
  const num = Number(rating);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return { valid: false, error: 'অনুগ্রহ করে ১ থেকে ৫ এর মধ্যে সঠিক স্টার রেটিং নির্বাচন করুন।' };
  }
  const cleanComment = typeof comment === 'string' ? comment.trim() : '';
  if (cleanComment.length < 3) {
    return { valid: false, error: 'অনুগ্রহ করে অন্তত ৩ অক্ষরের একটি মন্তব্য লিখুন।' };
  }
  if (cleanComment.length > 1000) {
    return { valid: false, error: 'রিভিউ মন্তব্য সর্বোচ্চ ১০০০ অক্ষরের মধ্যে হতে হবে।' };
  }
  return { valid: true, rating: num, comment: cleanComment };
}

export function buildLast30DaysKeys(referenceDate: Date = new Date()): string[] {
  const endUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );
  const keys: string[] = [];
  for (let offset = 29; offset >= 0; offset--) {
    const d = new Date(endUtc - offset * 24 * 60 * 60 * 1000);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

function formatDayLabel(isoDateKey: string): string {
  const [, month, day] = isoDateKey.split('-');
  return `${day}/${month}`;
}

export function computeAdminAnalytics(params: {
  users: Pick<UserAccount, 'role' | 'createdAt'>[];
  bookings: Pick<Booking, 'categoryId' | 'status' | 'quotation' | 'createdAt'>[];
  categories: Pick<ServiceCategory, 'id' | 'nameBn' | 'nameEn' | 'status'>[];
  providers: Pick<ProviderProfile, 'categoryIds' | 'completedJobs'>[];
  referenceDate?: Date;
}): AdminAnalyticsData {
  const refDate = params.referenceDate ?? new Date();
  const dayKeys = buildLast30DaysKeys(refDate);
  const firstKey = dayKeys[0];
  const lastKey = dayKeys[dayKeys.length - 1];

  // 1. Booking trends over last 30 days
  const bookingByDay = new Map<
    string,
    { totalBookings: number; completedBookings: number; revenueEstimate: number }
  >();
  for (const key of dayKeys) {
    bookingByDay.set(key, { totalBookings: 0, completedBookings: 0, revenueEstimate: 0 });
  }

  let totalBookings30d = 0;
  let completedBookings30d = 0;
  let totalRevenueEstimate30d = 0;

  for (const b of params.bookings) {
    const dayKey = (b.createdAt || '').slice(0, 10);
    if (dayKey < firstKey || dayKey > lastKey) continue;
    const bucket = bookingByDay.get(dayKey);
    if (!bucket) continue;
    bucket.totalBookings += 1;
    totalBookings30d += 1;
    const quoteTotal = b.quotation?.total ?? 0;
    if (b.status === 'completed') {
      bucket.completedBookings += 1;
      completedBookings30d += 1;
      bucket.revenueEstimate += quoteTotal;
      totalRevenueEstimate30d += quoteTotal;
    } else if (b.status !== 'cancelled' && quoteTotal > 0) {
      bucket.revenueEstimate += quoteTotal;
      totalRevenueEstimate30d += quoteTotal;
    }
  }

  const bookingTrends = dayKeys.map((date) => {
    const b = bookingByDay.get(date)!;
    return {
      date,
      label: formatDayLabel(date),
      totalBookings: b.totalBookings,
      completedBookings: b.completedBookings,
      revenueEstimate: Math.round(b.revenueEstimate),
    };
  });

  // 2. Top-performing service categories
  const catStatsMap = new Map<string, TopCategoryStat>();
  for (const cat of params.categories) {
    catStatsMap.set(cat.id, {
      categoryId: cat.id,
      nameBn: cat.nameBn,
      nameEn: cat.nameEn,
      bookingsCount: 0,
      completedCount: 0,
      providersCount: 0,
      completedJobs: 0,
      revenueEstimate: 0,
    });
  }

  for (const p of params.providers) {
    for (const catId of p.categoryIds || []) {
      const entry = catStatsMap.get(catId);
      if (entry) {
        entry.providersCount += 1;
        entry.completedJobs += p.completedJobs || 0;
      }
    }
  }

  for (const b of params.bookings) {
    const entry = catStatsMap.get(b.categoryId);
    if (entry) {
      entry.bookingsCount += 1;
      if (b.status === 'completed') {
        entry.completedCount += 1;
      }
      if (b.status !== 'cancelled' && b.quotation?.total) {
        entry.revenueEstimate += b.quotation.total;
      }
    }
  }

  const topCategories = Array.from(catStatsMap.values())
    .filter((c) => c.bookingsCount > 0 || c.providersCount > 0 || c.completedJobs > 0)
    .sort(
      (a, b) =>
        b.bookingsCount - a.bookingsCount ||
        b.completedJobs - a.completedJobs ||
        b.providersCount - a.providersCount ||
        a.nameEn.localeCompare(b.nameEn)
    )
    .slice(0, 8);

  // 3. Registered user growth over last 30 days
  let baselineUsers = 0;
  const usersByDay = new Map<
    string,
    { newUsers: number; customersJoined: number; providersJoined: number }
  >();
  for (const key of dayKeys) {
    usersByDay.set(key, { newUsers: 0, customersJoined: 0, providersJoined: 0 });
  }

  let newUsers30d = 0;
  for (const u of params.users) {
    const dayKey = (u.createdAt || '').slice(0, 10);
    if (!dayKey) continue;
    if (dayKey < firstKey) {
      baselineUsers += 1;
      continue;
    }
    if (dayKey > lastKey) continue;
    const bucket = usersByDay.get(dayKey);
    if (!bucket) continue;
    bucket.newUsers += 1;
    newUsers30d += 1;
    if (u.role === 'customer') {
      bucket.customersJoined += 1;
    } else if (u.role === 'provider' || u.role === 'shop_owner') {
      bucket.providersJoined += 1;
    }
  }

  let runningTotal = baselineUsers;
  const userGrowth = dayKeys.map((date) => {
    const u = usersByDay.get(date)!;
    runningTotal += u.newUsers;
    return {
      date,
      label: formatDayLabel(date),
      newUsers: u.newUsers,
      cumulativeUsers: runningTotal,
      customersJoined: u.customersJoined,
      providersJoined: u.providersJoined,
    };
  });

  const completionRatePct =
    totalBookings30d > 0 ? Math.round((completedBookings30d / totalBookings30d) * 100) : 0;

  return {
    windowDays: 30,
    generatedAt: refDate.toISOString(),
    summary: {
      totalBookings30d,
      completedBookings30d,
      completionRatePct,
      newUsers30d,
      totalUsers: params.users.length,
      activeCategoriesCount: params.categories.filter((c) => c.status === 'active').length,
      topCategoryNameBn: topCategories[0]?.nameBn ?? null,
      totalRevenueEstimate30d: Math.round(totalRevenueEstimate30d),
    },
    bookingTrends,
    topCategories,
    userGrowth,
  };
}
