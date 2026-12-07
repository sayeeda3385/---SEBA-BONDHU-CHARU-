export type UserRole = 'customer' | 'provider' | 'shop_owner' | 'admin' | 'super_admin';

export type AccountStatus = 'active' | 'suspended' | 'pending_claim';
export type PhoneVerificationStatus = 'unverified' | 'admin_verified';
export type VerificationStatus = 'unverified' | 'pending_review' | 'verified' | 'rejected' | 'suspended';
export type WorkerSource =
  | 'admin_created'
  | 'self_registered'
  | 'shop_linked'
  | 'independent'
  | 'community_submitted';
export type ServiceLocationType = 'home' | 'shop' | 'both';

export type LocationType =
  | 'division'
  | 'district'
  | 'upazila'
  | 'police_station'
  | 'union'
  | 'municipality'
  | 'city_corporation'
  | 'ward'
  | 'village'
  | 'post_office';

export interface BangladeshLocation {
  id: string;
  type: LocationType;
  nameBn: string;
  nameEn: string;
  parentId: string | null;
  divisionId: string | null;
  districtId: string | null;
  upazilaId: string | null;
  aliases: string[];
  code: string;
  /** Null means this location has no supported coordinate. */
  lat: number | null;
  lng: number | null;
  coordinateSource?: string;
  coordinateStatus?: 'source_provided' | 'missing' | 'not_applicable';
  status: 'active' | 'inactive';
}

export interface LocationSearchResult {
  location: BangladeshLocation;
  parentContextBn: string;
  parentContextEn: string;
  typeLabelBn: string;
  typeLabelEn: string;
  displayBn: string;
  displayEn: string;
}

export type CustomFieldType =
  | 'text'
  | 'number'
  | 'dropdown'
  | 'multiselect'
  | 'checkbox'
  | 'date'
  | 'image'
  | 'document'
  | 'location';

export interface ServiceCustomField {
  id: string;
  fieldKey: string;
  labelBn: string;
  labelEn: string;
  fieldType: CustomFieldType;
  options?: string[];
  required: boolean;
}

export interface ServiceCategory {
  id: string;
  parentId: string | null;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  slug: string;
  icon: string;
  imageUrl?: string;
  markerColor: string;
  allowedServiceModes: ServiceLocationType[];
  mandatoryServiceMode?: ServiceLocationType | null;
  sortOrder: number;
  status: 'active' | 'inactive' | 'archived';
  customFields: ServiceCustomField[];
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  nameBn: string;
  nameEn: string;
  descriptionBn: string;
  descriptionEn: string;
  allowedServiceModes: ServiceLocationType[];
  mandatoryServiceMode?: ServiceLocationType | null;
  basePriceHint: number;
  status: 'active' | 'inactive' | 'archived';
}

export interface UserAccount {
  id: string;
  fullName: string;
  profileImageUrl?: string;
  phoneNormalized: string;
  /** Primary number first, followed by up to four optional contact numbers. */
  phoneNumbers?: string[];
  email?: string;
  role: UserRole;
  phoneVerificationStatus: PhoneVerificationStatus;
  accountStatus: AccountStatus;
  locationId: string | null;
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
  mapLat?: number | null;
  mapLng?: number | null;
  startingWage?: number | null;
  savedProviderIds?: string[];
  mustChangePassword?: boolean;
  archivedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderProfile {
  id: string;
  userId: string;
  submittedByUserId?: string;
  entityKind: 'worker' | 'shop';
  displayName: string;
  profileImageUrl?: string;
  shopName?: string;
  /** Name of the owner/contact person for shop profiles only. */
  ownerName?: string;
  shopType?: string;
  phoneNormalized: string;
  /** Government/public-service directory records may legitimately have no published phone. */
  isPublicInstitution?: boolean;
  /** Primary number first, followed by up to four optional contact numbers. */
  phoneNumbers?: string[];
  altPhone?: string;
  bioBn: string;
  bioEn: string;
  categoryIds: string[];
  skills: string[];
  experienceYears: number;
  serviceMode: ServiceLocationType;
  divisionId: string;
  districtId: string;
  upazilaId: string | null;
  policeStationId: string | null;
  policeStationName?: string;
  municipalityId?: string | null;
  cityCorporationId?: string | null;
  unionOrAreaId: string | null;
  wardId?: string | null;
  wardName?: string;
  localAreaName?: string;
  villageName?: string;
  stationName?: string;
  addressBn: string;
  addressEn: string;
  /** Null until a real location coordinate is known; never fabricate 0,0 or Dhaka coordinates. */
  lat: number | null;
  lng: number | null;
  mapLocationPrecision?: 'exact' | 'area';
  /** Provenance and display label for reviewed OSM-geocoded approximate map positions. */
  mapLocationSource?: 'OpenStreetMap Nominatim' | string;
  mapLocationLabel?: string;
  mapGeocodeDetail?: string;
  mapGeocodedAt?: string;
  serviceAreaIds: string[];
  maxTravelRadiusKm: number;
  travelFeeBase: number;
  travelFeePolicy: string;
  baseRate: number;
  quotationPolicy: string;
  openingHours: string;
  appointmentRequired: boolean;
  availableNow: boolean;
  workingDays: string[];
  verificationStatus: VerificationStatus;
  reviewAssignedToUserId?: string;
  reviewAssignedToName?: string;
  reviewAssignedAt?: string;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  /** Potential old community profile matched by an unverified phone; never auto-link. */
  possibleDuplicateProviderId?: string;
  profileClaimReviewStatus?: 'pending_manual_review' | 'approved' | 'rejected';
  /** Human-readable reason shown to the original submitter when a review is rejected. */
  reviewReason?: string;
  source: WorkerSource;
  ratingAvg: number;
  reviewCount: number;
  completedJobs: number;
  branches?: {
    id: string;
    name: string;
    address: string;
    locationId: string;
    openingHours: string;
    lat: number | null;
    lng: number | null;
  }[];
  staffNames?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProviderCandidate {
  id: string;
  displayName: string;
  entityKind: 'worker' | 'shop';
  phone?: string;
  categoryLabel: string;
  categoryIds?: string[];
  reviewPlacement?: string;
  duplicateOfProviderId?: string;
  /** Provider profile ID created when this candidate has already been published. */
  publishedProviderId?: string;
  address: string;
  lat: number | null;
  lng: number | null;
  coordinateAccuracy: 'gps' | 'area' | 'unknown';
  source: string;
  sourceUrl?: string;
  status: 'pending_review' | 'approved' | 'rejected';
  notes: string;
  createdAt: string;
}

export type BookingStatus =
  | 'draft'
  | 'pending_provider_response'
  | 'quotation_sent'
  | 'accepted'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'rejected'
  | 'disputed';

export interface Quotation {
  id: string;
  items?: QuotationLineItem[];
  bookingId: string;
  labour: number;
  materials: number;
  travelFee: number;
  discount: number;
  total: number;
  validityHours: number;
  terms: string;
  status: 'sent' | 'accepted' | 'rejected' | 'superseded';
  createdAt: string;
}

export interface QuotationLineItem {
  id: string;
  /** New structured fields are present on newly issued quotations. */
  description?: string;
  quantity?: number;
  unit?: string;
  unitPrice?: number;
  lineTotal?: number;
  /** Legacy display fields remain required for backward-compatible persisted data. */
  label: string;
  amount: number;
}

export interface BookingStatusHistoryEntry {
  oldStatus: BookingStatus | null;
  newStatus: BookingStatus;
  actorId: string;
  actorName: string;
  note: string;
  timestamp: string;
}

export interface Booking {
  id: string;
  customerId: string;
  customerName: string;
  providerId: string;
  providerName: string;
  categoryId: string;
  serviceMode: 'home' | 'shop';
  requestedLocationId: string | null;
  requestedAddress: string;
  requestedLat?: number;
  requestedLng?: number;
  landmark?: string;
  selectedBranchId?: string;
  scheduledDate: string;
  scheduledTime: string;
  description: string;
  customFieldValues: Record<string, string | boolean | string[]>;
  travelFeeEstimate: number;
  status: BookingStatus;
  quotation: Quotation | null;
  /** Immutable previous revisions, newest first. */
  quotationHistory?: Quotation[];
  statusHistory: BookingStatusHistoryEntry[];
  reviewSubmitted?: boolean;
  locationSharing?: { enabled: boolean; consentAt?: string; stoppedAt?: string; lat?: number; lng?: number; accuracy?: number; updatedAt?: string; stale?: boolean };
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  providerId: string;
  rating: number;
  comment: string;
  moderationStatus: 'approved' | 'hidden';
  createdAt: string;
}

export interface ConversationMessage {
  id: string;
  bookingId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: string;
}

export interface ComplaintTicket {
  id: string;
  ticketNo: string;
  customerName: string;
  phoneNormalized: string;
  bookingId?: string;
  customerUserId?: string;
  providerUserId?: string;
  providerName?: string;
  completionConfirmedByUserIds?: string[];
  workCompletedAt?: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved' | 'escalated';
  assignedTo?: string;
  assignedToName?: string;
  replies: {
    actorName: string;
    actorId?: string;
    actorRole?: UserRole;
    message: string;
    timestamp: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entity: string;
  entityId: string;
  summary: string;
  timestamp: string;
}

export interface PasswordResetRequest {
  id: string;
  userId: string;
  phoneNormalized: string;
  fullName: string;
  reason: string;
  status: 'pending' | 'approved' | 'completed' | 'rejected';
  createdAt: string;
}

export interface AdminNotification {
  id: string;
  type: 'booking' | 'message' | 'complaint' | 'review';
  title: string;
  body: string;
  createdAt: string;
  entityId: string;
  read: boolean;
}

export interface AiTrainingEntry {
  id: string;
  topic: string;
  question: string;
  answer: string;
  keywords: string[];
  status: 'draft' | 'published' | 'disabled';
  createdAt: string;
  updatedAt: string;
  createdByUserId: string;
  createdByName: string;
}

export interface SystemConfig {
  aiEnabled: boolean;
  aiDailyBudgetTokens: number;
  aiTokensUsedToday: number;
  aiUsageDate?: string;
  /** Creator-managed knowledge entries used to ground Charu AI replies. */
  aiTrainingEntries?: AiTrainingEntry[];
  contactSharingPolicy: 'after_acceptance' | 'always_masked' | 'public_provider';
  maxComplaintPerHour: number;
  cancellationPolicyNote: string;
  /** Legacy shared hero image retained for older clients. */
  heroImageUrl?: string;
  publicLandingImageUrl?: string;
  appHomeImageUrl?: string;
  creatorName?: string;
  creatorTitle?: string;
  creatorPhone?: string;
  creatorPhones?: string[];
  creatorAddress?: string;
  creatorPhotoUrl?: string;
  appLogoUrl?: string;
  moduleEnabled?: Record<string, boolean>;
  roleModulePermissions?: Partial<Record<UserRole, string[]>>;
  adminNotificationReadIds?: string[];
  adminNotificationReadIdsByUser?: Record<string, string[]>;
}

export type NoticePriority = 'normal' | 'important' | 'urgent';

export interface NoticeItem {
  id: string;
  titleBn: string;
  titleEn?: string;
  bodyBn: string;
  bodyEn?: string;
  priority: NoticePriority;
  isActive: boolean;
  pinned: boolean;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookingTrendPoint {
  date: string;
  label: string;
  totalBookings: number;
  completedBookings: number;
  revenueEstimate: number;
}

export interface TopCategoryStat {
  categoryId: string;
  nameBn: string;
  nameEn: string;
  bookingsCount: number;
  completedCount: number;
  providersCount: number;
  completedJobs: number;
  revenueEstimate: number;
}

export interface UserGrowthPoint {
  date: string;
  label: string;
  newUsers: number;
  cumulativeUsers: number;
  customersJoined: number;
  providersJoined: number;
}

export interface AdminAnalyticsSummary {
  totalBookings30d: number;
  completedBookings30d: number;
  completionRatePct: number;
  newUsers30d: number;
  totalUsers: number;
  activeCategoriesCount: number;
  topCategoryNameBn: string | null;
  totalRevenueEstimate30d: number;
}

export interface AdminAnalyticsData {
  windowDays: 30;
  generatedAt: string;
  summary: AdminAnalyticsSummary;
  bookingTrends: BookingTrendPoint[];
  topCategories: TopCategoryStat[];
  userGrowth: UserGrowthPoint[];
}
