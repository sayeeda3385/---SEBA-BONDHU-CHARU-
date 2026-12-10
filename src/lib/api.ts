import type {
  AdminAnalyticsData,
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
  QuotationLineItem,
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

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401 && allowRetry && refreshTokenMemory && sessionIdMemory) {
    const refreshRes = await fetch('/api/auth/refresh', {
      method: 'POST',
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
    phone: string;
    mobileNumbers?: string[];
    password: string;
    confirmPassword: string;
    role: string;
    locationId?: string | null;
    acceptedTerms: boolean;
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

  updateMe: (body: { fullName?: string; email?: string; locationId?: string | null; mobileNumbers?: string[] }) =>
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
    mobileNumbers?: string[];
    email?: string;
    password: string;
    confirmPassword: string;
    setupCode?: string;
  }) =>
    requestJson<{ user: UserAccount; accessToken: string; refreshToken: string; sessionId: string }>(
      '/api/auth/setup-creator',
      { method: 'POST', body: JSON.stringify(body) }
    ),

  generateRecoveryCodes: (body: { currentPassword: string }) =>
    requestJson<{ ok: boolean; codes: string[]; warning: string }>('/api/auth/recovery-codes/generate', {
      method: 'POST', body: JSON.stringify(body),
    }),

  recoveryCodesStatus: () =>
    requestJson<{ unusedCount: number }>('/api/auth/recovery-codes/status'),

  resetPasswordWithRecoveryCode: (body: { phone: string; code: string; newPassword: string }) =>
    requestJson<{ ok: boolean; message: string }>('/api/auth/password-reset/by-code', {
      method: 'POST', body: JSON.stringify(body),
    }),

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
  searchLocations: (q: string, type?: string, filters?: { types?: string[]; districtId?: string; upazilaId?: string; parentId?: string }) => {
    const params = new URLSearchParams({ q });
    if (type) params.set('type', type);
    if (filters?.types?.length) params.set('types', filters.types.join(','));
    if (filters?.districtId) params.set('district_id', filters.districtId);
    if (filters?.upazilaId) params.set('upazila_id', filters.upazilaId);
    if (filters?.parentId) params.set('parent_id', filters.parentId);
    return requestJson<{ results: LocationSearchResult[] }>(`/api/locations/search?${params.toString()}`);
  },

  getLocationsHierarchy: () =>
    requestJson<{ items: LocationSearchResult[] }>('/api/locations/hierarchy'),

  getLocationChildren: async (parentId: string | null, types: string[]) => {
    const response = await requestJson<{ items: LocationSearchResult[] }>('/api/locations/hierarchy');
    return {
      items: response.items.filter((item) =>
        item.location.parentId === parentId &&
        (types.length === 0 || types.includes(item.location.type))
      ),
    };
  },

  // Categories & Services
  getCategories: (includeAll = false) =>
    requestJson<{ items: ServiceCategory[] }>(`/api/categories${includeAll ? '?include_all=1' : ''}`),

  getServices: (categoryId?: string) =>
    requestJson<{ items: ServiceItem[] }>(
      `/api/services${categoryId ? `?category_id=${encodeURIComponent(categoryId)}` : ''}`
    ),

  // Discovery

  getRoadDistances: (origin: { lat: number; lng: number }, destinations: { lat: number; lng: number }[]) =>
    requestJson<{ distancesKm: (number | null)[]; source: string; profile: string }>('/api/routes/distances', {
      method: 'POST',
      body: JSON.stringify({ origin, destinations }),
    }),

  searchProviders: (params: {
    q?: string;
    categoryId?: string;
    locationId?: string;
    serviceMode?: ServiceLocationType | 'all';
    verifiedOnly?: boolean;
    availableNow?: boolean;
    entityKind?: string;
    radiusKm?: number;
    lat?: number;
    lng?: number;
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.categoryId) qs.set('category_id', params.categoryId);
    if (params.locationId) qs.set('location_id', params.locationId);
    if (params.serviceMode && params.serviceMode !== 'all') qs.set('service_mode', params.serviceMode);
    if (params.verifiedOnly) qs.set('verified_only', '1');
    if (params.availableNow) qs.set('available_now', '1');
    if (params.entityKind) qs.set('entity_kind', params.entityKind);
    if (params.radiusKm) qs.set('radius_km', String(params.radiusKm));
    if (params.lat !== undefined) qs.set('lat', String(params.lat));
    if (params.lng !== undefined) qs.set('lng', String(params.lng));
    if (params.limit !== undefined) qs.set('limit', String(params.limit));
    if (params.offset !== undefined) qs.set('offset', String(params.offset));
    return requestJson<{ items: (ProviderProfile & { distanceKm: number | null })[]; totals?: { providers: number; shops: number }; hasMore?: boolean; nextOffset?: number; matchingCount?: number }>(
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
    phone: string;
    categoryIds: string[];
    serviceMode: ServiceLocationType;
    locationId?: string;
    addressBn: string;
    lat?: number;
    lng?: number;
    baseRate: number;
    travelFeeBase: number;
    openingHours: string;
    bioBn?: string;
    skills?: string[];
    profileImageUrl?: string;
  }) =>
    requestJson<{ provider: ProviderProfile }>('/api/providers/community', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateProvider: (
    id: string,
    body: Partial<ProviderProfile> & { phone?: string; locationId?: string; lat?: number; lng?: number; additionalPhones?: string[] }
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
    landmark?: string;
    selectedBranchId?: string;
    scheduledDate: string;
    scheduledTime: string;
    description: string;
    customFieldValues: Record<string, string | boolean | string[]>;
  }) => requestJson<{ booking: Booking }>('/api/bookings', { method: 'POST', body: JSON.stringify(body) }),

  sendQuotation: (
    bookingId: string,
    body: { labour: number; materials: number; travelFee: number; discount: number; terms: string; lineItems: QuotationLineItem[]; expectedVersion: number }
  ) =>
    requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/quotation`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateBookingStatus: (bookingId: string, status: BookingStatus, expectedVersion: number, note?: string) =>
    requestJson<{ booking: Booking }>(`/api/bookings/${bookingId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, note, expectedVersion }),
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

  adminUpdateUser: (userId: string, body: { fullName: string; phone: string; mobileNumbers?: string[]; email?: string; locationId?: string | null }) =>
    requestJson<{ user: UserAccount }>(`/api/admin/users/${encodeURIComponent(userId)}/profile`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  adminProviderCandidates: () =>
    requestJson<{ items: ProviderCandidate[]; summary?: { total: number; pending: number; approved: number; rejected: number; matchedExistingProfiles: number } }>('/api/admin/provider-candidates'),

  adminReviewProviderCandidate: (id: string, status: ProviderCandidate['status'], notes?: string, assignedReviewerId?: string) =>
    requestJson<{ item: ProviderCandidate }>(`/api/admin/provider-candidates/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes, assignedReviewerId }),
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

  adminSetUserRole: (userId: string, role: string) =>
    requestJson<{ user: UserAccount }>(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  adminCreateUser:(body:{fullName:string;phone:string;password:string;role:'customer'|'provider'|'shop_owner'})=>requestJson<{user:UserAccount}>('/api/admin/users',{method:'POST',body:JSON.stringify(body)}),

  adminCreateAdmin: (body: {
    fullName: string;
    phone: string;
    mobileNumbers?: string[];
    email?: string;
    password: string;
    role: 'admin' | 'super_admin';
    locationId?: string;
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
    phone: string;
    initialPassword?: string;
    additionalPhones?: string[];
    profileImageUrl?: string;
    skills?: string[];
    bioBn?: string;
    categoryIds: string[];
    serviceMode: ServiceLocationType;
    locationId?: string;
    addressBn: string;
    lat?: number;
    lng?: number;
    baseRate: number;
    travelFeeBase: number;
    openingHours: string;
  }) =>
    requestJson<{ provider: ProviderProfile; deduplicated: boolean }>('/api/admin/workers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminUpdateProvider: (id:string,body:Partial<ProviderProfile> & {phone?:string;locationId?:string}) => requestJson<{provider:ProviderProfile}>(`/api/admin/workers/${id}`,{method:'PUT',body:JSON.stringify(body)}),

  adminVerifyProvider: (id: string, verificationStatus: string) =>
    requestJson<{ provider: ProviderProfile }>(`/api/admin/workers/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ verificationStatus }),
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
    parentId?: string;
    aliases?: string;
  }) =>
    requestJson<{ location: BangladeshLocation }>('/api/admin/locations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminUpdateLocation:(id:string,body:Partial<Pick<BangladeshLocation,'nameBn'|'nameEn'|'parentId'|'status'|'lat'|'lng'>> & {aliases?:string|string[]}) => requestJson<{location:BangladeshLocation}>(`/api/admin/locations/${id}`,{method:'PUT',body:JSON.stringify(body)}),

  adminReplyComplaint: (id: string, message: string, status: string) =>
    requestJson<{ ticket: ComplaintTicket }>(`/api/admin/complaints/${id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message, status }),
    }),

  adminAuditLogs: () => requestJson<{ items: AuditLogEntry[] }>('/api/admin/audit-logs'),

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

