import type {
  AdminAnalyticsData,
  AiTrainingEntry,
  AdminNotification,
  AuditLogEntry,
  BangladeshLocation,
  Booking,
  BookingStatus,
  ComplaintTicket,
  ConversationMessage,
  LocationSearchResult,
  NoticeItem,
  NoticePriority,
  PasswordResetRequest,
  ProviderProfile,
  ProviderCandidate,
  Review,
  ServiceCategory,
  ServiceItem,
  ServiceLocationType,
  SystemConfig,
  UserAccount,
} from './types';

// Store tokens strictly in JS memory (never localStorage/sessionStorage per security policy)
let accessTokenMemory: string | null = null;
let refreshTokenMemory: string | null = null;
let sessionIdMemory: string | null = null;

export function setAuthSessionTokens(tokens: {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
} | null) {
  if (!tokens) {
    accessTokenMemory = null;
    refreshTokenMemory = null;
    sessionIdMemory = null;
  } else {
    accessTokenMemory = tokens.accessToken;
    refreshTokenMemory = tokens.refreshToken;
    sessionIdMemory = tokens.sessionId;
  }
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export async function restoreAuthSession(): Promise<{ user: UserAccount } | null> {
  const response = await fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!response.ok) return null;
  const data = await response.json();
  if (!data.accessToken || !data.refreshToken || !data.sessionId || !data.user) return null;
  setAuthSessionTokens({
    accessToken: data.accessToken,
    refreshToken: data.refreshToken,
    sessionId: data.sessionId,
  });
  return { user: data.user as UserAccount };
}

async function requestJson<T>(url: string, options: RequestInit = {}, allowRetry = true): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessTokenMemory) {
    headers.set('Authorization', `Bearer ${accessTokenMemory}`);
  }

  const res = await fetch(url, { ...options, headers, credentials: options.credentials || 'same-origin' });

  if (res.status === 401 && allowRetry && refreshTokenMemory && sessionIdMemory) {
    const refreshRes = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: sessionIdMemory, refreshToken: refreshTokenMemory }),
    });
    if (refreshRes.ok) {
      const refreshed = await refreshRes.json();
      setAuthSessionTokens({
        accessToken: refreshed.accessToken,
        refreshToken: refreshed.refreshToken,
        sessionId: refreshed.sessionId,
      });
      return requestJson<T>(url, options, false);
    } else {
      setAuthSessionTokens(null);
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  // Auth (No OTP)
  register: (body: {
    fullName: string;
    shopName?: string;
    profileImageUrl?: string;
    phone: string;
    isPublicInstitution?: boolean;
    phoneNumbers?: string[];
    password: string;
    confirmPassword: string;
    role: string;
    locationId?: string | null;
    divisionId?: string | null;
    districtId?: string | null;
    upazilaId?: string | null;
    policeStationId?: string | null;
    policeStationName?: string;
    municipalityId?: string | null;
    cityCorporationId?: string | null;
    unionOrAreaId?: string | null;
    wardId?: string | null;
    wardName?: string;
    localAreaName?: string;
    villageName?: string;
    stationName?: string;
    postOfficeName?: string;
    postOfficeCode?: string;
    detailedAddress?: string;
    startingWage?: number | null;
    acceptedTerms: boolean;
    mapLat?: number | null;
    mapLng?: number | null;
    mapLocationPrecision?: 'exact' | 'area';
  }) =>
    requestJson<{ user: UserAccount; accessToken: string; refreshToken: string; sessionId: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  login: (body: { phone: string; password: string }) =>
    requestJson<{ user: UserAccount; accessToken: string; refreshToken: string; sessionId: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  logout: () => requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () =>
    requestJson<{ user: UserAccount; providerProfile: ProviderProfile | null }>('/api/auth/me'),

  updateMe: (body: { fullName?: string; phoneNumbers?: string[]; email?: string; locationId?: string | null; divisionId?:string|null; districtId?:string|null; upazilaId?:string|null; policeStationId?:string|null; policeStationName?:string; municipalityId?:string|null; cityCorporationId?:string|null; unionOrAreaId?:string|null; wardId?:string|null; wardName?:string; localAreaName?:string; villageName?:string; stationName?:string; detailedAddress?:string; profileImageUrl?: string; mapLat?:number|null; mapLng?:number|null }) =>
    requestJson<{ user: UserAccount }>('/api/auth/me', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    requestJson<{ ok: boolean }>('/api/auth/password-reset/complete', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  toggleFavorite: (providerId: string) =>
    requestJson<{ savedProviderIds: string[]; user: UserAccount }>(
      `/api/auth/favorites/${encodeURIComponent(providerId)}`,
      { method: 'POST' }
    ),

  getCreatorSetupStatus: () =>
    requestJson<{
      canClaimInitialCreator: boolean;
      requiresSetupCode: boolean;
      creatorSetupClaimed: boolean;
      demoMode?: boolean;
    }>('/api/auth/creator-setup-status'),

  setupCreator: (body: {
    fullName: string;
    phone: string;
    phoneNumbers?: string[];
    email?: string;
    password: string;
    confirmPassword: string;
    setupCode?: string;
    profileImageUrl?:string; locationId?:string|null; divisionId?:string|null; districtId?:string|null; upazilaId?:string|null; policeStationId?:string|null; policeStationName?:string; municipalityId?:string|null; cityCorporationId?:string|null; unionOrAreaId?:string|null; wardId?:string|null; wardName?:string; localAreaName?:string; villageName?:string; stationName?:string; detailedAddress?:string; mapLat?:number|null; mapLng?:number|null;
  }) =>
    requestJson<{ user: UserAccount; accessToken: string; refreshToken: string; sessionId: string }>(
      '/api/auth/setup-creator',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  requestPasswordReset: (body: { phone: string; reason: string }) =>
    requestJson<{ ok: boolean; message: string; requestId?: string }>(
      '/api/auth/password-reset/request',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  // Creator-only encrypted private notes
  getPrivateNotes: () =>
    requestJson<{ items: { id: string; title: string; content: string; createdAt: string; updatedAt: string }[] }>('/api/private-notes'),
  createPrivateNote: (body: { title: string; content: string }) =>
    requestJson<{ item: { id: string; title: string; content: string; createdAt: string; updatedAt: string } }>('/api/private-notes', { method: 'POST', body: JSON.stringify(body) }),
  updatePrivateNote: (id: string, body: { title: string; content: string }) =>
    requestJson<{ item: { id: string; title: string; content: string; createdAt: string; updatedAt: string } }>(`/api/private-notes/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  deletePrivateNote: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/private-notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Locations
  geocodeAddress: (q: string) =>
    requestJson<{
      items: Array<{ lat: number; lng: number; displayName: string; importance: number }>;
      source: 'cache' | 'openstreetmap';
      attribution: string;
      requiresConfirmation?: boolean;
    }>(`/api/locations/geocode?q=${encodeURIComponent(q)}`),

  searchLocations: (q: string, type?: string, filters?: { types?: string[]; districtId?: string; upazilaId?: string; parentId?: string }) => {
    const params = new URLSearchParams({ q });
    if (type) params.set('type', type);
    if (filters?.types?.length) params.set('types', filters.types.join(','));
    if (filters?.districtId) params.set('district_id', filters.districtId);
    if (filters?.upazilaId) params.set('upazila_id', filters.upazilaId);
    if (filters?.parentId) params.set('parent_id', filters.parentId);
    return requestJson<{ results: LocationSearchResult[] }>(`/api/locations/search?${params.toString()}`);
  },

  getLocationsHierarchy: (includeAll = false) =>
    requestJson<{ items: LocationSearchResult[] }>(`/api/locations/hierarchy${includeAll ? '?include_all=1' : ''}`),

  getNearbyLocations: (lat: number, lng: number) =>
    requestJson<{ items: LocationSearchResult[] }>(`/api/locations/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),

  getLocationChildren: (parentId: string | null, types: string[]) => {
    const params = new URLSearchParams({ types: types.join(',') });
    if (parentId) params.set('parent_id', parentId);
    return requestJson<{ items: LocationSearchResult[] }>(`/api/locations/children?${params.toString()}`);
  },

  // Categories & Services
  getCategories: (includeAll = false) =>
    requestJson<{ items: ServiceCategory[] }>(`/api/categories${includeAll ? '?include_all=1' : ''}`),

  getServices: (categoryId?: string) =>
    requestJson<{ items: ServiceItem[] }>(
      `/api/services${categoryId ? `?category_id=${encodeURIComponent(categoryId)}` : ''}`
    ),

  // Discovery
  searchProviders: (params: {
    q?: string;
    categoryId?: string;
    locationId?: string;
    areaLocationId?: string;
    policeStationId?: string;
    serviceMode?: ServiceLocationType | 'all';
    verifiedOnly?: boolean;
    availableNow?: boolean;
    entityKind?: string;
    radiusKm?: number | 'all';
    lat?: number;
    lng?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.categoryId) qs.set('category_id', params.categoryId);
    if (params.locationId) qs.set('location_id', params.locationId);
    if (params.areaLocationId) qs.set('area_location_id', params.areaLocationId);
    if (params.policeStationId) qs.set('police_station_id', params.policeStationId);
    if (params.serviceMode && params.serviceMode !== 'all') qs.set('service_mode', params.serviceMode);
    if (params.verifiedOnly) qs.set('verified_only', '1');
    if (params.availableNow) qs.set('available_now', '1');
    if (params.entityKind) qs.set('entity_kind', params.entityKind);
    if (params.radiusKm !== undefined) qs.set('radius_km', String(params.radiusKm));
    if (params.lat !== undefined) qs.set('lat', String(params.lat));
    if (params.lng !== undefined) qs.set('lng', String(params.lng));
    return requestJson<{ items: (ProviderProfile & { distanceKm: number | null })[] }>(
      `/api/providers/nearby?${qs.toString()}`
    );
  },

  getProviderDetail: (id: string) =>
    requestJson<{
      provider: ProviderProfile;
      reviews: Review[];
      ratingDistribution?: Record<number, number>;
    }>(`/api/providers/${id}`),

  getMyProviders: () => requestJson<{ items: ProviderProfile[] }>('/api/providers/mine'),

  createCommunityProvider: (body: {
    entityKind: 'worker' | 'shop';
    displayName: string;
    ownerName?: string;
    phone?: string;
    isPublicInstitution?: boolean;
    phoneNumbers?: string[];
    altPhone?: string;
    categoryIds: string[];
    serviceMode: ServiceLocationType;
    locationId: string;
    divisionId?:string|null; districtId?:string|null; upazilaId?:string|null; policeStationId?:string|null; policeStationName?:string; municipalityId?:string|null; cityCorporationId?:string|null; unionOrAreaId?:string|null; wardId?:string|null; wardName?:string; localAreaName?:string; villageName?:string; stationName?:string; mapLat?: number; mapLng?: number; mapLocationPrecision?: 'exact'|'area';
    addressBn: string;
    baseRate: number;
    skills?: string[];
    travelFeeBase: number;
    openingHours: string;
    bioBn?: string;
    profileImageUrl?: string;
  }) =>
    requestJson<{ provider: ProviderProfile }>('/api/providers/community', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateProvider: (
    id: string,
    body: Partial<ProviderProfile> & { phone?: string; isPublicInstitution?: boolean; phoneNumbers?: string[]; locationId?: string; divisionId?:string|null; districtId?:string|null; upazilaId?:string|null; policeStationId?:string|null; policeStationName?:string; municipalityId?:string|null; cityCorporationId?:string|null; unionOrAreaId?:string|null; wardId?:string|null; villageName?:string; stationName?:string; mapLat?: number | null; mapLng?: number | null }
  ) =>
    requestJson<{ provider: ProviderProfile }>(`/api/providers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteProvider: (id: string) =>
    requestJson<{ ok: boolean; deletedId: string }>(`/api/providers/${id}`, {
      method: 'DELETE',
    }),

  // Bookings & Quotations
  getBookings: () => requestJson<{ items: Booking[] }>('/api/bookings'),

  createBooking: (body: {
    providerId: string;
    categoryId: string;
    serviceMode: 'home' | 'shop';
    requestedLocationId?: string | null;
    requestedAddress: string;
    requestedLat?: number;
    requestedLng?: number;
    landmark?: string;
    selectedBranchId?: string;
    scheduledDate: string;
    scheduledTime: string;
    description: string;
    customFieldValues: Record<string, string | boolean | string[]>;
  }) => requestJson<{ booking: Booking }>('/api/bookings', { method: 'POST', body: JSON.stringify(body) }),

  sendQuotation: (
    bookingId: string,
    body: { labour: number; materials: number; travelFee: number; discount: number; validityHours?: number; terms: string; items?: {id:string;description?:string;label?:string;quantity?:number;unit?:string;unitPrice?:number;amount?:number}[] }
  ) =>
    requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/quotation`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  startBookingLocationSharing: (bookingId: string) => requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/location-sharing/start`, { method: 'POST' }),
  stopBookingLocationSharing: (bookingId: string) => requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/location-sharing/stop`, { method: 'POST' }),
  updateBookingLocation: (bookingId: string, point: { lat: number; lng: number; accuracy?: number }) => requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/location-sharing/point`, { method: 'POST', body: JSON.stringify(point) }),
  getBookingLocation: (bookingId: string) => requestJson<{ locationSharing: Booking['locationSharing'] }>(`/api/bookings/${bookingId}/location-sharing`),

  updateBookingStatus: (bookingId: string, status: BookingStatus, note?: string) =>
    requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, note }),
    }),

  submitReview: (bookingId: string, rating: number, comment: string) =>
    requestJson<{ review: Review; provider?: ProviderProfile | null }>(
      `/api/bookings/${bookingId}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      }
    ),

  // Messages & Complaints
  getMessages: (bookingId: string) =>
    requestJson<{ items: ConversationMessage[] }>(
      `/api/messages?booking_id=${encodeURIComponent(bookingId)}`
    ),

  sendMessage: (bookingId: string, message: string) =>
    requestJson<{ message: ConversationMessage }>('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ bookingId, message }),
    }),

  getComplaints: (ticketNo?: string, phone?: string) => {
    const params = new URLSearchParams();
    if (ticketNo) params.set('ticket_no', ticketNo);
    if (phone) params.set('phone', phone);
    const query = params.toString();
    return requestJson<{ items: ComplaintTicket[] }>(`/api/complaints${query ? `?${query}` : ''}`);
  },

  replyComplaint: (id: string, message: string) => requestJson<{ ticket: ComplaintTicket }>(`/api/complaints/${id}/reply`, { method: 'POST', body: JSON.stringify({ message }) }),

  completeComplaint: (id: string) => requestJson<{ ticket: ComplaintTicket }>(`/api/complaints/${id}/complete`, { method: 'POST' }),

  createComplaint: (body: {
    customerName: string;
    phone: string;
    bookingId?: string;
    subject: string;
    message: string;
  }) =>
    requestJson<{ ticket: ComplaintTicket }>('/api/complaints', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Gemini AI Assistant
  aiChat: (message: string, history: { role: 'user' | 'assistant'; text: string }[]) =>
    requestJson<{
      reply: string;
      matchedProviders: ProviderProfile[];
      matchedLocationLabel: string | null;
      escalateToSupport: boolean;
      clarifyingQuestions: string[];
    }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history }),
    }),

  // Admin
  adminPendingProviders: () => requestJson<{ items: ProviderProfile[]; totalPending: number }>('/api/admin/providers/pending-review'),

  adminOverview: () =>
    requestJson<{
      stats: Record<string, number>;
      systemConfig: SystemConfig;
    }>('/api/admin/overview'),

  adminAnalytics: () => requestJson<AdminAnalyticsData>('/api/admin/analytics'),

  adminUsers: () =>
    requestJson<{
      items: UserAccount[];
      passwordResetRequests: PasswordResetRequest[];
    }>('/api/admin/users'),

  adminProviderCatalog: () =>
    requestJson<{ items: ProviderProfile[]; total: number; workers: number; shops: number }>('/api/admin/providers/catalog'),

  adminProviderCandidates: () =>
    requestJson<{ items: ProviderCandidate[] }>('/api/admin/provider-candidates'),

  adminReviewProviderCandidate: (id: string, status: ProviderCandidate['status'], notes?: string) =>
    requestJson<{ item: ProviderCandidate }>(`/api/admin/provider-candidates/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    }),

  adminReviews: () =>
    requestJson<{ items: (Review & { providerName?: string })[] }>('/api/admin/reviews'),

  adminModerateReview: (reviewId: string, moderationStatus: 'approved' | 'hidden') =>
    requestJson<{ review: Review; provider?: ProviderProfile | null }>(
      `/api/admin/reviews/${reviewId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ moderationStatus }),
      }
    ),

  adminSetUserStatus: (userId: string, accountStatus: 'active' | 'suspended') =>
    requestJson<{ user: UserAccount }>(`/api/admin/users/${userId}/status`, {
      method: 'POST',
      body: JSON.stringify({ accountStatus }),
    }),

  adminUpdateUser: (userId: string, body: {fullName:string;phone:string;phoneNumbers?:string[];email?:string;locationId?:string|null;divisionId?:string|null;districtId?:string|null;upazilaId?:string|null;policeStationId?:string|null;policeStationName?:string;municipalityId?:string|null;cityCorporationId?:string|null;unionOrAreaId?:string|null;wardId?:string|null;wardName?:string;localAreaName?:string;villageName?:string;stationName?:string;postOfficeName?:string;postOfficeCode?:string;detailedAddress?:string;profileImageUrl?:string;mapLat?:number|null;mapLng?:number|null}) =>
    requestJson<{user:UserAccount}>(`/api/admin/users/${userId}`,{method:'PATCH',body:JSON.stringify(body)}),

  adminArchiveUser: (userId:string, archived:boolean) =>
    requestJson<{user:UserAccount}>(`/api/admin/users/${userId}/archive`,{method:'POST',body:JSON.stringify({archived})}),

  adminSetUserRole: (userId: string, role: string) =>
    requestJson<{ user: UserAccount }>(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  adminCreateUser:(body:{fullName:string;phone:string;phoneNumbers?:string[];password:string;role:'customer'|'provider'|'shop_owner';profileImageUrl?:string;locationId?:string|null;divisionId?:string|null;districtId?:string|null;upazilaId?:string|null;policeStationId?:string|null;policeStationName?:string;municipalityId?:string|null;cityCorporationId?:string|null;unionOrAreaId?:string|null;wardId?:string|null;wardName?:string;localAreaName?:string;villageName?:string;stationName?:string;detailedAddress?:string;mapLat?:number|null;mapLng?:number|null})=>requestJson<{user:UserAccount}>('/api/admin/users',{method:'POST',body:JSON.stringify(body)}),

  adminCreateAdmin: (body: {
    fullName: string;
    phone: string;
    phoneNumbers?: string[];
    email?: string;
    password: string;
    role: 'admin' | 'super_admin';
    profileImageUrl?: string;
    locationId?:string|null; divisionId?:string|null; districtId?:string|null; upazilaId?:string|null; policeStationId?:string|null; policeStationName?:string; municipalityId?:string|null; cityCorporationId?:string|null; unionOrAreaId?:string|null; wardId?:string|null; wardName?:string; localAreaName?:string; villageName?:string; stationName?:string; detailedAddress?:string; mapLat?:number|null; mapLng?:number|null;
  }) =>
    requestJson<{ user: UserAccount }>('/api/admin/admins', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminResetUserPassword: (userId: string, tempPassword: string, requestId?: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ tempPassword, requestId }),
    }),

  adminCreateWorkerOrShop: (body: {
    entityKind: 'worker' | 'shop';
    displayName: string;
    ownerName?: string;
    phone: string;
    phoneNumbers?: string[];
    isPublicInstitution?: boolean;
    profileImageUrl?: string;
    mapLat?: number;
    mapLng?: number;
    mapLocationPrecision?: 'exact'|'area';
    bioBn?: string;
    initialPassword?: string;
    categoryIds: string[];
    skills?: string[];
    serviceMode: ServiceLocationType;
    locationId: string;
    divisionId?:string|null; districtId?:string|null; upazilaId?:string|null; policeStationId?:string|null; policeStationName?:string; municipalityId?:string|null; cityCorporationId?:string|null; unionOrAreaId?:string|null; wardId?:string|null; wardName?:string; localAreaName?:string; villageName?:string; stationName?:string;
    addressBn: string;
    baseRate: number;
    travelFeeBase: number;
    openingHours: string;
  }) =>
    requestJson<{ provider: ProviderProfile; deduplicated: boolean }>('/api/admin/workers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminUpdateProviderBranches: (id:string,body:{branches:NonNullable<ProviderProfile['branches']>;staffNames:string[]}) => requestJson<{provider:ProviderProfile}>(`/api/admin/branches/${id}`,{method:'PUT',body:JSON.stringify(body)}),
  adminUpdateProvider: (id:string,body:Partial<ProviderProfile> & {phone?:string;locationId?:string;mapLat?:number|null;mapLng?:number|null}) => requestJson<{provider:ProviderProfile}>(`/api/admin/workers/${id}`,{method:'PUT',body:JSON.stringify(body)}),
  adminMergeProviders: (body:{sourceProviderId:string;targetProviderId:string;confirmation:string}) => requestJson<{provider:ProviderProfile;mergedProviderId:string;transferredBookings:number;transferredReviews:number}>('/api/admin/workers/merge',{method:'POST',body:JSON.stringify(body)}),

  adminAssignProviderReviewer: (id: string, reviewerUserId: string | null) =>
    requestJson<{ provider: ProviderProfile }>(`/api/admin/workers/${id}/reviewer`, {
      method: 'POST', body: JSON.stringify({ reviewerUserId }),
    }),

  adminVerifyProvider: (id: string, verificationStatus: string, reason?: string) =>
    requestJson<{ provider: ProviderProfile }>(`/api/admin/workers/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ verificationStatus, reason }),
    }),

  adminCreateCategory: (body: Partial<ServiceCategory>) =>
    requestJson<{ category: ServiceCategory }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminUpdateCategory: (id: string, body: Partial<ServiceCategory>) =>
    requestJson<{ category: ServiceCategory }>(`/api/admin/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  adminArchiveCategory: (id: string) =>
    requestJson<{ category: ServiceCategory }>(`/api/admin/categories/${id}/archive`, {
      method: 'POST',
    }),

  adminCreateLocation: (body: {
    type: string;
    nameBn: string;
    nameEn: string;
    parentId?: string|null;
    aliases?: string|string[];
    code?: string;
    lat?: number|null;
    lng?: number|null;
    status?: 'active'|'inactive';
  }) =>
    requestJson<{ location: BangladeshLocation }>('/api/admin/locations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminUpdateLocation:(id:string,body:Partial<Pick<BangladeshLocation,'nameBn'|'nameEn'|'parentId'|'status'|'lat'|'lng'|'type'|'code'>> & {aliases?:string|string[]}) => requestJson<{location:BangladeshLocation}>(`/api/admin/locations/${id}`,{method:'PUT',body:JSON.stringify(body)}),

  adminAssignComplaint: (id: string, assignedTo: string) =>
    requestJson<{ ticket: ComplaintTicket }>(`/api/admin/complaints/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ assignedTo }),
    }),

  adminReplyComplaint: (id: string, message: string, status: string) =>
    requestJson<{ ticket: ComplaintTicket }>(`/api/admin/complaints/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message, status }),
    }),

  adminAuditLogs: () => requestJson<{ items: AuditLogEntry[] }>('/api/admin/audit-logs'),

  getPublicSiteConfig: () => requestJson<{ heroImageUrl: string; publicLandingImageUrl?: string; appHomeImageUrl?: string; creatorName?: string; creatorTitle?: string; creatorPhone?: string; creatorPhones?: string[]; creatorAddress?: string; creatorPhotoUrl?: string; appLogoUrl?: string }>('/api/public/site-config'),

  adminNotifications: () => requestJson<{ items: AdminNotification[]; unreadCount: number }>('/api/admin/notifications'),
  adminMarkNotificationsRead: (ids: string[]) => requestJson<{ok:boolean}>('/api/admin/notifications/read',{method:'POST',body:JSON.stringify({ids})}),
  adminAiStatus: () => requestJson<{keyConfigured:boolean;model:string;fallbackModel:string;enabled:boolean;dailyBudgetTokens:number;tokensUsedToday:number}>('/api/admin/ai/status'),
  adminAiTrainingEntries: () => requestJson<{items:AiTrainingEntry[]}>('/api/admin/ai/training'),
  adminCreateAiTrainingEntry: (body:Partial<AiTrainingEntry>) => requestJson<{entry:AiTrainingEntry}>('/api/admin/ai/training',{method:'POST',body:JSON.stringify(body)}),
  adminUpdateAiTrainingEntry: (id:string,body:Partial<AiTrainingEntry>) => requestJson<{entry:AiTrainingEntry}>(`/api/admin/ai/training/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify(body)}),
  adminDeleteAiTrainingEntry: (id:string) => requestJson<{ok:boolean}>('/api/admin/ai/training/'+encodeURIComponent(id),{method:'DELETE'}),
  adminCreateBackup: () => requestJson<{ok:boolean;backup:{revision:number;createdAt:string}}>('/api/admin/backups/create',{method:'POST'}),
  adminExportBackup: async () => {
    const headers = new Headers();
    if (accessTokenMemory) headers.set('Authorization', `Bearer ${accessTokenMemory}`);
    const response = await fetch('/api/admin/backups/export', { headers });
    if (!response.ok) { const data = await response.json().catch(()=>({})); throw new Error(data.error || 'Backup export failed.'); }
    return await response.blob();
  },
  adminRestoreBackup: (backup: unknown, confirmation: string) =>
    requestJson<{ ok: boolean; message: string }>('/api/admin/backups/restore', { method:'POST', body:JSON.stringify({backup,confirmation}) }),
  rescheduleBooking: (bookingId: string, scheduledDate: string, scheduledTime: string, note?: string) =>
    requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/reschedule`, { method:'POST', body:JSON.stringify({scheduledDate,scheduledTime,note}) }),

  adminUpdateSettings: (body: Partial<SystemConfig>) =>
    requestJson<{ systemConfig: SystemConfig }>('/api/admin/settings', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Scrollable Notice Board
  getNotices: (includeAll = false) =>
    requestJson<{ items: NoticeItem[] }>(`/api/notices${includeAll ? '?include_all=1' : ''}`),

  createNotice: (body: {
    titleBn: string;
    titleEn?: string;
    bodyBn?: string;
    bodyEn?: string;
    priority: NoticePriority;
    isActive?: boolean;
    pinned?: boolean;
  }) =>
    requestJson<{ notice: NoticeItem }>('/api/notices', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateNotice: (
    id: string,
    body: Partial<Pick<NoticeItem, 'titleBn' | 'titleEn' | 'bodyBn' | 'bodyEn' | 'priority' | 'isActive' | 'pinned'>>
  ) =>
    requestJson<{ notice: NoticeItem }>(`/api/notices/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteNotice: (id: string) =>
    requestJson<{ ok: boolean; deletedId: string }>(`/api/notices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};


