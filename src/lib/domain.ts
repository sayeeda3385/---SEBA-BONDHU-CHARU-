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

/** Community submissions remain reviewable until an Admin explicitly approves or rejects them. */
export function isProviderPendingReview(provider: Pick<ProviderProfile, 'verificationStatus' | 'source'>): boolean {
  return provider.verificationStatus === 'pending_review' ||
    (provider.source === 'community_submitted' && provider.verificationStatus === 'unverified');
}

/**
 * Remap legacy category IDs without mutating the source provider list.
 * Returns the number of provider records whose category references changed.
 */
export function remapLegacyProviderCategoryIds(
  providers: ProviderProfile[],
  legacyCategoryId: string,
  replacementCategoryId: string
): { providers: ProviderProfile[]; updatedCount: number } {
  if (!legacyCategoryId || !replacementCategoryId || legacyCategoryId === replacementCategoryId) {
    return { providers, updatedCount: 0 };
  }

  let updatedCount = 0;
  const nextProviders = providers.map((provider) => {
    if (!Array.isArray(provider.categoryIds) || !provider.categoryIds.includes(legacyCategoryId)) {
      return provider;
    }
    const categoryIds = [...new Set(provider.categoryIds.map((id) =>
      id === legacyCategoryId ? replacementCategoryId : id
    ))];
    if (categoryIds.length === provider.categoryIds.length &&
      categoryIds.every((id, index) => id === provider.categoryIds[index])) {
      return provider;
    }
    updatedCount += 1;
    return { ...provider, categoryIds };
  });

  return { providers: updatedCount > 0 ? nextProviders : providers, updatedCount };
}

/**
 * Resolve the provider-search radius. The explicit "all" option disables
 * distance filtering; an omitted value defaults to 25 km for a selected area.
 */
export function resolveProviderSearchRadiusKm(
  radiusParam: unknown,
  hasSelectedLocation: boolean
): { valid: boolean; radiusKm: number | null } {
  if (radiusParam === 'all') return { valid: true, radiusKm: null };
  if (radiusParam === undefined || radiusParam === null || radiusParam === '') {
    return { valid: true, radiusKm: hasSelectedLocation ? 25 : null };
  }
  const radiusKm = Number(radiusParam);
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 500) {
    return { valid: false, radiusKm: null };
  }
  return { valid: true, radiusKm };
}

// Older Preview records may contain aliases as null, a comma-separated string,
// or a keyed object. Normalize at every domain boundary before iteration.
export function normalizeLocationAliases(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => typeof item === 'string' ? [item] : []);
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean);
  if (value && typeof value === 'object') return Object.values(value as Record<string, unknown>)
    .flatMap((item) => typeof item === 'string' ? [item] : []);
  return [];
}

export function normalizeBangladeshLocationRecord(location: BangladeshLocation): BangladeshLocation {
  const aliases = normalizeLocationAliases((location as BangladeshLocation & { aliases?: unknown }).aliases);
  const lat = location.lat;
  const lng = location.lng;
  const validPair =
    typeof lat === 'number' && typeof lng === 'number' &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= 20.5 && lat <= 26.8 && lng >= 88 && lng <= 93;
  const hadAnyCoordinate = lat !== null && lat !== undefined || lng !== null && lng !== undefined;
  return {
    ...location,
    aliases,
    lat: validPair ? lat : null,
    lng: validPair ? lng : null,
    ...(validPair ? {} : hadAnyCoordinate ? { coordinateStatus: 'missing' as const } : {}),
  };
}

export function normalizeBangladeshLocationHierarchy(locations: BangladeshLocation[]): {
  locations: BangladeshLocation[];
  reparentedUnionCount: number;
} {
  const normalized = locations.map(normalizeBangladeshLocationRecord);
  const byId = new Map(normalized.map((location) => [location.id, location]));
  let reparentedUnionCount = 0;

  // A small legacy import batch placed some unions beneath same-named police
  // stations. When the station carries a valid parent upazila reference, restore
  // the union-to-upazila relationship without changing any permanent IDs.
  for (const location of normalized) {
    if (location.type !== 'union' || !location.parentId) continue;
    const parent = byId.get(location.parentId);
    if (parent?.type !== 'police_station' || !parent.upazilaId) continue;
    const upazila = byId.get(parent.upazilaId);
    if (upazila?.type !== 'upazila' || !upazila.districtId ||
        upazila.districtId !== location.districtId) continue;

    location.parentId = upazila.id;
    location.divisionId = upazila.divisionId;
    location.districtId = upazila.districtId;
    location.upazilaId = upazila.id;
    reparentedUnionCount += 1;
  }

  return { locations: normalized, reparentedUnionCount };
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

  // Keep each location option focused on the selected administrative level.
  // Parent context remains available separately for filtering and hierarchy logic,
  // but must not be appended to the visible label in legacy lists/autocomplete.
  const displayBn = `${loc.nameBn} — ${typeLabel.bn}`;
  const displayEn = `${loc.nameEn} — ${typeLabel.en}`;

  return {
    // Keep malformed legacy data out of map clients; missing coordinates are
    // represented as null rather than 0,0 or a partial coordinate pair.
    location: normalizeBangladeshLocationRecord(loc),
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
  const safeLocations = locations.map((loc) => ({ ...loc, aliases: normalizeLocationAliases(loc.aliases) }));
  const allMap = new Map(safeLocations.map((l) => [l.id, l]));
  const qNorm = normalizeSearchText(query);

  const filtered = safeLocations.filter((loc) => {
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
    const candidates = [loc.nameBn, loc.nameEn, ...normalizeLocationAliases(loc.aliases)].map(normalizeSearchText);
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

export function createProviderMapCoordinateResolver(locations: BangladeshLocation[]) {
  const safeLocations = locations.map((location) => ({
    ...location,
    aliases: normalizeLocationAliases(location.aliases),
  }));
  const byId = new Map(safeLocations.map((location) => [location.id, location]));
  const villageLocations = safeLocations.filter((location) =>
    location.type === 'village' &&
    location.status === 'active' &&
    typeof location.lat === 'number' &&
    typeof location.lng === 'number' &&
    Number.isFinite(location.lat) &&
    Number.isFinite(location.lng) &&
    location.lat >= 20.5 && location.lat <= 26.8 &&
    location.lng >= 88 && location.lng <= 93 &&
    location.lat !== 0 && location.lng !== 0
  );
  // Index each active village by its normalized Bangla/English name and aliases.
  // Nearby search resolves many providers per request; scanning every village for
  // every provider made this an O(providers × villages) hot path.
  const villageLocationsByName = new Map<string, BangladeshLocation[]>();
  let maxVillageNameWords = 1;
  for (const location of villageLocations) {
    const names = new Set(
      [location.nameBn, location.nameEn, ...normalizeLocationAliases(location.aliases)]
        .map(normalizeSearchText)
        .filter(Boolean)
    );
    for (const name of names) {
      const matches = villageLocationsByName.get(name) || [];
      matches.push(location);
      villageLocationsByName.set(name, matches);
      maxVillageNameWords = Math.max(maxVillageNameWords, name.split(' ').length);
    }
  }
  const isValid = (lat: number | null | undefined, lng: number | null | undefined) =>
    typeof lat === 'number' && typeof lng === 'number' &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= 20.5 && lat <= 26.8 && lng >= 88 && lng <= 93 &&
    lat !== 0 && lng !== 0;

  return (provider: ProviderProfile): { lat: number | null; lng: number | null; precision: 'exact' | 'area' } => {
    const selectedIds = [
      provider.wardId,
      provider.unionOrAreaId,
      provider.municipalityId,
      provider.cityCorporationId,
      provider.policeStationId,
      provider.upazilaId,
      provider.districtId,
      provider.divisionId,
    ].filter((id): id is string => typeof id === 'string' && id.length > 0);
    const selectedLocations = selectedIds
      .map((id) => byId.get(id))
      .filter((location): location is BangladeshLocation =>
        Boolean(location && location.status === 'active' && location.type !== 'post_office'));

    const explicitVillageNames = [provider.villageName, provider.localAreaName]
      .map((value) => normalizeSearchText(value || ''))
      .filter(Boolean);
    const addressText = normalizeSearchText(provider.addressBn || '');
    const candidateVillageLocations = new Set< BangladeshLocation >();
    if (explicitVillageNames.length) {
      for (const name of explicitVillageNames) {
        for (const location of villageLocationsByName.get(name) || []) candidateVillageLocations.add(location);
      }
    } else if (addressText) {
      // Match the previous whole-name-in-address rule by looking up address n-grams.
      // This keeps multi-word village names and aliases exact without rescanning all villages.
      const addressWords = addressText.split(' ').filter(Boolean);
      const maxWords = Math.min(maxVillageNameWords, addressWords.length);
      for (let wordCount = 1; wordCount <= maxWords; wordCount++) {
        for (let start = 0; start + wordCount <= addressWords.length; start++) {
          const phrase = addressWords.slice(start, start + wordCount).join(' ');
          for (const location of villageLocationsByName.get(phrase) || []) candidateVillageLocations.add(location);
        }
      }
    }
    const expectedParentIds = [provider.wardId, provider.unionOrAreaId].filter(Boolean);
    const matchingVillageLocations = [...candidateVillageLocations].filter((location) => {
      if (provider.districtId && location.districtId && location.districtId !== provider.districtId) return false;
      if (provider.upazilaId && location.upazilaId && location.upazilaId !== provider.upazilaId) return false;
      if (provider.divisionId && location.divisionId && location.divisionId !== provider.divisionId) return false;
      if (expectedParentIds.length && location.parentId && !expectedParentIds.includes(location.parentId)) return false;
      return true;
    });
    const villageLocation = matchingVillageLocations.sort((a, b) => {
      const score = (location: BangladeshLocation) =>
        location.parentId === provider.wardId ? 0 :
        location.parentId === provider.unionOrAreaId ? 1 : 2;
      return score(a) - score(b);
    })[0] || null;

    const deepestSelected = selectedLocations[0] || null;
    const allowedFallbackIds = [
      provider.wardId,
      provider.unionOrAreaId,
      provider.municipalityId,
      provider.cityCorporationId,
      provider.policeStationId,
      provider.upazilaId,
      provider.districtId,
      provider.divisionId,
    ];
    const addressLocation = villageLocation || allowedFallbackIds
      .filter((id): id is string => Boolean(id))
      .map((id) => byId.get(id))
      .find((location): location is BangladeshLocation => Boolean(
        location && location.status === 'active' &&
        location.type !== 'post_office' && isValid(location.lat, location.lng)
      )) || null;
    const currentIsValid = isValid(provider.lat, provider.lng);
    const trustedAreaMapSources = ['OpenStreetMap Nominatim', 'Public map area reference'];
    if (trustedAreaMapSources.includes(provider.mapLocationSource || '') &&
        provider.mapLocationPrecision === 'area' && currentIsValid) {
      return { lat: provider.lat, lng: provider.lng, precision: 'area' };
    }
    const providerDistrict = provider.districtId ? byId.get(provider.districtId) : null;
    const providerIsDhaka = Boolean(providerDistrict &&
      /dhaka|ঢাকা/i.test(`${providerDistrict.nameBn} ${providerDistrict.nameEn}`));
    const isLegacyDhakaDefault = currentIsValid &&
      Math.abs((provider.lat as number) - 23.8103) < 0.0002 &&
      Math.abs((provider.lng as number) - 90.4125) < 0.0002 &&
      !providerIsDhaka;

    if (provider.mapLocationPrecision === 'exact' && currentIsValid && !isLegacyDhakaDefault) {
      if (!addressLocation) return { lat: provider.lat, lng: provider.lng, precision: 'exact' };
      const distance = calculateDistanceKm(
        provider.lat as number, provider.lng as number, addressLocation.lat as number, addressLocation.lng as number
      );
      const radiusKm = addressLocation.type === 'district' ? 30 : 15;
      if (distance <= radiusKm) return { lat: provider.lat, lng: provider.lng, precision: 'exact' };
    }

    if (addressLocation && isValid(addressLocation.lat, addressLocation.lng)) {
      return { lat: addressLocation.lat, lng: addressLocation.lng, precision: 'area' };
    }
    if (deepestSelected && ['village', 'ward', 'union', 'municipality', 'city_corporation'].includes(deepestSelected.type)) {
      return { lat: null, lng: null, precision: 'area' };
    }
    return { lat: null, lng: null, precision: 'area' };
  };
}
export function resolveProviderMapCoordinates(
  provider: ProviderProfile,
  locations: BangladeshLocation[]
): { lat: number | null; lng: number | null; precision: 'exact' | 'area' } {
  return createProviderMapCoordinateResolver(locations)(provider);
}
export function isProviderInLocationScope(
  provider: ProviderProfile,
  location: BangladeshLocation
): boolean {
  if (Array.isArray(provider.serviceAreaIds) && provider.serviceAreaIds.includes(location.id)) return true;
  if (provider.unionOrAreaId === location.id) return true;
  if (provider.policeStationId === location.id) return true;
  if (provider.cityCorporationId === location.id) return true;
  if (provider.municipalityId === location.id) return true;
  if (provider.wardId === location.id) return true;
  if (location.type === 'village') {
    // Match the same complete name/alias used by the map-coordinate resolver.
    // Substring matches can include a different nearby village and bypass distance filtering.
    const acceptedNames = [location.nameBn, location.nameEn, ...normalizeLocationAliases(location.aliases)]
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
