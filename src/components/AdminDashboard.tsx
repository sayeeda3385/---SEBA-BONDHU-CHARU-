import { Archive, Camera, CheckCircle2, Copy, Edit3, FolderPlus, Globe, ImagePlus, MapPin, Megaphone, Pin, RotateCcw, Save, Shield, Star, Trash2, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import type {
  AuditLogEntry,
  AdminNotification,
  AiTrainingEntry,
  Booking,
  ConversationMessage,
  ComplaintTicket,
  LocationSearchResult,
  NoticeItem,
  NoticePriority,
  PasswordResetRequest,
  ProviderProfile,
  ProviderCandidate,
  Review,
  ServiceCategory,
  ServiceCustomField,
  ServiceLocationType,
  SystemConfig,
  UserAccount,
} from '../lib/types';
import { AdminAnalyticsSection } from './AdminAnalyticsSection';
import { PhonebookContactButton } from './PhonebookContactButton';
import { RegistrationLocationSelector, type RegistrationAddressParts } from './RegistrationLocationSelector';
import { ProfileImagePicker } from './ProfileImagePicker';
import { PrivateNotesWorkspace } from './PrivateNotesWorkspace';
import { CategoryImage } from './CategoryImage';
import { UnifiedRegistrationFields } from './UnifiedRegistrationFields';
import { AccountLocationFields } from './AccountLocationFields';


declare global {
  interface Window {
    L?: any;
  }
}


export type AdminSection =
  | 'overview'
  | 'analytics'
  | 'bookings'
  | 'inbox'
  | 'branches'
  | 'modules'
  | 'notifications'
  | 'backup'
  | 'ai'
  | 'creator'
  | 'notices'
  | 'categories'
  | 'providers'
  | 'provider-candidates'
  | 'reviewInbox'
  | 'reviews'
  | 'locations'
  | 'users'
  | 'complaints'
  | 'audit'
  | 'publish'
  | 'password-recovery'
  | 'private-notes';

interface AdminDashboardProps {
  currentUser: UserAccount | null;
  categories: ServiceCategory[];
  providers: ProviderProfile[];
  initialSection?: AdminSection;
  onRefreshCatalog: () => void;
  onNoticesUpdated?: () => void;
}

function HeroBannerImagePicker({
  value,
  onSave,
  onReset,
  title = 'ছবি পরিবর্তন',
  description = 'মোবাইলের ফাইল ম্যানেজার / গ্যালারি থেকে ছবি নিন অথবা ক্যামেরা দিয়ে তুলুন।',
  saveLabel = 'ছবি সংরক্ষণ করুন',
  resetLabel = 'ডিফল্ট ছবি ফিরিয়ে আনুন',
  previewAlt = 'নতুন ছবির প্রিভিউ',
  preserveTransparency = false,
}: {
  value: string;
  preserveTransparency?: boolean;
  onSave: (image: string) => Promise<void>;
  onReset: () => Promise<void>;
  title?: string;
  description?: string;
  saveLabel?: string;
  resetLabel?: string;
  previewAlt?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(value);
  }, [value]);

  async function prepareImage(file?: File) {
    setError('');
    if (!file) return;
    const imageMime = file.type.startsWith('image/');
    const imageExtension = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
    if (!imageMime && !imageExtension) {
      setError('শুধু JPG, PNG, WEBP অথবা HEIC ছবি নির্বাচন করুন।');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('মূল ছবির সাইজ সর্বোচ্চ ১২ MB হতে পারবে।');
      return;
    }
    try {
      const source = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('ছবি পড়া যায়নি। আবার চেষ্টা করুন।'));
        reader.readAsDataURL(file);
      });
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('ছবিটি খোলা যায়নি। অন্য ছবি নির্বাচন করুন।'));
        img.src = source;
      });
      let scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      let compressed = '';
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('ছবি প্রস্তুত করা যায়নি।');
        if (!preserveTransparency) {
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        compressed = preserveTransparency
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', Math.max(0.58, 0.86 - attempt * 0.055));
        if (compressed.length <= 1_750_000) break;
        scale *= 0.82;
      }
      if (!compressed || compressed.length > 1_750_000) {
        throw new Error('ছবিটি যথেষ্ট ছোট করা যায়নি। ছোট সাইজের ছবি ব্যবহার করুন।');
      }
      setDraft(compressed);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি প্রস্তুত করা যায়নি।');
    }
  }

  async function saveImage() {
    if (!draft || draft === value || busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ছবি সংরক্ষণ হয়নি।');
    } finally {
      setBusy(false);
    }
  }

  async function resetImage() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onReset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ডিফল্ট ছবি ফেরানো যায়নি।');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-t border-[#1E4A3A] pt-4 space-y-3">
      <div>
        <div className="text-sm font-semibold text-[#F1F7F4]">{title}</div>
        <p className="mt-1 text-[11px] text-[#9CC0B1]">{description}</p>
      </div>
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[#235643] bg-[#081D16] aspect-[16/6]">
        {draft ? (
          <img src={draft} alt={previewAlt} className="h-full w-full object-contain" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-[#9CC0B1]">ডিফল্ট হোমপেজ ছবি ব্যবহার হচ্ছে</div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-[#1E4A3A] px-3 py-2.5 text-xs font-bold text-emerald-100 disabled:opacity-50">
          <ImagePlus className="h-4 w-4" /> ফাইল ম্যানেজার / গ্যালারি থেকে নিন
        </button>
        <button type="button" onClick={() => cameraInputRef.current?.click()} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-[#2B6B51] bg-[#102D22] px-3 py-2.5 text-xs font-bold text-[#C7DFD4] disabled:opacity-50">
          <Camera className="h-4 w-4" /> ক্যামেরা দিয়ে ছবি তুলুন
        </button>
        <input ref={fileInputRef} type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif" className="absolute w-px h-px opacity-0 overflow-hidden" onChange={(e) => { void prepareImage(e.target.files?.[0]); e.currentTarget.value = ''; }} />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="absolute w-px h-px opacity-0 overflow-hidden" onChange={(e) => { void prepareImage(e.target.files?.[0]); e.currentTarget.value = ''; }} />
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void saveImage()} disabled={busy || !draft || draft === value} className="inline-flex items-center gap-2 rounded-lg bg-emerald-400 px-4 py-2.5 text-xs font-extrabold text-[#05241B] disabled:cursor-not-allowed disabled:opacity-40">
          <Save className="h-4 w-4" /> {busy ? 'সংরক্ষণ হচ্ছে...' : saveLabel}
        </button>
        <button type="button" onClick={() => void resetImage()} disabled={busy || !value} className="inline-flex items-center gap-2 rounded-lg border border-[#235643] px-3 py-2.5 text-xs text-[#9CC0B1] disabled:opacity-40">
          <RotateCcw className="h-4 w-4" /> {resetLabel}
        </button>
      </div>
      <p className="text-[10px] text-[#8BB3A3]">JPG / PNG / WEBP / HEIC · মূল ছবি সর্বোচ্চ ১২ MB · আপলোডের আগে স্বয়ংক্রিয়ভাবে ১৬০০px ব্যানার হিসেবে ছোট হবে।</p>
      {error && <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-2 text-xs text-rose-200">{error}</p>}
    </div>
  );
}

export function AdminDashboard({
  currentUser,
  categories,
  providers,
  initialSection = 'overview',
  onRefreshCatalog,
  onNoticesUpdated,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>(initialSection);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [adminBookings, setAdminBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [inboxBookingId, setInboxBookingId] = useState('');
  const [inboxMessages, setInboxMessages] = useState<ConversationMessage[]>([]);
  const [inboxMessageDraft, setInboxMessageDraft] = useState('');
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxSending, setInboxSending] = useState(false);
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);
  const [aiStatus, setAiStatus] = useState<{keyConfigured:boolean;model:string;fallbackModel:string;enabled:boolean;dailyBudgetTokens:number;tokensUsedToday:number}|null>(null);
  const [aiTrainingEntries, setAiTrainingEntries] = useState<AiTrainingEntry[]>([]);
  const [aiTrainingEditingId, setAiTrainingEditingId] = useState('');
  const [aiTrainingTopic, setAiTrainingTopic] = useState('');
  const [aiTrainingQuestion, setAiTrainingQuestion] = useState('');
  const [aiTrainingAnswer, setAiTrainingAnswer] = useState('');
  const [aiTrainingKeywords, setAiTrainingKeywords] = useState('');
  const [aiTrainingStatus, setAiTrainingStatus] = useState<'draft'|'published'|'disabled'>('draft');
  const [aiTrainingBusy, setAiTrainingBusy] = useState(false);
  const [aiTestQuestion, setAiTestQuestion] = useState('');
  const [aiTestReply, setAiTestReply] = useState('');
  const [backupFile, setBackupFile] = useState<File|null>(null);
  const [restoreConfirmation, setRestoreConfirmation] = useState('');
  const [restoreBusy, setRestoreBusy] = useState(false);
  const [branchEditorProviderId, setBranchEditorProviderId] = useState('');
  const [branchDraft, setBranchDraft] = useState({id:'',name:'',address:'',locationId:'',openingHours:'',lat:'',lng:''});
  const [staffNamesDraft, setStaffNamesDraft] = useState('');
  const [sysConfig, setSysConfig] = useState<SystemConfig | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [allProviders, setAllProviders] = useState<ProviderProfile[]>([]);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [pendingReviewProviders, setPendingReviewProviders] = useState<ProviderProfile[]>([]);
  const [pendingReviewTotal, setPendingReviewTotal] = useState(0);
  const [pendingReviewLoading, setPendingReviewLoading] = useState(false);
  const [pendingReviewError, setPendingReviewError] = useState('');
  const [resetReqs, setResetReqs] = useState<PasswordResetRequest[]>([]);
  const [locations, setLocations] = useState<LocationSearchResult[]>([]);
  const [complaints, setComplaints] = useState<ComplaintTicket[]>([]);
  const [reviewsList, setReviewsList] = useState<(Review & { providerName?: string })[]>([]);
  const [providerCandidates, setProviderCandidates] = useState<ProviderCandidate[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // New Category Builder Form
  const [catNameBn, setCatNameBn] = useState('');
  const [catNameEn, setCatNameEn] = useState('');
  const [catImageUrl, setCatImageUrl] = useState('');
  const [catModes, setCatModes] = useState<ServiceLocationType[]>(['home', 'shop', 'both']);
  const [catMandatory, setCatMandatory] = useState<string>('');
  const [cfLabelBn, setCfLabelBn] = useState('');
  const [cfType, setCfType] = useState<'text' | 'number' | 'dropdown' | 'checkbox'>('text');
  const [customFields, setCustomFields] = useState<ServiceCustomField[]>([]);
  const [categoryEditDraft, setCategoryEditDraft] = useState<ServiceCategory | null>(null);
  const [categoryEditFieldsJson, setCategoryEditFieldsJson] = useState('[]');

  // New Worker/Shop Form
  const [wrkKind, setWrkKind] = useState<'worker' | 'shop'>('worker');
  const [wrkName, setWrkName] = useState('');
  const [wrkOwnerName, setWrkOwnerName] = useState('');
  const [wrkPhone, setWrkPhone] = useState('');
  const [wrkExtraPhonesText, setWrkExtraPhonesText] = useState('');
  const [wrkMode, setWrkMode] = useState<ServiceLocationType>('both');
  const [wrkCatId, setWrkCatId] = useState(categories[0]?.id || 'cat-electric');
  const [wrkSelectedLocation, setWrkSelectedLocation] = useState<LocationSearchResult | null>(null);
  const [wrkAddressParts,setWrkAddressParts]=useState<RegistrationAddressParts>({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});
  const [wrkRate, setWrkRate] = useState('');
  const [wrkTravel, setWrkTravel] = useState('100');
  const [wrkAddr, setWrkAddr] = useState('');
  const [wrkSkills, setWrkSkills] = useState('');
  const [wrkProfileImage, setWrkProfileImage] = useState('');
  const [wrkBio, setWrkBio] = useState('');
  const [wrkOpeningHours, setWrkOpeningHours] = useState('সকাল ৯:০০ – রাত ৯:০০');
  const [wrkPublicInstitution, setWrkPublicInstitution] = useState(false);
  const [wrkGps, setWrkGps] = useState<{lat:number;lng:number;precision:'exact'|'area'}|null>(null);
  const [newUserProfileImage, setNewUserProfileImage] = useState('');
  const [admProfileImage, setAdmProfileImage] = useState('');

  // New Location Form
  const [locType, setLocType] = useState('police_station');
  const [locNameBn, setLocNameBn] = useState('');
  const [locNameEn, setLocNameEn] = useState('');
  const [locParentId, setLocParentId] = useState('dist-ctg');
  const [locParentSearch, setLocParentSearch] = useState('');
  const [locAliases, setLocAliases] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [adminDirectorySearch, setAdminDirectorySearch] = useState('');
  const adminSearchMatches = (...values: unknown[]) => { const query=adminDirectorySearch.trim().toLocaleLowerCase(); return !query || values.some(value=>String(value??'').toLocaleLowerCase().includes(query)); };
  const [editingLocationId,setEditingLocationId]=useState<string|null>(null);
  const [locCode,setLocCode]=useState('');
  const [locLat,setLocLat]=useState('');
  const [locLng,setLocLng]=useState('');
  const [locStatus,setLocStatus]=useState<'active'|'inactive'>('active');
  const [editUserProfileImage,setEditUserProfileImage]=useState('');
  const [catImageFileName, setCatImageFileName] = useState('');

  // Password Reset temp pw
  const [tempPwMap, setTempPwMap] = useState<Record<string, string>>({});

  // Create Admin/Creator Form (super_admin)
  const [admName, setAdmName] = useState('');
  const [admPhone, setAdmPhone] = useState('');
  const [admExtraPhonesText, setAdmExtraPhonesText] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admPassword, setAdmPassword] = useState('');
  const [admRole, setAdmRole] = useState<'admin' | 'super_admin'>('admin');
  const [newUserName,setNewUserName]=useState('');const [newUserPhone,setNewUserPhone]=useState('');const [newUserExtraPhonesText,setNewUserExtraPhonesText]=useState('');const [newUserPassword,setNewUserPassword]=useState('');const [newUserRole,setNewUserRole]=useState<'customer'|'provider'|'shop_owner'>('customer');
  const [editingUser,setEditingUser]=useState<UserAccount|null>(null);
  const [editingProvider,setEditingProvider]=useState<ProviderProfile|null>(null);
  const [mergeSourceId,setMergeSourceId]=useState('');
  const [mergeTargetId,setMergeTargetId]=useState('');
  const [mergeConfirmation,setMergeConfirmation]=useState('');
  const [mergeBusy,setMergeBusy]=useState(false);
  const [providerDraft,setProviderDraft]=useState({displayName:'',ownerName:'',phone:'',altPhone:'',phoneNumbersText:'',isPublicInstitution:false,addressBn:'',addressEn:'',baseRate:'',travelFeeBase:'0',serviceMode:'home' as ServiceLocationType,categoryIds:'',locationId:'',bioBn:'',bioEn:'',experienceYears:'0',skills:'',openingHours:'',availableNow:true,maxTravelRadiusKm:'0',profileImageUrl:'',travelFeePolicy:'',quotationPolicy:'',appointmentRequired:false,workingDays:'',branches:'[]',staffNames:'',mapLat:'',mapLng:'',mapLocationPrecision:'area' as 'exact'|'area'});
  const [providerBranchRows,setProviderBranchRows]=useState<Array<{id:string;name:string;address:string;locationId:string;openingHours:string;lat:string;lng:string}>>([]);
  const [providerSelectedLocation,setProviderSelectedLocation]=useState<LocationSearchResult|null>(null);
  const [providerAddressParts,setProviderAddressParts]=useState<RegistrationAddressParts>({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});
  const [providerPostOffice,setProviderPostOffice]=useState({name:'',code:''});
  const [geocodeCandidates,setGeocodeCandidates]=useState<Array<{lat:number;lng:number;displayName:string;importance:number}>>([]);
  const [geocodeBusy,setGeocodeBusy]=useState(false);
  const [geocodeQuery,setGeocodeQuery]=useState('');
  const [mapPickerOpen,setMapPickerOpen]=useState(false);
  const [mapPickerReady,setMapPickerReady]=useState(false);
  const [mapPickerError,setMapPickerError]=useState('');
  const mapPickerElementRef=useRef<HTMLDivElement|null>(null);
  const mapPickerInstanceRef=useRef<any>(null);
  const mapPickerMarkerRef=useRef<any>(null);
  const [mapPickerPoint,setMapPickerPoint]=useState<{lat:number;lng:number}|null>(null);
  const [mapPickerTouched,setMapPickerTouched]=useState(false);


  const [editUserName,setEditUserName]=useState(''); const [editUserPhone,setEditUserPhone]=useState(''); const [editUserExtraPhonesText,setEditUserExtraPhonesText]=useState(''); const [editUserEmail,setEditUserEmail]=useState('');
  const [editUserVillage,setEditUserVillage]=useState(''); const [editUserPostOffice,setEditUserPostOffice]=useState(''); const [editUserPostCode,setEditUserPostCode]=useState(''); const [editUserAddress,setEditUserAddress]=useState('');
  const [editUserParts,setEditUserParts]=useState<RegistrationAddressParts>({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});
  const [editUserGps,setEditUserGps]=useState<{lat:number;lng:number}|null>(null);
  const [editUserLocationId,setEditUserLocationId]=useState<string>('');
  const [newAccountLocationId,setNewAccountLocationId]=useState('');
  const [newAccountSelectedLocation,setNewAccountSelectedLocation]=useState<LocationSearchResult|null>(null);
  const [newAccountParts,setNewAccountParts]=useState<RegistrationAddressParts>({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});
  const [newAccountGps,setNewAccountGps]=useState<{lat:number;lng:number}|null>(null);
  const [newAccountDetailedAddress,setNewAccountDetailedAddress]=useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Notice Board CRUD state
  const [noticesList, setNoticesList] = useState<NoticeItem[]>([]);
  const [ntcEditingId, setNtcEditingId] = useState<string | null>(null);
  const [ntcTitleBn, setNtcTitleBn] = useState('');
  const [ntcTitleEn, setNtcTitleEn] = useState('');
  const [ntcBodyBn, setNtcBodyBn] = useState('');
  const [ntcPriority, setNtcPriority] = useState<NoticePriority>('normal');
  const [ntcPinned, setNtcPinned] = useState(false);
  const [ntcActive, setNtcActive] = useState(true);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  async function loadInboxMessages(bookingId: string) {
    if (!bookingId) { setInboxMessages([]); return; }
    setInboxLoading(true);
    try { const result = await api.getMessages(bookingId); setInboxMessages(result.items || []); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'বার্তা লোড করা যায়নি।'); }
    finally { setInboxLoading(false); }
  }

  async function handleInboxSend() {
    const message = inboxMessageDraft.trim();
    if (!inboxBookingId || !message || inboxSending) return;
    setInboxSending(true);
    try { const result = await api.sendMessage(inboxBookingId, message); setInboxMessages(current => [...current, result.message]); setInboxMessageDraft(''); setNotice('বার্তা পাঠানো হয়েছে।'); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'বার্তা পাঠানো যায়নি।'); }
    finally { setInboxSending(false); }
  }

  async function loadAdminNotifications() {
    try { const result = await api.adminNotifications(); setAdminNotifications(result.items || []); setNotificationUnreadCount(result.unreadCount || 0); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'নোটিফিকেশন লোড করা যায়নি।'); }
  }

  async function loadAiStatus() {
    try { setAiStatus(await api.adminAiStatus()); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'AI অবস্থা লোড করা যায়নি।'); }
  }
  async function loadAiTraining() {
    try { const result = await api.adminAiTrainingEntries(); setAiTrainingEntries(result.items || []); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'AI Training তালিকা লোড করা যায়নি।'); }
  }
  function resetAiTrainingForm() {
    setAiTrainingEditingId(''); setAiTrainingTopic(''); setAiTrainingQuestion('');
    setAiTrainingAnswer(''); setAiTrainingKeywords(''); setAiTrainingStatus('draft');
  }
  async function saveAiTrainingEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser || currentUser.role !== 'super_admin' || aiTrainingBusy) return;
    if (!aiTrainingTopic.trim() || !aiTrainingQuestion.trim() || !aiTrainingAnswer.trim()) { setError('বিষয়, নমুনা প্রশ্ন এবং নির্ভুল উত্তর লিখুন।'); return; }
    setAiTrainingBusy(true); setError(''); setNotice('');
    const body = { topic:aiTrainingTopic.trim(), question:aiTrainingQuestion.trim(), answer:aiTrainingAnswer.trim(), keywords:aiTrainingKeywords.split(',').map(x=>x.trim()).filter(Boolean), status:aiTrainingStatus };
    try {
      if (aiTrainingEditingId) await api.adminUpdateAiTrainingEntry(aiTrainingEditingId, body);
      else await api.adminCreateAiTrainingEntry(body);
      resetAiTrainingForm(); await loadAiTraining();
      setNotice('AI Training তথ্য সংরক্ষিত হয়েছে। Published থাকলে চারু AI পরবর্তী প্রশ্ন থেকে এটি ব্যবহার করবে।');
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'AI Training সংরক্ষণ হয়নি।'); }
    finally { setAiTrainingBusy(false); }
  }
  async function testCharuAiTraining() {
    if (!aiTestQuestion.trim()) return;
    setAiTestReply('উত্তর তৈরি হচ্ছে…');
    try { const result = await api.aiChat(aiTestQuestion.trim(), []); setAiTestReply(result.reply || 'কোনো উত্তর পাওয়া যায়নি।'); }
    catch (err: unknown) { setAiTestReply(err instanceof Error ? err.message : 'পরীক্ষা করা যায়নি।'); }
  }

  async function markNotificationsRead() {
    const ids = adminNotifications.filter(item=>!item.read).map(item=>item.id);
    if (!ids.length) return;
    try { await api.adminMarkNotificationsRead(ids); setAdminNotifications(items=>items.map(item=>({...item,read:true}))); setNotificationUnreadCount(0); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'নোটিফিকেশন আপডেট হয়নি।'); }
  }

  async function openAdminNotification(item: AdminNotification) {
    if (!item.read) {
      try {
        await api.adminMarkNotificationsRead([item.id]);
        setAdminNotifications(items => items.map(entry => entry.id === item.id ? { ...entry, read: true } : entry));
        setNotificationUnreadCount(count => Math.max(0, count - 1));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'নোটিফিকেশন পড়া হিসেবে চিহ্নিত হয়নি।');
      }
    }
    if (item.type === 'booking' || item.type === 'message') {
      setInboxBookingId(item.entityId);
      setSection('inbox');
    } else if (item.type === 'complaint') {
      setSection('complaints');
    } else {
      setSection('reviews');
    }
  }

  async function loadAdminBookings() {
    setBookingsLoading(true);
    try { const result = await api.getBookings(); const items = result.items || []; setAdminBookings(items); setInboxBookingId(current => current || items[0]?.id || ''); }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'বুকিং তালিকা লোড করা যায়নি।'); }
    finally { setBookingsLoading(false); }
  }

  async function loadPendingReviewProviders() {
    setPendingReviewLoading(true);
    setPendingReviewError('');
    try {
      const pending = await api.adminPendingProviders();
      setPendingReviewProviders(pending.items || []);
      setPendingReviewTotal(Number.isFinite(pending.totalPending) ? pending.totalPending : (pending.items || []).length);
    } catch (err: unknown) {
      setPendingReviewError(err instanceof Error ? err.message : 'অপেক্ষমাণ তালিকা লোড করা যায়নি।');
    } finally {
      setPendingReviewLoading(false);
    }
  }

  async function handleProviderReviewDecision(provider: ProviderProfile, status: 'verified' | 'rejected') {
    setError('');
    setPendingReviewError('');
    let reason: string | undefined;
    if (status === 'rejected') {
      const entered = window.prompt(`প্রোফাইল প্রত্যাখ্যানের কারণ লিখুন: ${provider.displayName}`, 'প্রয়োজনীয় তথ্য/যাচাই সম্পূর্ণ নয়।');
      if (entered === null) return;
      reason = entered.trim();
      if (!reason) {
        setPendingReviewError('প্রত্যাখ্যানের কারণ লিখতে হবে।');
        return;
      }
    }
    try {
      await api.adminVerifyProvider(provider.id, status, reason);
      setNotice(status === 'verified' ? 'প্রোফাইল যাচাই করে প্রকাশ করা হয়েছে।' : 'প্রোফাইল প্রত্যাখ্যান করা হয়েছে।');
      await loadPendingReviewProviders();
      onRefreshCatalog();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'রিভিউ সিদ্ধান্ত সংরক্ষণ করা যায়নি।';
      setError(message);
      setPendingReviewError(message);
    }
  }

  async function loadAdminData() {
    void loadPendingReviewProviders();
    try {
      setDirectoryLoading(true);
      const [ov, usr, catalog, locs, cmp, aud, ntc, rev, candidates] = await Promise.all([
        api.adminOverview(),
        api.adminUsers(),
        api.adminProviderCatalog(),
        api.getLocationsHierarchy(true),
        api.getComplaints(),
        api.adminAuditLogs(),
        api.getNotices(true),
        api.adminReviews(),
        api.adminProviderCandidates(),
      ]);
      setStats(ov.stats);
      setSysConfig(ov.systemConfig);
      setUsers(usr.items);
      setAllProviders(catalog.items);
      setResetReqs(usr.passwordResetRequests);
      setLocations(locs.items);
      setComplaints(cmp.items);
      setAuditLogs(aud.items);
      setNoticesList(ntc.items);
      setReviewsList(rev.items);
      setProviderCandidates(candidates.items);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'অ্যাডমিন ডেটা লোড হয়নি।');
    } finally {
      setDirectoryLoading(false);
    }
  }

  useEffect(() => {
    if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin')) {
      loadAdminData();
    }
  }, [currentUser]);

  useEffect(() => {
    if ((section === 'bookings' || section === 'inbox') && currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin')) void loadAdminBookings();
  }, [section, currentUser]);

  useEffect(() => {
    if (section === 'inbox' && inboxBookingId) void loadInboxMessages(inboxBookingId);
    if (section === 'notifications') void loadAdminNotifications();
    if (section === 'ai') { void loadAiStatus(); void loadAiTraining(); }
  }, [section, inboxBookingId]);

  useEffect(() => {
    if (section === 'reviewInbox' && currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin')) {
      void loadPendingReviewProviders();
    }
  }, [section, currentUser]);

  if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'super_admin')) {
    return (
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-10 text-center space-y-2">
        <Shield className="w-8 h-8 text-amber-400 mx-auto" />
        <h2 className="text-lg font-bold text-[#F1F7F4]">অ্যাডমিন কন্ট্রোল প্যানেল</h2>
        <p className="text-sm text-[#A7C4B8]">এই অংশে প্রবেশের জন্য অ্যাডমিন অনুমতি প্রয়োজন।</p>
      </div>
    );
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.adminCreateCategory({
        nameBn: catNameBn,
        nameEn: catNameEn,
        imageUrl: catImageUrl,
        allowedServiceModes: catModes,
        mandatoryServiceMode: (catMandatory || null) as ServiceLocationType | null,
        customFields,
      });
      setCatNameBn('');
      setCatNameEn('');
      setCatImageUrl('');
      setCustomFields([]);
      setNotice('নতুন ক্যাটাগরি সফলভাবে তৈরি হয়েছে এবং কাস্টমার অ্যাপে যুক্ত হয়েছে।');
      onRefreshCatalog();
      loadAdminData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ক্যাটাগরি তৈরি ব্যর্থ।');
    }
  }

  function handleEditCategory(cat: ServiceCategory) {
    setCategoryEditDraft({ ...cat, allowedServiceModes: Array.isArray(cat.allowedServiceModes) ? [...cat.allowedServiceModes] : [], customFields: Array.isArray(cat.customFields) ? [...cat.customFields] : [] });
    setCategoryEditFieldsJson(JSON.stringify(cat.customFields || [], null, 2));
    setError('');
    setNotice('');
  }

  function cancelCategoryEdit() {
    setCategoryEditDraft(null);
    setCategoryEditFieldsJson('[]');
    setError('');
  }

  async function saveCategoryEdit() {
    if (!categoryEditDraft) return;
    const draft = categoryEditDraft;
    let fields: ServiceCustomField[];
    try {
      const parsed = JSON.parse(categoryEditFieldsJson || '[]');
      if (!Array.isArray(parsed)) throw new Error('Custom fields must be an array');
      fields = parsed as ServiceCustomField[];
    } catch {
      setError('Custom Fields JSON সঠিক নয়। একটি বৈধ JSON array দিন।');
      return;
    }
    const modes = draft.allowedServiceModes.filter((mode) => ['home', 'shop', 'both'].includes(mode));
    if (!draft.nameBn.trim() || !draft.nameEn.trim() || !modes.length) {
      setError('বাংলা ও ইংরেজি নাম এবং কমপক্ষে একটি অনুমোদিত সেবা মোড আবশ্যক।');
      return;
    }
    setError('');
    setNotice('');
    try {
      await api.adminUpdateCategory(draft.id, {
        nameBn: draft.nameBn.trim(),
        nameEn: draft.nameEn.trim(),
        descriptionBn: draft.descriptionBn || '',
        descriptionEn: draft.descriptionEn || '',
        markerColor: draft.markerColor || '#C2410C',
        imageUrl: draft.imageUrl || undefined,
        allowedServiceModes: modes,
        mandatoryServiceMode: (draft.mandatoryServiceMode || null) as ServiceLocationType | null,
        sortOrder: Number(draft.sortOrder) || 0,
        slug: draft.slug,
        icon: draft.icon,
        parentId: draft.parentId || null,
        customFields: fields,
        status: draft.status,
      });
      setCategoryEditDraft(null);
      setNotice('ক্যাটাগরির তথ্য সফলভাবে সংরক্ষণ হয়েছে।');
      onRefreshCatalog();
      loadAdminData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ক্যাটাগরি সংরক্ষণ ব্যর্থ।');
    }
  }

  async function handleToggleCategoryStatus(cat: ServiceCategory) {
    const nextStatus: ServiceCategory['status'] = cat.status === 'active' ? 'inactive' : 'active';
    setError('');
    try {
      await api.adminUpdateCategory(cat.id, { status: nextStatus });
      setNotice(nextStatus === 'active' ? 'ক্যাটাগরি সক্রিয় করা হয়েছে।' : 'ক্যাটাগরি নিষ্ক্রিয় করা হয়েছে।');
      onRefreshCatalog();
      loadAdminData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ক্যাটাগরির অবস্থা পরিবর্তন করা যায়নি।');
    }
  }

  async function handleCategoryImageUpload(cat:ServiceCategory,file:File){
    if(!file.type.startsWith('image/')&&!/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name)){setError('শুধু ছবি ফাইল নির্বাচন করুন।');return;}
    if(file.size>1400*1024){setError('ছবির সর্বোচ্চ সাইজ ১.৪ MB।');return;}
    const reader=new FileReader();
    reader.onload=async()=>{try{await api.adminUpdateCategory(cat.id,{imageUrl:String(reader.result)});setNotice('ক্যাটাগরির ছবি আপলোড হয়েছে।');onRefreshCatalog();loadAdminData();}catch(err:unknown){setError(err instanceof Error?err.message:'ছবি আপলোড ব্যর্থ।');}};
    reader.readAsDataURL(file);
  }

  async function handleArchiveCategory(id: string) {
    setError('');
    try {
      await api.adminArchiveCategory(id);
      setNotice('ক্যাটাগরি স্ট্যাটাস নিরাপদভাবে হালনাগাদ হয়েছে।');
      onRefreshCatalog();
      loadAdminData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'হালনাগাদ ব্যর্থ।');
    }
  }

  async function handleMergeProviderProfiles(){
    setError('');setNotice('');
    const sourceId=mergeSourceId.trim(),targetId=mergeTargetId.trim();
    if(!sourceId||!targetId||sourceId===targetId){setError('উৎস ও মূল Provider ID আলাদা করে লিখুন।');return;}
    if(mergeConfirmation.trim()!==`MERGE ${sourceId} INTO ${targetId}`){setError('নিরাপত্তার জন্য নির্দিষ্ট Merge Confirmation হুবহু লিখুন।');return;}
    const source=providers.find(p=>p.id===sourceId),target=providers.find(p=>p.id===targetId);
    if(!source||!target){setError('দেওয়া Provider ID তালিকায় পাওয়া যায়নি।');return;}
    if(source.phoneNormalized!==target.phoneNormalized){setError('দুটি প্রোফাইলের মোবাইল নম্বর এক নয়। ভিন্ন নম্বর merge করা যাবে না।');return;}
    if(!window.confirm(`নিশ্চিত করুন: ${source.displayName} (${source.id}) এর বুকিং/রিভিউ/অ্যাকাউন্ট ইতিহাস ${target.displayName} (${target.id})-এ স্থানান্তর হবে। উৎস ID আর আলাদা প্রোফাইল হিসেবে থাকবে না। চালিয়ে যাবেন?`))return;
    setMergeBusy(true);
    try{const result=await api.adminMergeProviders({sourceProviderId:sourceId,targetProviderId:targetId,confirmation:mergeConfirmation.trim()});setNotice(`প্রোফাইল একত্র হয়েছে। মূল ID: ${result.provider.id} · বুকিং: ${result.transferredBookings} · রিভিউ: ${result.transferredReviews}`);setMergeSourceId('');setMergeTargetId('');setMergeConfirmation('');await loadAdminData();onRefreshCatalog();}
    catch(err){setError(err instanceof Error?err.message:'প্রোফাইল একত্র করা যায়নি।');}
    finally{setMergeBusy(false);}
  }

  function handleEditProvider(p:ProviderProfile){
    setEditingProvider(p);
    setProviderBranchRows((p.branches||[]).map(branch=>({...branch,lat:String(branch.lat??''),lng:String(branch.lng??'')})));
    const selectedId=p.wardId||p.unionOrAreaId||p.municipalityId||p.cityCorporationId||p.policeStationId||p.upazilaId||p.districtId||p.serviceAreaIds?.find(id=>locations.some(item=>item.location.id===id&&item.location.type!=='post_office'))||'';
    setProviderSelectedLocation(locations.find(item=>item.location.id===selectedId)||null);
    setProviderAddressParts({divisionId:p.divisionId||'',districtId:p.districtId||'',upazilaId:p.upazilaId||'',policeStationId:p.policeStationId||'',policeStationName:p.policeStationName||'',municipalityId:p.municipalityId||'',cityCorporationId:p.cityCorporationId||'',unionOrAreaId:p.unionOrAreaId||'',wardId:p.wardId||'',wardName:p.wardName||'',localAreaName:p.localAreaName||'',villageName:p.villageName||'',stationName:p.stationName||''});
    setProviderPostOffice({name:'',code:''});
    const savedPhones=p.phoneNumbers?.length?p.phoneNumbers:[p.phoneNormalized,...(p.altPhone?[p.altPhone]:[])];
    const savedAltPhone=p.altPhone||savedPhones[1]||'';
    setProviderDraft({displayName:p.displayName||'',ownerName:p.ownerName||'',phone:p.phoneNormalized||'',altPhone:savedAltPhone,phoneNumbersText:savedPhones.filter((value,index)=>index>0&&value!==savedAltPhone).join('\n'),isPublicInstitution:p.isPublicInstitution===true,addressBn:p.addressBn||'',addressEn:p.addressEn||'',baseRate:p.baseRate?String(p.baseRate):'',travelFeeBase:String(p.travelFeeBase??0),serviceMode:p.serviceMode||'home',categoryIds:(p.categoryIds||[]).join(','),locationId:selectedId,bioBn:p.bioBn||'',bioEn:p.bioEn||'',experienceYears:String(p.experienceYears??0),skills:(p.skills||[]).join(', '),openingHours:p.openingHours||'',availableNow:!!p.availableNow,maxTravelRadiusKm:String(p.maxTravelRadiusKm??0),profileImageUrl:p.profileImageUrl||'',travelFeePolicy:p.travelFeePolicy||'',quotationPolicy:p.quotationPolicy||'',appointmentRequired:!!p.appointmentRequired,workingDays:(p.workingDays||[]).join(', '),branches:'[]',staffNames:(p.staffNames||[]).join(', '),mapLat:typeof p.lat==='number'?String(p.lat):'',mapLng:typeof p.lng==='number'?String(p.lng):'',mapLocationPrecision:p.mapLocationPrecision||'area'});
  }
  async function handleFindProviderMapLocation(){
    setError('');setNotice('');setGeocodeCandidates([]);
    const parts=[
      providerAddressParts.villageName,
      providerAddressParts.localAreaName,
      providerAddressParts.wardName,
      providerAddressParts.policeStationName,
      providerSelectedLocation?.displayBn,
    ].map(x=>(x||'').trim()).filter(Boolean);
    const query=[...new Set(parts)].join(', ');
    if(!query){setError('আগে গ্রাম/এলাকা ও প্রশাসনিক ঠিকানা নির্বাচন করুন।');return;}
    setGeocodeQuery(query);setGeocodeBusy(true);
    try{
      const result=await api.geocodeAddress(query);
      setGeocodeCandidates(result.items||[]);
      if(!(result.items||[]).length)setNotice('এই ঠিকানার নির্ভরযোগ্য ফল পাওয়া যায়নি। মানচিত্রে যাচাই ছাড়া GPS সংরক্ষণ করবেন না।');
    }catch(err){setError(err instanceof Error?err.message:'ঠিকানা খোঁজা যায়নি।');}
    finally{setGeocodeBusy(false);}
  }
  function handleChooseGeocodeCandidate(item:{lat:number;lng:number;displayName:string;importance:number}){
    setProviderDraft(d=>({...d,mapLat:String(item.lat),mapLng:String(item.lng),mapLocationPrecision:'area'}));
    setNotice('সম্ভাব্য অবস্থান বসানো হয়েছে। এটি এলাকার আনুমানিক ফল—প্রকৃত দোকান/বাড়ির অবস্থান মানচিত্রে যাচাই করে তারপর সংরক্ষণ করুন।');
  }

  useEffect(()=>{
    if(!mapPickerOpen||!mapPickerElementRef.current)return;
    let cancelled=false;
    const setup=()=>{
      if(cancelled||!window.L||!mapPickerElementRef.current)return;
      const L=window.L;
      if(mapPickerInstanceRef.current){mapPickerInstanceRef.current.remove();mapPickerInstanceRef.current=null;}
      const initialLat=mapPickerPoint?.lat??(Number(providerDraft.mapLat)||22.3);
      const initialLng=mapPickerPoint?.lng??(Number(providerDraft.mapLng)||91.8);
      const map=L.map(mapPickerElementRef.current,{scrollWheelZoom:true,zoomControl:true,maxZoom:22}).setView([initialLat,initialLng],mapPickerPoint||providerDraft.mapLat?16:11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:22,maxNativeZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(map);
      const marker=L.marker([initialLat,initialLng],{draggable:true}).addTo(map);
      const update=(point:any)=>{setMapPickerPoint({lat:Number(point.lat.toFixed(7)),lng:Number(point.lng.toFixed(7))});setMapPickerTouched(true);};
      map.on('click',(event:any)=>{marker.setLatLng(event.latlng);update(event.latlng);});
      marker.on('dragend',()=>update(marker.getLatLng()));
      mapPickerInstanceRef.current=map;mapPickerMarkerRef.current=marker;
      setMapPickerPoint({lat:Number(initialLat.toFixed(7)),lng:Number(initialLng.toFixed(7))});
      setMapPickerReady(true);setMapPickerError('');
      setTimeout(()=>map.invalidateSize(),120);
    };
    const load=()=>{
      if(window.L){setup();return;}
      const existing=document.querySelector('script[data-seba-leaflet]');
      const onReady=()=>setup();
      if(existing){existing.addEventListener('load',onReady,{once:true});return;}
      if(!document.querySelector('link[data-seba-leaflet]')){
        const css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';css.dataset.sebaLeaflet='1';document.head.appendChild(css);
      }
      const script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.async=true;script.dataset.sebaLeaflet='1';script.onload=onReady;script.onerror=()=>setMapPickerError('ম্যাপ লোড হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।');document.body.appendChild(script);
    };
    load();
    return()=>{cancelled=true;if(mapPickerInstanceRef.current){mapPickerInstanceRef.current.remove();mapPickerInstanceRef.current=null;}setMapPickerReady(false);};
  },[mapPickerOpen]);
  function confirmMapPickerPoint(){
    if(!mapPickerPoint||!mapPickerTouched)return;
    setProviderDraft(d=>({...d,mapLat:String(mapPickerPoint.lat),mapLng:String(mapPickerPoint.lng),mapLocationPrecision:'exact'}));
    setMapPickerOpen(false);
    setNotice('ম্যাপ থেকে আপনার নির্বাচিত GPS বসানো হয়েছে। পিনটি বাড়ি/দোকানের সঠিক স্থানে আছে কি না নিশ্চিত করে তথ্য সংরক্ষণ করুন।');
  }
  async function handleSaveProviderEdit(e:React.FormEvent){
    e.preventDefault(); if(!editingProvider)return;
    setError('');setNotice('');
    if(!providerDraft.displayName.trim()||(!providerDraft.phone.trim()&&!providerDraft.isPublicInstitution)){setError('নাম এবং মোবাইল নম্বর দিন; সরকারি/জনসেবা প্রতিষ্ঠান হলে নম্বর প্রকাশ না করার বিকল্প নির্বাচন করুন।');return;}
    const branches:ProviderProfile['branches']=providerBranchRows.filter(item=>item.name.trim()&&item.address.trim()&&item.locationId).map(item=>({id:item.id||`br-${crypto.randomUUID().slice(0,8)}`,name:item.name.trim(),address:item.address.trim(),locationId:item.locationId,openingHours:item.openingHours.trim(),lat:item.lat.trim()&&Number.isFinite(Number(item.lat))?Number(item.lat):null,lng:item.lng.trim()&&Number.isFinite(Number(item.lng))?Number(item.lng):null}));
    const categoryIds=providerDraft.categoryIds.split(',').map(x=>x.trim()).filter(Boolean);
    if(!categoryIds.length){setError('কমপক্ষে একটি ক্যাটাগরি নির্বাচন করুন।');return;}
    try{
      await api.adminUpdateProvider(editingProvider.id,{
        entityKind:editingProvider.entityKind,displayName:providerDraft.displayName.trim(),ownerName:editingProvider.entityKind==='shop'?providerDraft.ownerName.trim():'',phone:providerDraft.phone.trim(),isPublicInstitution:providerDraft.isPublicInstitution,altPhone:providerDraft.altPhone.trim(),phoneNumbers:[providerDraft.phone.trim(),providerDraft.altPhone.trim(),...providerDraft.phoneNumbersText.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)].filter(Boolean).slice(0,5),
        categoryIds,serviceMode:providerDraft.serviceMode,addressBn:[providerDraft.addressBn,providerPostOffice.name.trim()?`পোস্ট অফিস: ${providerPostOffice.name.trim()}`:'',providerPostOffice.code.trim()?`পোস্ট কোড: ${providerPostOffice.code.trim()}`:''].filter(Boolean).join(' · '),addressEn:providerDraft.addressEn,
        divisionId:providerAddressParts.divisionId,districtId:providerAddressParts.districtId,upazilaId:providerAddressParts.upazilaId||null,policeStationId:providerAddressParts.policeStationId||null,policeStationName:providerAddressParts.policeStationName,
        municipalityId:providerAddressParts.municipalityId||null,cityCorporationId:providerAddressParts.cityCorporationId||null,unionOrAreaId:providerAddressParts.unionOrAreaId||null,wardId:providerAddressParts.wardId||null,wardName:providerAddressParts.wardName,localAreaName:providerAddressParts.localAreaName,villageName:providerAddressParts.villageName,stationName:providerAddressParts.stationName,
        locationId:providerSelectedLocation?.location.id||providerDraft.locationId||undefined,
        mapLat:providerDraft.mapLat.trim()===''?null:Number(providerDraft.mapLat),mapLng:providerDraft.mapLng.trim()===''?null:Number(providerDraft.mapLng),mapLocationPrecision:providerDraft.mapLocationPrecision,
        baseRate:Math.max(0,Number(providerDraft.baseRate)||0),travelFeeBase:Math.max(0,Number(providerDraft.travelFeeBase)||0),maxTravelRadiusKm:Math.max(0,Number(providerDraft.maxTravelRadiusKm)||0),
        bioBn:providerDraft.bioBn,bioEn:providerDraft.bioEn,profileImageUrl:providerDraft.profileImageUrl,experienceYears:Math.max(0,Number(providerDraft.experienceYears)||0),
        skills:providerDraft.skills.split(',').map(x=>x.trim()).filter(Boolean),openingHours:providerDraft.openingHours,availableNow:providerDraft.availableNow,
        travelFeePolicy:providerDraft.travelFeePolicy,quotationPolicy:providerDraft.quotationPolicy,appointmentRequired:providerDraft.appointmentRequired,
        workingDays:providerDraft.workingDays.split(',').map(x=>x.trim()).filter(Boolean),branches,staffNames:providerDraft.staffNames.split(',').map(x=>x.trim()).filter(Boolean),
      });
      setNotice('কর্মী/দোকানের সম্পূর্ণ তথ্য সফলভাবে সংশোধন হয়েছে।');setEditingProvider(null);await loadAdminData();onRefreshCatalog();
    }catch(err){setError(err instanceof Error?err.message:'তথ্য সংশোধন ব্যর্থ হয়েছে।');}
  }

  async function handleAssignProviderReviewer(provider: ProviderProfile, reviewerUserId: string) {
    setError('');
    try {
      await api.adminAssignProviderReviewer(provider.id, reviewerUserId || null);
      setNotice(reviewerUserId ? 'রিভিউ দায়িত্ব সফলভাবে বরাদ্দ হয়েছে।' : 'রিভিউ দায়িত্ব প্রত্যাহার করা হয়েছে।');
      await loadAdminData();
      onRefreshCatalog();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'রিভিউয়ার বরাদ্দ করা যায়নি।');
    }
  }

  async function handleCreateWorker(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (wrkKind === 'shop' && wrkOwnerName.trim().length < 2) { setError('প্রতিষ্ঠান / দোকানের মালিকের নাম লিখুন।'); return; }
    if (!wrkSelectedLocation) { setError('বিভাগ থেকে গ্রাম পর্যন্ত ঠিকানা নির্বাচন করুন।'); return; }
    if (!wrkAddr.trim()) { setError('বিস্তারিত ঠিকানা লিখুন।'); return; }
    try {
      const fullAddress = [wrkSelectedLocation.displayBn, wrkAddressParts.policeStationName ? `থানা: ${wrkAddressParts.policeStationName}` : '', wrkAddressParts.villageName ? `গ্রাম/এলাকা: ${wrkAddressParts.villageName}` : '', wrkAddressParts.localAreaName ? `পাড়া/মহল্লা: ${wrkAddressParts.localAreaName}` : '', wrkAddressParts.wardName ? `ওয়ার্ড: ${wrkAddressParts.wardName}` : '', wrkAddressParts.stationName ? `স্টেশন/বাজার: ${wrkAddressParts.stationName}` : '', wrkAddr.trim()].filter(Boolean).join(' · ');
      const res = await api.adminCreateWorkerOrShop({
        entityKind: wrkKind,
        displayName: wrkName,
        ownerName: wrkKind === 'shop' ? wrkOwnerName.trim() : undefined,
        phone: wrkPhone,
        mapLat: wrkGps?.lat,
        mapLng: wrkGps?.lng,
        mapLocationPrecision: wrkGps?.precision,
        phoneNumbers: [wrkPhone.trim(), ...wrkExtraPhonesText.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)].slice(0,5),
        profileImageUrl: wrkProfileImage || undefined,
        categoryIds: [wrkCatId],
        serviceMode: wrkMode,
        locationId: wrkSelectedLocation.location.id,
        ...wrkAddressParts,
        addressBn: fullAddress,
        baseRate: wrkRate.trim() ? Number(wrkRate) : 0,
        skills: wrkSkills.split(',').map((item) => item.trim()).filter(Boolean),
        travelFeeBase: wrkMode === 'shop' ? 0 : Number(wrkTravel) || 100,
        openingHours: wrkOpeningHours,
        bioBn: wrkBio,
      });
      setWrkName('');
      setWrkOwnerName('');
      setWrkPhone('');
      setWrkExtraPhonesText('');
      setWrkProfileImage('');
      setWrkBio('');
      setWrkOpeningHours('সকাল ৯:০০ – রাত ৯:০০');
      setWrkPublicInstitution(false);
      setWrkGps(null);
      setWrkAddr('');
      setWrkSelectedLocation(null);
      setWrkAddressParts({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',cityCorporationId:'',unionOrAreaId:'',municipalityId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});
      setWrkRate('');
      setWrkSkills('');
      setNotice(
        res.deduplicated
          ? 'বিদ্যমান মোবাইল নম্বরের সাথে নতুন প্রোফাইল যুক্ত (Deduplicate) হয়েছে!'
          : 'নতুন কর্মী/দোকান তৈরি ও যাচাই করা হয়েছে।'
      );
      onRefreshCatalog();
      loadAdminData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'তৈরি করা যায়নি।');
    }
  }

  function handleEditLocation(item:LocationSearchResult){
    const loc=item.location;
    setEditingLocationId(loc.id);setLocType(loc.type);setLocNameBn(loc.nameBn);setLocNameEn(loc.nameEn);
    setLocCode(loc.code||'');setLocParentId(loc.parentId||'');setLocParentSearch('');
    const rawLocationAliases: unknown = loc.aliases;
    const locationAliases = Array.isArray(rawLocationAliases) ? rawLocationAliases.filter((value): value is string => typeof value === 'string') : typeof rawLocationAliases === 'string' ? rawLocationAliases.split(',').map((value: string) => value.trim()).filter(Boolean) : [];
    setLocAliases(locationAliases.join(', '));setLocLat(loc.lat==null?'':String(loc.lat));setLocLng(loc.lng==null?'':String(loc.lng));
    setLocStatus(loc.status==='inactive'?'inactive':'active');
    setNotice('লোকেশনের সব তথ্য সম্পাদনার জন্য ফর্মে লোড হয়েছে।');
  }
  function resetLocationForm(){
    setEditingLocationId(null);setLocType('police_station');setLocNameBn('');setLocNameEn('');
    setLocCode('');setLocParentId('dist-ctg');setLocParentSearch('');setLocAliases('');
    setLocLat('');setLocLng('');setLocStatus('active');
  }
  async function handleAddLocation(e: React.FormEvent) {
    e.preventDefault();setError('');setNotice('');
    const hasLat=locLat.trim()!=='';const hasLng=locLng.trim()!=='';
    if(hasLat!==hasLng){setError('Latitude ও Longitude দুটোই দিতে হবে, অথবা দুটোই ফাঁকা রাখতে হবে।');return;}
    const lat=hasLat?Number(locLat):null,lng=hasLng?Number(locLng):null;
    if(hasLat&&(!Number.isFinite(lat)||!Number.isFinite(lng)||lat!<20.5||lat!>26.8||lng!<88||lng!>93)){setError('বাংলাদেশের সঠিক Latitude ও Longitude দিন।');return;}
    const body={type:locType as any,nameBn:locNameBn.trim(),nameEn:locNameEn.trim(),parentId:locParentId||null,aliases:locAliases,code:locCode.trim(),lat,lng,status:locStatus};
    try{
      if(editingLocationId){await api.adminUpdateLocation(editingLocationId,body);setNotice('লোকেশনের নাম, ধরন, প্যারেন্ট, কোড, Alias, GPS ও Status আপডেট হয়েছে।');}
      else{await api.adminCreateLocation(body);setNotice('নতুন লোকেশন সফলভাবে যুক্ত হয়েছে।');}
      resetLocationForm();await loadAdminData();onRefreshCatalog();
    }catch(err:unknown){setError(err instanceof Error?err.message:'লোকেশন সংরক্ষণ করা যায়নি।');}
  }

  const inputClass =
    'w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:border-emerald-400';

  const adminModules = [
    ['overview', 'ওভারভিউ ও সেটিংস', 'সিস্টেমের সারাংশ ও নিয়ন্ত্রণ', '▦'],
    ['analytics', 'অ্যানালিটিক্স', 'ব্যবহার, বুকিং ও কার্যক্রম বিশ্লেষণ', '▥'],
    ['bookings', 'বুকিং ও কোটেশন', 'বুকিং, কোটেশন ও কাজের অগ্রগতি পর্যবেক্ষণ', '▣'],
    ['inbox', 'যোগাযোগ ইনবক্স', 'বুকিংভিত্তিক গ্রাহক ও সেবাদাতার বার্তা', '✉'],
    ['branches', 'শাখা ও সার্ভিস টিম', 'প্রতিষ্ঠানের শাখা, ঠিকানা ও কর্মী তালিকা', '⌂'],
    ['modules', 'মডিউল ও অনুমতি', 'ফিচার চালু/বন্ধ ও Admin ভূমিকা অনুযায়ী অনুমতি', '⚙'],
    ['notifications', 'নোটিফিকেশন সেন্টার', 'বুকিং, বার্তা, অভিযোগ ও রিভিউ আপডেট', '♧'],
    ['backup', 'Backup & Restore', 'ডেটাবেস ব্যাকআপ ডাউনলোড ও নিরাপদ পুনরুদ্ধার', '⬇'],
    ['ai', 'AI Management', 'Gemini অবস্থা, ব্যবহার ও দৈনিক সীমা', '✧'],
    ['creator', 'Creator Access', 'ক্রিয়েটরের ছবি, অ্যাপ লোগো ও যোগাযোগের তথ্য', '✦'],
    ['notices', 'নোটিশ বোর্ড', 'নোটিশ তৈরি, সম্পাদনা ও প্রকাশ', '◉'],
    ['categories', 'ক্যাটাগরি বিল্ডার', 'সেবা ক্যাটাগরি ও ছবি ব্যবস্থাপনা', '▤'],
    ['providers', 'কর্মী ও প্রতিষ্ঠান', 'প্রোফাইল, তথ্য ও যাচাই ব্যবস্থাপনা', '♙'],
    ['provider-candidates', 'নতুন প্রতিষ্ঠান খোঁজ', 'বাইরের এলাকায় পাওয়া নতুন সেবা প্রতিষ্ঠান', '⌕'],
    ['reviewInbox', 'পেন্ডিং রিভিউ ইনবক্স', 'নতুন কর্মী ও প্রতিষ্ঠানের অনুমোদন', '✓'],
    ['reviews', 'রিভিউ মডারেশন', 'গ্রাহকের রেটিং ও মতামত', '☆'],
    ['locations', 'লোকেশন ব্যবস্থাপনা', 'বিভাগ থেকে গ্রাম পর্যন্ত লোকেশন', '⌖'],
    ['users', 'ইউজার ও অ্যাডমিন', 'অ্যাকাউন্ট, ভূমিকা ও অনুমতি', '♧'],
    ...(currentUser.role === 'super_admin' ? [['password-recovery', `পাসওয়ার্ড রিকভারি ইনবক্স (${resetReqs.filter((r) => r.status === 'pending').length})`, 'পাসওয়ার্ড সহায়তার অনুরোধ দেখুন', '🔑'] as const] : []),
    ['complaints', 'অভিযোগ নিষ্পত্তি', 'অভিযোগ ও বিরোধ পর্যালোচনা', '⚑'],
    ['audit', 'অডিট লগ', 'সিস্টেমের কার্যক্রমের ইতিহাস', '≡'],
    ['publish', 'পাবলিশ ও শেয়ার', 'প্রিভিউ ও প্রকাশনার তথ্য', '↗'],
    ...(currentUser.role === 'super_admin' ? [['private-notes', 'আমার ব্যক্তিগত নোট', 'শুধু আপনার জন্য এনক্রিপ্ট করা নোট', '🔒'] as const] : []),
  ] as const;

  return (
    <div className="admin-dashboard w-full min-w-0 max-w-full space-y-5 text-[#F1F7F4]">
      <section className="relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-[#0D261D] via-[#081D16] to-[#101D28] p-4 sm:p-6 shadow-xl shadow-black/30">
        <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-emerald-300/10 blur-3xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[10px] font-bold tracking-[.18em] text-emerald-300 uppercase"><Shield className="h-3.5 w-3.5"/> Creator Administration</div>
            <h2 className="mt-2 text-xl sm:text-2xl font-black tracking-tight text-white">Creator Control Panel</h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-300">সেবা বন্ধু (চারু) · পরিচালনা, যাচাই, বিশ্লেষণ ও নিরাপত্তা</p>
          </div>
          <div className="rounded-xl border border-emerald-300/20 bg-black/25 px-3 py-2">
            <div className="text-[9px] tracking-wider text-slate-400">SIGNED IN AS</div>
            <div className="mt-1 text-sm font-bold text-white">{currentUser.fullName}</div>
            <div className="text-[11px] text-emerald-300">{currentUser.role} · নিরাপদ প্রবেশ</div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          {label:'মোট ব্যবহারকারী',value:stats.totalUsers ?? 0,icon:'♙'},
          {label:'কর্মী ও প্রতিষ্ঠান',value:(stats.totalProviders ?? 0)+(stats.totalShops ?? 0),icon:'▣'},
          {label:'যাচাই অপেক্ষমাণ',value:stats.pendingApprovals ?? pendingReviewProviders.length,icon:'◷'},
        ].map(item=>(
          <div key={item.label} className="min-w-0 rounded-xl border border-slate-700 bg-[#0D261D] p-3 sm:p-4 shadow-lg">
            <div className="text-lg text-emerald-300">{item.icon}</div>
            <div className="mt-1 text-xl sm:text-2xl font-black tabular-nums text-white">{item.value}</div>
            <div className="mt-0.5 text-[10px] sm:text-xs text-slate-300">{item.label}</div>
          </div>
        ))}
      </div>

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-extrabold text-white">⚙ সিস্টেম কন্ট্রোল</h3>
          <p className="text-[11px] text-slate-400">প্রয়োজনীয় ব্যবস্থাপনা বিভাগ নির্বাচন করুন</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
          {adminModules.filter(([id])=>{const enabled=sysConfig?.moduleEnabled?.[id]!==false;const permitted=currentUser.role==='super_admin'||(sysConfig?.roleModulePermissions?.[currentUser.role]?.includes(id) ?? (id!=='users'&&id!=='backup'));return (enabled||currentUser.role==='super_admin')&&permitted;}).map(([id,label,description,icon])=>(
            <button key={id} type="button" onClick={()=>setSection(id as AdminSection)}
              className={`group flex min-w-0 items-center gap-3 rounded-xl border p-3 text-left transition-all ${section===id?'border-emerald-400/70 bg-[#123629] shadow-md shadow-emerald-950/20':'border-slate-700 bg-[#0D261D] hover:border-emerald-400/45 hover:bg-[#123629]'}`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-400/10 text-lg font-bold text-emerald-300">{icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs sm:text-sm font-bold text-slate-100">{label}{id==='reviewInbox'?` (${pendingReviewProviders.length})`:id==='notifications'?` (${notificationUnreadCount})`:''}</span>
                <span className="mt-0.5 block text-[10px] leading-snug text-slate-400">{description}</span>
              </span>
              <span className="text-slate-500 group-hover:text-emerald-300">›</span>
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 text-xs font-medium text-emerald-200 bg-emerald-950/80 border border-emerald-500/40 rounded-lg">
          {notice}
        </div>
      )}

      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              {label:'সক্রিয় বুকিং',value:stats.activeBookings ?? 0},
              {label:'হোম বুকিং',value:stats.homeBookings ?? 0},
              {label:'দোকান বুকিং',value:stats.shopBookings ?? 0},
              {label:'খোলা অভিযোগ',value:stats.openComplaints ?? 0},
            ].map(item=><div key={item.label} className="rounded-xl border border-slate-700 bg-[#0D261D] p-3"><div className="text-lg font-black text-emerald-300 tabular-nums">{item.value}</div><div className="text-[10px] text-slate-400">{item.label}</div></div>)}
          </div>

          {sysConfig && (
            <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4">
              <h3 className="text-base font-bold text-[#F1F7F4]">সিস্টেম কনফিগারেশন ও AI নিয়ন্ত্রণ</h3>
              <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-semibold text-[#F1F7F4]">Gemini AI সহকারী চালু/বন্ধ</div>
                  <div className="text-xs text-[#9CC0B1] font-mono-tabular">
                    আজকের টোকেন ব্যবহার: {sysConfig.aiTokensUsedToday} / {sysConfig.aiDailyBudgetTokens}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await api.adminUpdateSettings({ aiEnabled: !sysConfig.aiEnabled });
                    setSysConfig(res.systemConfig);
                  }}
                  className={`px-4 py-2 text-xs font-bold rounded-xl ${
                    sysConfig.aiEnabled
                      ? 'bg-[#6EE7B7] text-[#05241B]'
                      : 'bg-[#081D16] border border-[#235643] text-[#9CC0B1]'
                  }`}
                >
                  {sysConfig.aiEnabled ? 'AI সক্রিয় (বন্ধ করতে ক্লিক)' : 'AI বন্ধ (চালু করতে ক্লিক)'}
                </button>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <HeroBannerImagePicker
                  title="১. পাবলিক ল্যান্ডিং পেজের ছবি"
                  description="লগইন বা নিবন্ধনের আগে যে পাবলিক পরিচিতি পেজ দেখা যায়, শুধু সেই পেজের ছবি পরিবর্তন হবে।"
                  saveLabel="ল্যান্ডিং পেজের ছবি সংরক্ষণ করুন"
                  resetLabel="ল্যান্ডিং পেজের ডিফল্ট ছবি ফিরিয়ে আনুন"
                  previewAlt="পাবলিক ল্যান্ডিং পেজের ছবির প্রিভিউ"
                  value={sysConfig.publicLandingImageUrl || sysConfig.heroImageUrl || ''}
                  onSave={async (publicLandingImageUrl) => { const res = await api.adminUpdateSettings({ publicLandingImageUrl }); setSysConfig(res.systemConfig); setNotice('পাবলিক ল্যান্ডিং পেজের ছবি আলাদাভাবে সংরক্ষিত হয়েছে।'); setError(''); }}
                  onReset={async () => { const res = await api.adminUpdateSettings({ publicLandingImageUrl: '' }); setSysConfig(res.systemConfig); setNotice('পাবলিক ল্যান্ডিং পেজের ডিফল্ট ছবি ফিরিয়ে আনা হয়েছে।'); setError(''); }}
                />
                <HeroBannerImagePicker
                  title="২. লগইনের পরের অ্যাপ হোমপেজের ছবি"
                  description="লগইন করার পর মূল সার্ভিস অ্যাপের হোমপেজে শুধু এই ছবিটি দেখা যাবে। পাবলিক ল্যান্ডিং পেজের ছবি অপরিবর্তিত থাকবে।"
                  saveLabel="অ্যাপ হোমপেজের ছবি সংরক্ষণ করুন"
                  resetLabel="অ্যাপ হোমপেজের ডিফল্ট ছবি ফিরিয়ে আনুন"
                  previewAlt="লগইন-পরবর্তী অ্যাপ হোমপেজের ছবির প্রিভিউ"
                  value={sysConfig.appHomeImageUrl || sysConfig.heroImageUrl || ''}
                  onSave={async (appHomeImageUrl) => { const res = await api.adminUpdateSettings({ appHomeImageUrl }); setSysConfig(res.systemConfig); setNotice('লগইন-পরবর্তী অ্যাপ হোমপেজের ছবি আলাদাভাবে সংরক্ষিত হয়েছে।'); setError(''); }}
                  onReset={async () => { const res = await api.adminUpdateSettings({ appHomeImageUrl: '' }); setSysConfig(res.systemConfig); setNotice('লগইন-পরবর্তী অ্যাপ হোমপেজের ডিফল্ট ছবি ফিরিয়ে আনা হয়েছে।'); setError(''); }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'analytics' && <AdminAnalyticsSection />}

      {section === 'password-recovery' && currentUser.role === 'super_admin' && (
        <section className="rounded-2xl border border-emerald-700/50 bg-[#0D261D] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">পাসওয়ার্ড রিকভারি ইনবক্স</h3>
              <p className="mt-1 text-xs text-[#BBD6CB]">OTP ছাড়া পাসওয়ার্ড সহায়তার অনুরোধ এখানে দেখুন। এই ইনবক্সে পাসওয়ার্ড বা Recovery Code প্রকাশ করা হয় না।</p>
            </div>
            <button type="button" onClick={() => void loadAdminData()} className="rounded-lg border border-emerald-500/50 px-3 py-2 text-xs font-bold text-emerald-100">রিফ্রেশ করুন</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#081D16] p-3"><div className="text-[11px] text-[#9CC0B1]">মোট অনুরোধ</div><div className="text-xl font-bold text-white">{resetReqs.length}</div></div>
            <div className="rounded-xl bg-[#081D16] p-3"><div className="text-[11px] text-[#9CC0B1]">অপেক্ষমাণ</div><div className="text-xl font-bold text-amber-300">{resetReqs.filter((r) => r.status === 'pending').length}</div></div>
            <div className="rounded-xl bg-[#081D16] p-3 col-span-2 sm:col-span-1"><div className="text-[11px] text-[#9CC0B1]">সম্পন্ন</div><div className="text-xl font-bold text-emerald-300">{resetReqs.filter((r) => r.status === 'completed').length}</div></div>
          </div>
          {resetReqs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#39765D] p-6 text-center text-sm text-[#BBD6CB]">এখনো কোনো পাসওয়ার্ড রিকভারি অনুরোধ পাওয়া যায়নি।</div>
          ) : (
            <div className="space-y-3">
              {[...resetReqs].sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()).map((r) => (
                <article key={r.id} className="rounded-xl border border-[#285943] bg-[#081D16] p-3 sm:p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-sm text-white">{r.fullName}</div>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${r.status === 'pending' ? 'bg-amber-900/60 text-amber-200' : r.status === 'completed' ? 'bg-emerald-900/60 text-emerald-200' : r.status === 'rejected' ? 'bg-rose-900/60 text-rose-200' : 'bg-sky-900/60 text-sky-200'}`}>{r.status === 'pending' ? 'অপেক্ষমাণ' : r.status === 'completed' ? 'সম্পন্ন' : r.status === 'rejected' ? 'প্রত্যাখ্যাত' : 'অনুমোদিত'}</span>
                  </div>
                  <div className="text-xs text-[#BBD6CB]">মোবাইল: {r.phoneNormalized.slice(0, 4)}••••{r.phoneNormalized.slice(-2)} · User ID: {r.userId}</div>
                  <div className="text-xs text-[#BBD6CB]">কারণ: {r.reason || 'কারণ উল্লেখ করা হয়নি'}</div>
                  <div className="text-[11px] text-[#82A998]">Request ID: {r.id} · {new Date(r.createdAt).toLocaleString('bn-BD')}</div>
                </article>
              ))}
            </div>
          )}
          <p className="text-[11px] text-amber-200">নিরাপত্তা: এটি অনুরোধ দেখার ইনবক্স; পরিচয় যাচাই ও অনুমোদনের পূর্ণ workflow আলাদা। কোনো OTP, অস্থায়ী পাসওয়ার্ড বা Recovery Code এখানে দেখানো হবে না।</p>
        </section>
      )}

      {section === 'private-notes' && currentUser.role === 'super_admin' && <PrivateNotesWorkspace />}

      {section === 'modules' && (
        <section className="space-y-4 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <div><h3 className="text-base font-extrabold text-white">মডিউল ও ভূমিকা অনুযায়ী অনুমতি</h3><p className="text-xs text-[#9CC0B1]">ফিচার বন্ধ করলে সংশ্লিষ্ট Admin API-ও বন্ধ থাকবে। অনুমতি পরিবর্তন শুধু Super Admin করতে পারবেন।</p></div>
          {currentUser.role!=='super_admin' ? <p className="rounded-xl border border-amber-700/40 p-4 text-sm text-amber-200">এই সেটিংস পরিবর্তনের জন্য Super Admin অনুমতি প্রয়োজন।</p> : <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{adminModules.map(([id,label,description])=><label key={id} className="flex items-center justify-between gap-3 rounded-xl border border-emerald-900 bg-[#102D22] p-3"><span className="min-w-0"><span className="block text-xs font-bold text-white">{label}</span><span className="block text-[10px] text-[#9CC0B1]">{description}</span></span><input type="checkbox" checked={sysConfig?.moduleEnabled?.[id]!==false} onChange={async e=>{try{const moduleEnabled={...(sysConfig?.moduleEnabled||{}),[id]:e.target.checked};const result=await api.adminUpdateSettings({moduleEnabled});setSysConfig(result.systemConfig);setNotice(`${label} ${e.target.checked?'চালু':'বন্ধ'} করা হয়েছে।`);}catch(err){setError(err instanceof Error?err.message:'মডিউল সেটিংস সংরক্ষণ হয়নি।');}}} className="h-5 w-5 accent-emerald-500"/></label>)}</div>
            <div className="space-y-3 rounded-xl border border-emerald-900 bg-[#102D22] p-3"><h4 className="text-sm font-bold text-white">Admin-এর মডিউল অনুমতি</h4><div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{adminModules.filter(([id])=>id!=='users'&&id!=='backup'&&id!=='modules').map(([id,label])=><label key={id} className="flex items-center gap-2 rounded-lg bg-[#0B2119] p-2 text-xs text-[#C7DFD4]"><input type="checkbox" checked={(sysConfig?.roleModulePermissions?.admin || adminModules.filter(([x])=>x!=='users'&&x!=='backup'&&x!=='modules').map(([x])=>x)).includes(id)} onChange={async e=>{try{const current=sysConfig?.roleModulePermissions?.admin || adminModules.filter(([x])=>x!=='users'&&x!=='backup'&&x!=='modules').map(([x])=>x);const next=e.target.checked?[...current,id]:current.filter(x=>x!==id);const result=await api.adminUpdateSettings({roleModulePermissions:{...(sysConfig?.roleModulePermissions||{}),admin:next}});setSysConfig(result.systemConfig);setNotice('Admin অনুমতি সংরক্ষণ হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'অনুমতি সংরক্ষণ ব্যর্থ।');}}}/>{label}</label>)}</div></div>
          </>}
        </section>
      )}

      {section === 'notifications' && (
        <section className="space-y-3 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-base font-extrabold text-white">নোটিফিকেশন সেন্টার</h3><p className="text-xs text-[#9CC0B1]">বুকিং, বার্তা, অভিযোগ ও রিভিউয়ের সাম্প্রতিক কার্যক্রম</p></div><div className="flex gap-2"><button type="button" onClick={()=>void loadAdminNotifications()} className="rounded-lg border border-emerald-700 px-3 py-2 text-xs text-emerald-200">রিফ্রেশ</button><button type="button" onClick={()=>void markNotificationsRead()} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-[#05241B]">সব পড়া হয়েছে</button></div></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{(['booking','message','complaint','review'] as const).map(type=><div key={type} className="rounded-lg border border-emerald-900 bg-[#102D22] p-3"><div className="text-lg font-black text-emerald-200">{adminNotifications.filter(n=>n.type===type).length}</div><div className="text-[10px] text-[#9CC0B1]">{{booking:'বুকিং',message:'বার্তা',complaint:'অভিযোগ',review:'রিভিউ'}[type]}</div></div>)}</div>
          <div className="space-y-2">{adminNotifications.length===0?<p className="rounded-xl border border-dashed border-emerald-800 p-8 text-center text-xs text-[#9CC0B1]">এখনো কোনো নোটিফিকেশন নেই।</p>:adminNotifications.map(item=><button key={item.id} type="button" onClick={()=>void openAdminNotification(item)} className={`block w-full rounded-xl border p-3 text-left transition-colors hover:border-emerald-500/70 focus:outline-none focus:ring-2 focus:ring-emerald-400 ${item.read?'border-emerald-950 bg-[#10251D]':'border-emerald-600/60 bg-[#123629]'}`}><div className="flex justify-between gap-2"><span className="text-xs font-bold text-white">{item.title}</span><span className="text-[10px] text-[#9CC0B1]">{new Date(item.createdAt).toLocaleString('bn-BD')}</span></div><p className="mt-1 text-xs text-[#C7DFD4]">{item.body}</p><div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-emerald-300"><span>{item.type==='booking'?'বুকিং':item.type==='message'?'বার্তা':item.type==='complaint'?'অভিযোগ':'রিভিউ'} · {item.read?'পড়া হয়েছে':'নতুন'}</span><span>খুলুন →</span></div></button>)}</div>
        </section>
      )}

      {section === 'backup' && (
        <section className="space-y-4 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <h3 className="text-base font-extrabold text-white">নিরাপদ Backup & Restore</h3>
          {currentUser.role!=='super_admin'?<p className="text-sm text-amber-200">পূর্ণ ডেটাবেস ব্যাকআপ ও Restore কেবল Super Admin করতে পারবেন।</p>:<>
            <div className="rounded-xl border border-emerald-900 bg-[#102D22] p-3 space-y-2"><h4 className="text-sm font-bold text-white">১. Backup Download</h4><p className="text-xs text-[#9CC0B1]">ব্যাকআপে অ্যাকাউন্ট ও বুকিংয়ের সংবেদনশীল তথ্য থাকতে পারে। নিরাপদ স্থানে রাখুন।</p><button type="button" onClick={async()=>{try{const result=await api.adminCreateBackup();setNotice(`সার্ভার ব্যাকআপ তৈরি হয়েছে: ${new Date(result.backup.createdAt).toLocaleString('bn-BD')} · Revision ${result.backup.revision}`);setError('');}catch(err){setError(err instanceof Error?err.message:'সার্ভার ব্যাকআপ তৈরি হয়নি।');}}} className="rounded-lg border border-emerald-500 px-4 py-2 text-xs font-bold text-emerald-200">সার্ভারে নিরাপদ Backup তৈরি করুন</button><button type="button" onClick={async()=>{try{const blob=await api.adminExportBackup();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`seba-bondhu-preview-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(url);setNotice('Backup ডাউনলোড শুরু হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'Backup তৈরি হয়নি।');}}} className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold text-[#05241B]">সম্পূর্ণ Backup Download</button></div>
            <div className="rounded-xl border border-amber-700/40 bg-[#2A2413] p-3 space-y-2"><h4 className="text-sm font-bold text-amber-100">২. Backup Restore</h4><p className="text-xs text-amber-200">Restore করলে বর্তমান Preview ডেটা প্রতিস্থাপিত হবে। তার আগে সার্ভার স্বয়ংক্রিয় Safety Backup তৈরি করবে।</p><input type="file" accept="application/json,.json" onChange={e=>setBackupFile(e.target.files?.[0]||null)} className="w-full text-xs text-white"/><label className="block text-xs text-amber-100">নিশ্চিত করতে লিখুন: RESTORE SEBA PREVIEW</label><input value={restoreConfirmation} onChange={e=>setRestoreConfirmation(e.target.value)} placeholder="RESTORE SEBA PREVIEW" className={inputClass}/><button type="button" disabled={!backupFile||restoreConfirmation!=='RESTORE SEBA PREVIEW'||restoreBusy} onClick={async()=>{if(!backupFile)return;setRestoreBusy(true);try{const parsed=JSON.parse(await backupFile.text());const result=await api.adminRestoreBackup(parsed,restoreConfirmation);setNotice(result.message);setError('');setBackupFile(null);setRestoreConfirmation('');await loadAdminData();onRefreshCatalog();}catch(err){setError(err instanceof Error?err.message:'Restore ব্যর্থ।');}finally{setRestoreBusy(false);}}} className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-extrabold text-[#211A07] disabled:opacity-40">{restoreBusy?'Restore হচ্ছে…':'নিশ্চিতভাবে Restore করুন'}</button></div>
          </>}
        </section>
      )}

      {section === 'creator' && (
        <section className="space-y-4 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <div><h3 className="text-base font-extrabold text-white">Creator Access — যোগাযোগ ও ব্র্যান্ডিং</h3><p className="text-xs text-[#9CC0B1]">শুধু Super Admin এই তথ্য পরিবর্তন করতে পারবেন। পরিবর্তনগুলো সবার যোগাযোগ ও সহায়তা পেজে দেখা যাবে।</p></div>
          {currentUser.role !== 'super_admin' ? <p className="text-sm text-amber-200">এই নিয়ন্ত্রণের জন্য Super Admin অনুমতি প্রয়োজন।</p> : <>
            <form className="grid grid-cols-1 sm:grid-cols-2 gap-3" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); try { const r = await api.adminUpdateSettings({creatorName:String(f.get('creatorName')||''),creatorTitle:String(f.get('creatorTitle')||''),creatorPhone:(String(f.get('creatorPhones')||'').split(/[,;\n]+/).map(value=>value.trim()).filter(Boolean)[0]||''),creatorPhones:String(f.get('creatorPhones')||'').split(/[,;\n]+/).map(value=>value.trim()).filter(Boolean).slice(0,5),creatorAddress:String(f.get('creatorAddress')||'')}); setSysConfig(r.systemConfig); setNotice('ক্রিয়েটরের যোগাযোগের তথ্য সংরক্ষিত হয়েছে।'); setError(''); } catch(err) { setError(err instanceof Error ? err.message : 'তথ্য সংরক্ষণ ব্যর্থ।'); } }}>
              <label className="text-xs text-[#C7DFD4]">ক্রিয়েটরের নাম<input name="creatorName" defaultValue={sysConfig?.creatorName || 'এস এম মফিজুর রহমান'} className={inputClass+' mt-1'} /></label>
              <label className="text-xs text-[#C7DFD4]">পরিচয়<input name="creatorTitle" defaultValue={sysConfig?.creatorTitle || 'সফটওয়্যার স্থপতি ও ক্রিয়েটর'} className={inputClass+' mt-1'} /></label>
              <label className="text-xs text-[#C7DFD4] sm:col-span-2">যোগাযোগের মোবাইল নম্বর (সর্বোচ্চ ৫টি; কমা বা নতুন লাইনে আলাদা করুন)<textarea name="creatorPhones" rows={2} defaultValue={(sysConfig?.creatorPhones?.length ? sysConfig.creatorPhones : [sysConfig?.creatorPhone || '০১৮১৬৮৮৩৩৮৫']).join('\n')} placeholder="০১৮XXXXXXXX, ০১৭XXXXXXXX" className={inputClass+' mt-1'} /></label>
              <label className="text-xs text-[#C7DFD4]">ঠিকানা<input name="creatorAddress" defaultValue={sysConfig?.creatorAddress || 'নয়াহাট, পটিয়া, চট্টগ্রাম'} className={inputClass+' mt-1'} /></label>
              <button type="submit" className="sm:col-span-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-[#05241B]">সকল তথ্য সম্পাদন করুন (Edit Details) · Save</button>
            </form>
            <HeroBannerImagePicker title="ক্রিয়েটরের ছবি" description="যোগাযোগ ও সহায়তা পেজে প্রদর্শিত ক্রিয়েটরের ছবি পরিবর্তন করুন।" saveLabel="ক্রিয়েটরের ছবি সংরক্ষণ করুন" resetLabel="ক্রিয়েটরের ডিফল্ট ছবি ফিরিয়ে আনুন" previewAlt="ক্রিয়েটরের ছবির প্রিভিউ" value={sysConfig?.creatorPhotoUrl || ''} onSave={async (creatorPhotoUrl) => { const r=await api.adminUpdateSettings({creatorPhotoUrl}); setSysConfig(r.systemConfig); }} onReset={async () => { const r=await api.adminUpdateSettings({creatorPhotoUrl:''}); setSysConfig(r.systemConfig); }} />
            <div className="border-t border-emerald-900 pt-4">
              <p className="mb-2 text-sm font-bold text-emerald-200">৩. অ্যাপের ব্র্যান্ড লোগো নিয়ন্ত্রণ — Edit / Save / Delete</p>
              <HeroBannerImagePicker preserveTransparency title="অ্যাপের ব্র্যান্ড লোগো" description="অ্যাপের হেডার ও ব্র্যান্ড পরিচিতিতে ব্যবহৃত লোগো পরিবর্তন করুন। স্বচ্ছ PNG ব্যাকগ্রাউন্ড অক্ষত থাকবে।" saveLabel="অ্যাপ লোগো সংরক্ষণ করুন" resetLabel="ডিফল্ট অ্যাপ লোগো ফিরিয়ে আনুন" previewAlt="অ্যাপ ব্র্যান্ড লোগোর প্রিভিউ" value={sysConfig?.appLogoUrl || '/assets/aistudio/Charu_Logo_bb9943f1.jpeg'} onSave={async (appLogoUrl) => { const r=await api.adminUpdateSettings({appLogoUrl}); setSysConfig(r.systemConfig); }} onReset={async () => { const r=await api.adminUpdateSettings({appLogoUrl:''}); setSysConfig(r.systemConfig); }} />
            </div>
          </>}
        </section>
      )}

      {section === 'ai' && (
        <section className="space-y-4 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <div><h3 className="text-base font-extrabold text-white">Gemini AI Management & Training Center</h3><p className="text-xs text-[#9CC0B1]">API Key সার্ভারের Environment Variable-এ থাকবে; এখানে কখনো Key দেখানো হবে না।</p></div>
          {!aiStatus?<p className="text-xs text-[#9CC0B1]">AI কনফিগারেশন লোড হচ্ছে…</p>:<>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{[{label:'API Key',value:aiStatus.keyConfigured?'Configured':'Missing'},{label:'Primary Model',value:aiStatus.model},{label:'আজকের ব্যবহার',value:aiStatus.tokensUsedToday.toLocaleString('en-US')},{label:'দৈনিক সীমা',value:aiStatus.dailyBudgetTokens.toLocaleString('en-US')}].map(x=><div key={x.label} className="rounded-xl border border-emerald-900 bg-[#102D22] p-3"><div className="text-sm font-bold text-emerald-200 break-words">{x.value}</div><div className="text-[10px] text-[#9CC0B1]">{x.label}</div></div>)}</div>
            {currentUser.role === 'super_admin' ? <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-900 bg-[#102D22] p-3"><div><div className="text-sm font-bold text-white">Gemini Assistant</div><div className="text-[10px] text-[#9CC0B1]">{aiStatus.keyConfigured?'সার্ভার Key পাওয়া গেছে':'Render Environment-এ GEMINI_API_KEY সেট করা নেই'}</div></div><button type="button" onClick={async()=>{try{const result=await api.adminUpdateSettings({aiEnabled:!aiStatus.enabled});setSysConfig(result.systemConfig);await loadAiStatus();setNotice('AI চালু/বন্ধের সেটিংস সংরক্ষিত হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'AI সেটিংস আপডেট ব্যর্থ।');}}} className={`rounded-lg px-4 py-2 text-xs font-bold ${aiStatus.enabled?'bg-emerald-500 text-[#05241B]':'border border-emerald-700 text-emerald-200'}`}>{aiStatus.enabled?'AI বন্ধ করুন':'AI চালু করুন'}</button></div>
            <label className="block text-xs font-semibold text-[#C7DFD4]">দৈনিক টোকেন বাজেট<input type="number" min="1000" max="5000000" step="1000" defaultValue={aiStatus.dailyBudgetTokens} className={inputClass+' mt-1'} id="ai-daily-budget"/></label>
            <button type="button" onClick={async()=>{const input=document.getElementById('ai-daily-budget') as HTMLInputElement|null;try{const result=await api.adminUpdateSettings({aiDailyBudgetTokens:Number(input?.value)});setSysConfig(result.systemConfig);await loadAiStatus();setNotice('AI দৈনিক বাজেট সংরক্ষণ হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'AI বাজেট সংরক্ষণ ব্যর্থ।');}}} className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-[#05241B]">AI বাজেট সংরক্ষণ</button>
            </> : <p className="rounded-xl border border-amber-700/40 p-3 text-xs text-amber-200">AI-এর অবস্থা দেখা যাবে; কনফিগারেশন ও দৈনিক বাজেট পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।</p>}
          </>}
          <div className="border-t border-emerald-900 pt-4 space-y-3">
            <div><h4 className="text-sm font-extrabold text-white">আপনার নিজস্ব AI Training</h4><p className="text-[11px] text-[#9CC0B1]">আপনি প্রশ্ন, সঠিক উত্তর, বিষয় ও কীওয়ার্ড যোগ, সম্পাদনা, প্রকাশ বা বন্ধ করতে পারবেন। Draft AI ব্যবহার করবে না; Published তথ্য AI-এর উত্তর তৈরিতে নির্দেশনা হিসেবে ব্যবহৃত হবে। এটি মডেলকে নতুন করে train নয়—আপনার নিয়ন্ত্রিত জ্ঞানভান্ডার (Knowledge Base)।</p></div>
            {currentUser.role!=='super_admin' ? <p className="rounded-xl border border-amber-700/40 p-3 text-xs text-amber-200">জ্ঞানভান্ডার দেখা যাবে; পরিবর্তন করতে Super Admin অনুমতি প্রয়োজন।</p> : <form onSubmit={saveAiTrainingEntry} className="rounded-xl border border-emerald-800 bg-[#102D22] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2"><b className="text-xs text-emerald-100">{aiTrainingEditingId?'Training তথ্য সম্পাদনা':'নতুন Training তথ্য যোগ'}</b>{aiTrainingEditingId&&<button type="button" onClick={resetAiTrainingForm} className="text-[10px] text-amber-200 underline">বাতিল</button>}</div>
              <label className="block text-[11px] text-[#C7DFD4]">বিষয় / বিভাগ<input value={aiTrainingTopic} onChange={e=>setAiTrainingTopic(e.target.value)} maxLength={100} placeholder="যেমন: বুকিং ও কোটেশন" className={inputClass+' mt-1'}/></label>
              <label className="block text-[11px] text-[#C7DFD4]">ব্যবহারকারীর নমুনা প্রশ্ন<input value={aiTrainingQuestion} onChange={e=>setAiTrainingQuestion(e.target.value)} maxLength={500} placeholder="যেমন: কোটেশন কীভাবে তৈরি করব?" className={inputClass+' mt-1'}/></label>
              <label className="block text-[11px] text-[#C7DFD4]">চারু AI-এর নির্ভুল উত্তর<textarea value={aiTrainingAnswer} onChange={e=>setAiTrainingAnswer(e.target.value)} maxLength={5000} rows={5} placeholder="ধাপে ধাপে সঠিক উত্তর লিখুন…" className={inputClass+' mt-1'}/></label>
              <label className="block text-[11px] text-[#C7DFD4]">সম্পর্কিত শব্দ (কমা দিয়ে আলাদা করুন)<input value={aiTrainingKeywords} onChange={e=>setAiTrainingKeywords(e.target.value)} placeholder="কোটেশন, মূল্য, quotation, estimate" className={inputClass+' mt-1'}/></label>
              <label className="block text-[11px] text-[#C7DFD4]">প্রকাশের অবস্থা<select value={aiTrainingStatus} onChange={e=>setAiTrainingStatus(e.target.value as 'draft'|'published'|'disabled')} className={inputClass+' mt-1'}><option value="draft">Draft — শুধু সংরক্ষণ</option><option value="published">Published — AI ব্যবহার করবে</option><option value="disabled">Disabled — AI ব্যবহার করবে না</option></select></label>
              <button disabled={aiTrainingBusy} type="submit" className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-[#05241B] disabled:opacity-50">{aiTrainingBusy?'সংরক্ষণ হচ্ছে…':aiTrainingEditingId?'পরিবর্তন সংরক্ষণ':'Training তথ্য যোগ করুন'}</button>
            </form>}
            <div className="flex items-center justify-between gap-2"><b className="text-xs text-white">জ্ঞানভান্ডার ({aiTrainingEntries.length})</b><button type="button" onClick={()=>void loadAiTraining()} className="rounded-lg border border-emerald-700 px-3 py-1.5 text-[10px] text-emerald-200">রিফ্রেশ</button></div>
            {aiTrainingEntries.length===0?<p className="rounded-lg border border-dashed border-emerald-800 p-4 text-center text-xs text-[#9CC0B1]">এখনো কোনো Training তথ্য যোগ করা হয়নি।</p>:<div className="space-y-2">{aiTrainingEntries.map(entry=><article key={entry.id} className="rounded-xl border border-emerald-900 bg-[#102D22] p-3 space-y-1"><div className="flex flex-wrap items-center justify-between gap-2"><b className="text-xs text-white">{entry.topic}</b><span className="text-[9px] font-bold text-emerald-200">{entry.status==='published'?'প্রকাশিত':entry.status==='draft'?'Draft':'বন্ধ'}</span></div><p className="text-[11px] text-emerald-100">প্রশ্ন: {entry.question}</p><p className="whitespace-pre-wrap text-[11px] leading-relaxed text-[#C7DFD4]">{entry.answer}</p><p className="text-[10px] text-[#9CC0B1]">কীওয়ার্ড: {(entry.keywords||[]).join(', ')||'নেই'}</p>{currentUser.role==='super_admin'&&<div className="flex flex-wrap gap-2 pt-1"><button type="button" onClick={()=>{setAiTrainingEditingId(entry.id);setAiTrainingTopic(entry.topic);setAiTrainingQuestion(entry.question);setAiTrainingAnswer(entry.answer);setAiTrainingKeywords((entry.keywords||[]).join(', '));setAiTrainingStatus(entry.status);}} className="rounded-lg border border-emerald-700 px-3 py-1.5 text-[10px] text-emerald-200">সম্পাদনা</button><button type="button" onClick={async()=>{const next=entry.status==='published'?'disabled':'published';try{await api.adminUpdateAiTrainingEntry(entry.id,{status:next});await loadAiTraining();setNotice(next==='published'?'Training প্রকাশিত হয়েছে।':'Training বন্ধ করা হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'স্ট্যাটাস পরিবর্তন হয়নি।');}}} className="rounded-lg border border-amber-700 px-3 py-1.5 text-[10px] text-amber-200">{entry.status==='published'?'বন্ধ করুন':'প্রকাশ করুন'}</button><button type="button" onClick={async()=>{if(!window.confirm('এই Training তথ্য মুছে ফেলবেন?'))return;try{await api.adminDeleteAiTrainingEntry(entry.id);await loadAiTraining();setNotice('Training তথ্য মুছে ফেলা হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'মুছতে পারেনি।');}}} className="rounded-lg border border-rose-800 px-3 py-1.5 text-[10px] text-rose-200">মুছুন</button></div>}</article>)}</div>}
            <div className="rounded-xl border border-sky-900 bg-[#0B2027] p-3 space-y-2"><b className="text-xs text-sky-100">AI Training পরীক্ষা করুন</b><p className="text-[10px] text-sky-200/80">নতুন প্রশ্ন লিখে দেখুন চারু কীভাবে উত্তর দেয়। Published জ্ঞানভান্ডার ব্যবহার হবে।</p><input value={aiTestQuestion} onChange={e=>setAiTestQuestion(e.target.value)} placeholder="যেমন: কোটেশন কীভাবে তৈরি করব?" className={inputClass}/><button type="button" onClick={()=>void testCharuAiTraining()} disabled={!aiTestQuestion.trim()} className="rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-40">প্রশ্ন করে পরীক্ষা করুন</button>{aiTestReply&&<p className="whitespace-pre-wrap rounded-lg bg-[#061812] p-3 text-xs leading-relaxed text-sky-100">{aiTestReply}</p>}</div>
          </div>
        </section>
      )}

      {section === 'branches' && (
        <section className="space-y-4 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-extrabold text-[#F1F7F4]">শাখা ও সার্ভিস টিম ব্যবস্থাপনা</h3><p className="text-xs text-[#9CC0B1]">প্রতিষ্ঠানের শাখা, কর্মী এবং সেবা পরিচালনার তথ্য এক জায়গায় দেখুন</p></div><button type="button" onClick={onRefreshCatalog} className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-200">তালিকা রিফ্রেশ</button></div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              {label:'মোট প্রতিষ্ঠান',value:providers.filter(p=>p.entityKind==='shop').length},
              {label:'নিবন্ধিত শাখা',value:providers.filter(p=>p.entityKind==='shop').reduce((n,p)=>n+(p.branches?.length||0),0)},
              {label:'তালিকাভুক্ত কর্মী',value:providers.reduce((n,p)=>n+(p.staffNames?.length||0),0)},
              {label:'একাধিক শাখা',value:providers.filter(p=>p.entityKind==='shop'&&(p.branches?.length||0)>1).length},
            ].map(k=><div key={k.label} className="rounded-xl border border-emerald-900 bg-[#102D22] p-3"><div className="text-xl font-black text-emerald-200">{k.value}</div><div className="text-[10px] text-[#9CC0B1]">{k.label}</div></div>)}
          </div>
          <div className="space-y-2">{providers.filter(p=>p.entityKind==='shop').map(shop=><article key={shop.id} className="rounded-xl border border-emerald-900 bg-[#102D22] p-3">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h4 className="text-sm font-bold text-white">{shop.displayName}</h4><p className="mt-1 text-[10px] text-[#9CC0B1]">Provider ID: {shop.id} · {shop.phoneNormalized}</p></div><button type="button" onClick={()=>{setBranchEditorProviderId(shop.id);setBranchDraft({id:'',name:'',address:'',locationId:'',openingHours:'',lat:'',lng:''});setStaffNamesDraft((shop.staffNames||[]).join('\n'));}} className="shrink-0 rounded-lg border border-emerald-600 px-3 py-2 text-xs font-bold text-emerald-200">নতুন শাখা / টিম সম্পাদনা</button></div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#C7DFD4]"><div><span className="text-emerald-300">শাখা:</span> {shop.branches?.length||0}টি</div><div><span className="text-emerald-300">কর্মী:</span> {shop.staffNames?.length||0} জন</div></div>
            {(shop.branches||[]).length>0&&<div className="mt-2 space-y-1">{shop.branches!.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-950 bg-[#0B2119] px-3 py-2 text-[11px]"><span><span className="font-semibold text-white">{item.name}</span><span className="text-[#9CC0B1]"> · {item.address} · {item.openingHours}</span></span><button type="button" onClick={()=>{setBranchEditorProviderId(shop.id);setStaffNamesDraft((shop.staffNames||[]).join('\n'));setBranchDraft({id:item.id,name:item.name,address:item.address,locationId:item.locationId,openingHours:item.openingHours,lat:String(item.lat??''),lng:String(item.lng??'')});}} className="rounded-md border border-emerald-700 px-2 py-1 text-[10px] text-emerald-200">সম্পাদনা</button></div>)}</div>}
            {(shop.staffNames||[]).length>0&&<p className="mt-2 text-[11px] text-[#9CC0B1]">কর্মী: {shop.staffNames!.join(' · ')}</p>}
            {branchEditorProviderId===shop.id&&<form className="mt-3 space-y-2 rounded-xl border border-emerald-700 bg-[#0B2119] p-3" onSubmit={async e=>{e.preventDefault();try{const selected=locations.find(x=>x.location.id===branchDraft.locationId)?.location;const rawLat=branchDraft.lat.trim()?Number(branchDraft.lat):selected?.lat??null;const rawLng=branchDraft.lng.trim()?Number(branchDraft.lng):selected?.lng??null;const hasLat=rawLat!==null&&rawLat!==undefined;const hasLng=rawLng!==null&&rawLng!==undefined;const validCoordinates=hasLat&&hasLng&&Number.isFinite(Number(rawLat))&&Number.isFinite(Number(rawLng))&&Number(rawLat)>=20.5&&Number(rawLat)<=26.8&&Number(rawLng)>=88&&Number(rawLng)<=93;if(!branchDraft.name.trim()||!branchDraft.address.trim()||!branchDraft.locationId||(hasLat!==hasLng)||(hasLat&&!validCoordinates)){setError('শাখার নাম, ঠিকানা ও সক্রিয় লোকেশন দিন। GPS থাকলে বৈধ Latitude ও Longitude দুটোই দিন; GPS না থাকলে দুটো ঘরই খালি রাখুন।');return;}const item={id:branchDraft.id||`br-${crypto.randomUUID().slice(0,8)}`,name:branchDraft.name.trim(),address:branchDraft.address.trim(),locationId:branchDraft.locationId,openingHours:branchDraft.openingHours.trim(),lat:validCoordinates?Number(rawLat):null,lng:validCoordinates?Number(rawLng):null};const branches=[...(shop.branches||[])];const index=branches.findIndex(x=>x.id===item.id);if(index>=0)branches[index]=item;else branches.push(item);const staffNames=staffNamesDraft.split(String.fromCharCode(10)).flatMap(x=>x.split(',')).map(x=>x.trim()).filter(Boolean).slice(0,100);await api.adminUpdateProviderBranches(shop.id,{branches,staffNames});setBranchEditorProviderId('');setBranchDraft({id:'',name:'',address:'',locationId:'',openingHours:'',lat:'',lng:''});setNotice('শাখা ও সার্ভিস টিমের তথ্য সংরক্ষণ হয়েছে।');onRefreshCatalog();}catch(err){setError(err instanceof Error?err.message:'শাখা সংরক্ষণ ব্যর্থ।');}}}>
              <div className="text-xs font-bold text-emerald-200">{branchDraft.id?'শাখা সম্পাদনা':'নতুন শাখা যোগ করুন'}</div><div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><input required value={branchDraft.name} onChange={e=>setBranchDraft(v=>({...v,name:e.target.value}))} placeholder="শাখার নাম *" className={inputClass}/><input required value={branchDraft.address} onChange={e=>setBranchDraft(v=>({...v,address:e.target.value}))} placeholder="সম্পূর্ণ ঠিকানা *" className={inputClass}/><select required value={branchDraft.locationId} onChange={e=>setBranchDraft(v=>({...v,locationId:e.target.value}))} className={inputClass}><option value="">লোকেশন নির্বাচন করুন *</option>{locations.filter(x=>x.location.status==='active').map(x=><option key={x.location.id} value={x.location.id}>{x.displayBn}</option>)}</select><input value={branchDraft.openingHours} onChange={e=>setBranchDraft(v=>({...v,openingHours:e.target.value}))} placeholder="খোলার সময়" className={inputClass}/><input type="number" step="any" value={branchDraft.lat} onChange={e=>setBranchDraft(v=>({...v,lat:e.target.value}))} placeholder="Latitude (ঐচ্ছিক)" className={inputClass}/><input type="number" step="any" value={branchDraft.lng} onChange={e=>setBranchDraft(v=>({...v,lng:e.target.value}))} placeholder="Longitude (ঐচ্ছিক)" className={inputClass}/></div><label className="block text-xs font-semibold text-[#C7DFD4]">কর্মীদের নাম (প্রতি লাইনে একজন)<textarea rows={3} value={staffNamesDraft} onChange={e=>setStaffNamesDraft(e.target.value)} className={inputClass+' mt-1'}/></label><div className="flex flex-wrap gap-2"><button type="submit" className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-[#05241B]">শাখা সংরক্ষণ</button><button type="button" onClick={()=>setBranchEditorProviderId('')} className="rounded-lg border border-emerald-800 px-4 py-2 text-xs text-emerald-200">বন্ধ</button></div>
            </form>}
            {(shop.branches?.length||0)===0&&(shop.staffNames?.length||0)===0&&<p className="mt-2 text-[11px] text-[#8EAD9F]">এখনো শাখা বা কর্মীর তথ্য যুক্ত হয়নি।</p>}
          </article>)}
          {providers.filter(p=>p.entityKind==='shop').length===0&&<p className="rounded-xl border border-dashed border-emerald-800 p-8 text-center text-sm text-[#9CC0B1]">কোনো প্রতিষ্ঠান পাওয়া যায়নি।</p>}</div>
          <p className="text-[10px] text-[#8EAD9F]">শাখা যোগ/সম্পাদনার জন্য সহজ ফর্ম ব্যবহার করুন; JSON প্রয়োজন নেই। শাখার ঠিকানা ও লোকেশন সঠিকভাবে নির্বাচন করুন।</p>
        </section>
      )}



      {section === 'inbox' && (
        <section className="space-y-4 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-base font-extrabold text-[#F1F7F4]">যোগাযোগ ইনবক্স</h3><p className="text-xs text-[#9CC0B1]">প্রতিটি বুকিংয়ের সঙ্গে যুক্ত গ্রাহক ও সেবাদাতার কথোপকথন</p></div>
            <button type="button" onClick={()=>{void loadAdminBookings();if(inboxBookingId)void loadInboxMessages(inboxBookingId);}} className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-200">রিফ্রেশ</button>
          </div>
          {bookingsLoading ? <p className="py-8 text-center text-sm text-[#9CC0B1]">বুকিং লোড হচ্ছে…</p> : adminBookings.length===0 ? <p className="rounded-xl border border-dashed border-emerald-800 p-8 text-center text-sm text-[#9CC0B1]">এখনো কোনো বুকিং নেই।</p> : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-4 min-w-0 space-y-2">
                <label className="block text-xs font-bold text-[#C7DFD4]">বুকিং নির্বাচন করুন</label>
                <div className="max-h-[420px] overflow-y-auto space-y-2 pr-1">{adminBookings.map(booking=><button key={booking.id} type="button" onClick={()=>setInboxBookingId(booking.id)} className={`w-full rounded-xl border p-3 text-left transition-colors ${inboxBookingId===booking.id?'border-emerald-400 bg-[#174632]':'border-emerald-900 bg-[#102D22] hover:border-emerald-600'}`}>
                  <span className="block text-xs font-bold text-white">{booking.customerName}</span><span className="mt-1 block text-[10px] text-[#9CC0B1]">{booking.providerName} · {booking.id}</span><span className="mt-1 inline-block rounded-full bg-black/20 px-2 py-0.5 text-[10px] text-emerald-200">{booking.status}</span>
                </button>)}</div>
              </div>
              <div className="lg:col-span-8 min-w-0 rounded-xl border border-emerald-900 bg-[#081D16] p-3 sm:p-4">
                {(()=>{const booking=adminBookings.find(item=>item.id===inboxBookingId);return booking ? <div className="space-y-3">
                  <div className="border-b border-emerald-900 pb-3"><div className="text-sm font-bold text-white">{booking.customerName} ↔ {booking.providerName}</div><div className="text-[10px] text-[#9CC0B1]">Booking ID: {booking.id} · {booking.scheduledDate} {booking.scheduledTime}</div></div>
                  <div className="max-h-[360px] min-h-[180px] overflow-y-auto space-y-2">
                    {inboxLoading ? <p className="py-8 text-center text-xs text-[#9CC0B1]">বার্তা লোড হচ্ছে…</p> : inboxMessages.length===0 ? <p className="py-8 text-center text-xs text-[#9CC0B1]">এই বুকিংয়ে এখনো কোনো বার্তা নেই।</p> : inboxMessages.map(msg=><div key={msg.id} className="rounded-lg border border-emerald-900 bg-[#102D22] p-3"><div className="flex flex-wrap justify-between gap-2"><span className="text-xs font-bold text-emerald-200">{msg.senderName} · {msg.senderRole}</span><time className="text-[10px] text-[#8EAD9F]">{new Date(msg.createdAt).toLocaleString('bn-BD')}</time></div><p className="mt-1 whitespace-pre-wrap break-words text-xs text-[#F1F7F4]">{msg.message}</p></div>)}
                  </div>
                  <div className="space-y-2"><textarea value={inboxMessageDraft} onChange={e=>setInboxMessageDraft(e.target.value)} rows={3} maxLength={1000} placeholder="এই বুকিংয়ের কথোপকথনে প্রশাসনিক বার্তা লিখুন…" className="w-full rounded-lg border border-emerald-800 bg-[#0D261D] p-3 text-xs text-white placeholder:text-[#789D8D] focus:border-emerald-400 focus:outline-none"/><div className="flex justify-between items-center gap-2"><span className="text-[10px] text-[#8EAD9F]">সর্বোচ্চ ১০০০ অক্ষর</span><button type="button" disabled={!inboxMessageDraft.trim()||inboxSending} onClick={()=>void handleInboxSend()} className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-extrabold text-[#05241B] disabled:opacity-40">{inboxSending?'পাঠানো হচ্ছে…':'বার্তা পাঠান'}</button></div></div>
                </div> : <p className="py-10 text-center text-xs text-[#9CC0B1]">বুকিং নির্বাচন করুন।</p>})()}
              </div>
            </div>
          )}
          <p className="text-[10px] text-[#8EAD9F]">বার্তাগুলো বিদ্যমান বুকিং মেসেজ ব্যবস্থায় সংরক্ষিত হয়; Admin হিসেবে পাঠানো উত্তর গ্রাহক ও সেবাদাতা একই বুকিংয়ের কথোপকথনে দেখতে পারবেন।</p>
        </section>
      )}



      {section === 'bookings' && (
        <section className="space-y-4 rounded-2xl border border-emerald-800/60 bg-[#0D261D] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="text-base font-extrabold text-[#F1F7F4]">বুকিং ও কোটেশন পর্যবেক্ষণ</h3><p className="text-xs text-[#9CC0B1]">সিস্টেমে দৃশ্যমান বুকিংগুলোর অবস্থা ও কোটেশন দেখুন</p></div>
            <button type="button" onClick={()=>void loadAdminBookings()} className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-200">রিফ্রেশ</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              {label:'মোট দৃশ্যমান বুকিং',value:adminBookings.length},
              {label:'অপেক্ষমাণ',value:adminBookings.filter(b=>String(b.status).includes('pending')).length},
              {label:'চলমান',value:adminBookings.filter(b=>String(b.status).includes('progress')||String(b.status).includes('accepted')).length},
              {label:'সম্পন্ন',value:adminBookings.filter(b=>String(b.status).includes('completed')).length},
            ].map(k=><div key={k.label} className="rounded-xl border border-emerald-900 bg-[#102D22] p-3"><div className="text-xl font-black text-emerald-200">{k.value}</div><div className="text-[10px] text-[#9CC0B1]">{k.label}</div></div>)}
          </div>
          {bookingsLoading ? <p className="py-8 text-center text-sm text-[#9CC0B1]">বুকিং লোড হচ্ছে…</p> : adminBookings.length===0 ? <p className="rounded-xl border border-dashed border-emerald-800 p-8 text-center text-sm text-[#9CC0B1]">কোনো বুকিং পাওয়া যায়নি।</p> :
            <div className="space-y-2">{adminBookings.map((booking:any)=><article key={booking.id} className="rounded-xl border border-emerald-900 bg-[#102D22] p-3">
              <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><div className="text-sm font-bold text-white">{booking.serviceName || booking.categoryName || 'সেবা বুকিং'}</div><div className="mt-1 text-[11px] text-[#9CC0B1]">Booking ID: {booking.id}</div></div><span className="rounded-full border border-emerald-700 bg-emerald-950/60 px-2 py-1 text-[10px] text-emerald-200">{String(booking.status || 'অজানা')}</span></div>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#C7DFD4]"><div>গ্রাহক: {booking.customerName || booking.customerId || 'তথ্য নেই'}</div><div>সেবাদাতা: {booking.providerName || booking.providerId || 'নির্ধারিত নয়'}</div><div>নির্ধারিত সময়: {booking.scheduledDate} · {booking.scheduledTime}</div><div>কোটেশন: {booking.quotation ? `৳${booking.quotation.total} · ${booking.quotation.status}` : 'এখনো জমা হয়নি'}</div><div>বিবরণ: {booking.description}</div><div>সর্বশেষ আপডেট: {new Date(booking.updatedAt).toLocaleString('bn-BD')}</div></div>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-emerald-950 bg-[#0B2119] p-3"><label className="text-[10px] text-[#9CC0B1]">নতুন তারিখ<input type="date" defaultValue={booking.scheduledDate} id={`date-${booking.id}`} className={inputClass+' mt-1'}/></label><label className="text-[10px] text-[#9CC0B1]">নতুন সময়<input type="time" defaultValue={booking.scheduledTime} id={`time-${booking.id}`} className={inputClass+' mt-1'}/></label><button type="button" onClick={async()=>{const date=(document.getElementById(`date-${booking.id}`) as HTMLInputElement|null)?.value;const time=(document.getElementById(`time-${booking.id}`) as HTMLInputElement|null)?.value;try{const r=await api.rescheduleBooking(booking.id,date||'',time||'','Admin দ্বারা সময় পুনর্নির্ধারণ');setAdminBookings(items=>items.map(x=>x.id===booking.id?r.booking:x));setNotice('বুকিংয়ের সময় পুনর্নির্ধারণ হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'সময় পরিবর্তন ব্যর্থ।');}}} className="rounded-lg border border-emerald-700 px-3 py-2 text-xs text-emerald-200">সময় পুনর্নির্ধারণ</button><div className="flex flex-wrap gap-1.5 sm:col-span-2">{([{s:'accepted',l:'গ্রহণ'},{s:'rejected',l:'প্রত্যাখ্যান'},{s:'confirmed',l:'নিশ্চিত'},{s:'in_progress',l:'কাজ শুরু'},{s:'completed',l:'সম্পন্ন'},{s:'disputed',l:'বিরোধ'},{s:'cancelled',l:'বাতিল'}] as const).filter(x=>x.s!==booking.status).map(action=><button key={action.s} type="button" disabled={['completed','cancelled','rejected'].includes(booking.status)} onClick={async()=>{try{const r=await api.updateBookingStatus(booking.id,action.s,action.l+' — Admin Control Panel');setAdminBookings(items=>items.map(x=>x.id===booking.id?r.booking:x));setNotice('বুকিংয়ের অবস্থা আপডেট হয়েছে।');}catch(err){setError(err instanceof Error?err.message:'বুকিং আপডেট ব্যর্থ।');}}} className="rounded-lg border border-emerald-800 px-2.5 py-1.5 text-[10px] font-bold text-emerald-200 disabled:opacity-30">{action.l}</button>)}</div></div>
              <div className="mt-2 max-h-28 overflow-y-auto space-y-1">{(booking.statusHistory||[]).slice(-5).reverse().map((h:any,i:number)=><div key={i} className="text-[10px] text-[#9CC0B1]">{new Date(h.timestamp).toLocaleString('bn-BD')} · {h.actorName}: {h.note}</div>)}</div>
            </article>)}</div>}
          <p className="text-[10px] text-[#8EAD9F]">এই প্যানেল বুকিংয়ের পর্যবেক্ষণ দেখায়; গ্রাহক/সেবাদাতার অনুমতি ছাড়া বুকিংয়ের অবস্থা পরিবর্তন করে না।</p>
        </section>
      )}



      {section === 'categories' && (
        <div className="space-y-3"><input type="search" value={adminDirectorySearch} onChange={(e)=>setAdminDirectorySearch(e.target.value)} placeholder="ক্যাটাগরি খুঁজুন: বাংলা/ইংরেজি নাম বা ID" className={inputClass}/>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateCategory}
            className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-3.5"
          >
            <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
              <FolderPlus className="w-4 h-4 text-[#6EE7B7]" /> নতুন ডাইনামিক ক্যাটাগরি
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">বাংলা নাম *</label>
              <input
                type="text"
                required
                value={catNameBn}
                onChange={(e) => setCatNameBn(e.target.value)}
                placeholder="যেমন: সোলার প্যানেল সেবা"
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">English Name *</label>
              <input
                type="text"
                required
                value={catNameEn}
                onChange={(e) => setCatNameEn(e.target.value)}
                placeholder="e.g. Solar Panel Service"
                className={inputClass}
              />
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">ক্যাটাগরির ছবি (ফাইল ম্যানেজার বা ক্যামেরা)</label>
              <input type="url" value={catImageUrl.startsWith('data:')?'':catImageUrl} onChange={(e) => {setCatImageUrl(e.target.value);setCatImageFileName('');}} placeholder="ছবির URL (ঐচ্ছিক)" className={inputClass} />
              <input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif" onChange={(e)=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')&&!/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name)){setError('শুধু ছবি নির্বাচন করুন।');return;}if(file.size>1400*1024){setError('ছবির সর্বোচ্চ সাইজ ১.৪ MB।');return;}const reader=new FileReader();reader.onload=()=>{setCatImageUrl(String(reader.result||''));setCatImageFileName(file.name);setError('');};reader.readAsDataURL(file);e.currentTarget.value='';}} className="w-full text-xs text-[#C7DFD4] file:mr-2 file:rounded-lg file:border-0 file:bg-[#1E4A3A] file:px-3 file:py-2 file:text-emerald-100" />
              {catImageFileName && <div className="text-[11px] text-emerald-300">নির্বাচিত ছবি: {catImageFileName}</div>}
              {catImageUrl && <img src={catImageUrl} alt="ক্যাটাগরি প্রিভিউ" className="h-20 w-28 rounded-lg border border-[#235643] object-cover" />}
            </div>
            <div>
              <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                অনুমোদিত সেবার স্থান (Allowed Service Modes)
              </span>
              <div className="flex gap-3 text-xs text-[#D6EAE1]">
                {(['home', 'shop', 'both'] as const).map((m) => (
                  <label key={m} className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catModes.includes(m)}
                      onChange={() =>
                        setCatModes((prev) =>
                          prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                        )
                      }
                      className="accent-emerald-400"
                    />
                    <span>{m}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                বাধ্যতামূলক মোড (ঐচ্ছিক)
              </label>
              <select
                value={catMandatory}
                onChange={(e) => setCatMandatory(e.target.value)}
                className={inputClass}
              >
                <option value="">বাধ্যতামূলক নয়</option>
                <option value="home">শুধু Home বাধ্যতামূলক</option>
                <option value="shop">শুধু Shop বাধ্যতামূলক</option>
              </select>
            </div>
            <div className="pt-2 border-t border-[#1E4A3A] space-y-2">
              <div className="text-xs font-semibold text-[#C7DFD4]">কাস্টম ফিল্ড যোগ করুন</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={cfLabelBn}
                  onChange={(e) => setCfLabelBn(e.target.value)}
                  placeholder="ফিল্ডের নাম"
                  className="flex-1 px-2.5 py-1.5 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                />
                <select
                  value={cfType}
                  onChange={(e) => setCfType(e.target.value as 'text' | 'number' | 'dropdown' | 'checkbox')}
                  className="px-2 py-1.5 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="checkbox">Checkbox</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!cfLabelBn.trim()) return;
                    setCustomFields((prev) => [
                      ...prev,
                      {
                        id: `cf-${Date.now()}`,
                        fieldKey: `field_${prev.length + 1}`,
                        labelBn: cfLabelBn.trim(),
                        labelEn: cfLabelBn.trim(),
                        fieldType: cfType,
                        required: false,
                      },
                    ]);
                    setCfLabelBn('');
                  }}
                  className="px-2.5 py-1.5 text-xs font-semibold bg-[#133A2C] text-[#6EE7B7] border border-[#245C47] rounded-lg"
                >
                  +
                </button>
              </div>
              {customFields.length > 0 && (
                <div className="text-[11px] text-[#9CC0B1]">
                  যুক্ত ফিল্ড: {customFields.map((f) => f.labelBn).join(', ')}
                </div>
              )}
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl"
            >
              ক্যাটাগরি সংরক্ষণ করুন
            </button>
          </form>

          {categoryEditDraft && (
            <section className="min-w-0 w-full lg:col-span-3 bg-[#0D261D] border border-emerald-500/40 rounded-2xl p-3 sm:p-5 space-y-4 overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white">ক্যাটাগরি সম্পাদনা</h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#9CC0B1]">নাম, ছবি, সেবা মোড, কাস্টম ফিল্ড ও অবস্থা পরিবর্তন করে সংরক্ষণ করুন</p>
                </div>
                <button type="button" onClick={cancelCategoryEdit} className="w-full sm:w-auto min-h-11 px-4 py-2.5 rounded-lg border border-[#35624F] text-xs font-semibold text-[#D6EAE1]">বাতিল</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 min-w-0">
                <label className="min-w-0 text-xs text-[#C7DFD4]">বাংলা নাম *
                  <input value={categoryEditDraft.nameBn} onChange={e=>setCategoryEditDraft(d=>d?({...d,nameBn:e.target.value}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">English Name *
                  <input value={categoryEditDraft.nameEn} onChange={e=>setCategoryEditDraft(d=>d?({...d,nameEn:e.target.value}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">Slug
                  <input value={categoryEditDraft.slug} onChange={e=>setCategoryEditDraft(d=>d?({...d,slug:e.target.value}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">আইকন নাম
                  <input value={categoryEditDraft.icon} onChange={e=>setCategoryEditDraft(d=>d?({...d,icon:e.target.value}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">ম্যাপ মার্কার রং
                  <input value={categoryEditDraft.markerColor || '#C2410C'} onChange={e=>setCategoryEditDraft(d=>d?({...d,markerColor:e.target.value}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">Sort Order
                  <input type="number" inputMode="numeric" value={categoryEditDraft.sortOrder || 0} onChange={e=>setCategoryEditDraft(d=>d?({...d,sortOrder:Number(e.target.value)}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">Parent Category ID
                  <input value={categoryEditDraft.parentId || ''} onChange={e=>setCategoryEditDraft(d=>d?({...d,parentId:e.target.value||null}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">ছবির URL
                  <input type="url" inputMode="url" value={categoryEditDraft.imageUrl || ''} onChange={e=>setCategoryEditDraft(d=>d?({...d,imageUrl:e.target.value}):d)} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 text-xs text-[#C7DFD4]">স্ট্যাটাস
                  <select value={categoryEditDraft.status} onChange={e=>setCategoryEditDraft(d=>d?({...d,status:e.target.value as ServiceCategory['status']}):d)} className={inputClass+' w-full min-w-0'}>
                    <option value="active">সক্রিয়</option><option value="inactive">নিষ্ক্রিয়</option><option value="archived">আর্কাইভ</option>
                  </select>
                </label>
                <label className="min-w-0 sm:col-span-2 lg:col-span-3 text-xs text-[#C7DFD4]">বাংলা বিস্তারিত বিবরণ
                  <textarea value={categoryEditDraft.descriptionBn || ''} onChange={e=>setCategoryEditDraft(d=>d?({...d,descriptionBn:e.target.value}):d)} rows={3} className={inputClass+' w-full min-w-0'}/>
                </label>
                <label className="min-w-0 sm:col-span-2 lg:col-span-3 text-xs text-[#C7DFD4]">English Description
                  <textarea value={categoryEditDraft.descriptionEn || ''} onChange={e=>setCategoryEditDraft(d=>d?({...d,descriptionEn:e.target.value}):d)} rows={3} className={inputClass+' w-full min-w-0'}/>
                </label>
                <div className="min-w-0 sm:col-span-2 lg:col-span-3 space-y-2">
                  <span className="text-xs text-[#C7DFD4]">অনুমোদিত সেবা মোড</span>
                  <div className="flex flex-wrap gap-2 sm:gap-4 text-xs text-[#D6EAE1]">
                    {(['home','shop','both'] as const).map(mode=><label key={mode} className="min-h-11 inline-flex items-center gap-2 rounded-lg border border-[#35624F] px-3 py-2"><input type="checkbox" checked={categoryEditDraft.allowedServiceModes.includes(mode)} onChange={e=>setCategoryEditDraft(d=>d?({...d,allowedServiceModes:e.target.checked?[...new Set([...d.allowedServiceModes,mode])]:d.allowedServiceModes.filter(x=>x!==mode)}):d)} className="h-4 w-4 accent-emerald-400"/>{mode}</label>)}
                  </div>
                </div>
                <label className="min-w-0 text-xs text-[#C7DFD4]">বাধ্যতামূলক মোড
                  <select value={categoryEditDraft.mandatoryServiceMode || ''} onChange={e=>setCategoryEditDraft(d=>d?({...d,mandatoryServiceMode:(e.target.value||null) as ServiceLocationType|null}):d)} className={inputClass+' w-full min-w-0'}>
                    <option value="">বাধ্যতামূলক নয়</option><option value="home">Home</option><option value="shop">Shop</option>
                  </select>
                </label>
                <label className="min-w-0 sm:col-span-2 lg:col-span-3 text-xs text-[#C7DFD4]">Custom Fields JSON
                  <textarea value={categoryEditFieldsJson} onChange={e=>setCategoryEditFieldsJson(e.target.value)} rows={5} spellCheck={false} className={inputClass+' w-full min-w-0 font-mono text-xs'}/>
                  <span className="mt-1 block break-words text-[10px] text-[#9CC0B1]">JSON সম্পাদনার সময় মোবাইলে পাশের দিকে স্ক্রল না করেও লেখা যাবে।</span>
                </label>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 border-t border-[#235643] pt-3">
                <button type="button" onClick={saveCategoryEdit} className="w-full sm:w-auto min-h-11 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold"><Save className="w-4 h-4"/> পরিবর্তন সংরক্ষণ</button>
                <button type="button" onClick={cancelCategoryEdit} className="w-full sm:w-auto min-h-11 px-4 py-3 rounded-lg border border-[#35624F] text-sm text-[#D6EAE1]">বাতিল করুন</button>
              </div>
            </section>
          )}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">সকল সেবাপ্রদানকারী প্রোফাইল কার্ড ({allProviders.length})</h3>
              <span className="text-[11px] text-[#9CC0B1]">কর্মী {allProviders.filter(p=>p.entityKind==='worker').length} · দোকান/প্রতিষ্ঠান {allProviders.filter(p=>p.entityKind==='shop').length}</span>
            </div>
            {directoryLoading && allProviders.length===0 ? <p className="text-xs text-[#9CC0B1]">সব প্রোফাইল লোড হচ্ছে…</p> : allProviders.length===0 ? <p className="text-xs text-amber-200">সার্ভার থেকে কোনো সেবাদাতা প্রোফাইল পাওয়া যায়নি।</p> : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {allProviders.map(p=><article key={p.id} className="rounded-xl border border-[#235643] bg-[#081D16] p-3 flex gap-3">
                  {p.profileImageUrl ? <img src={p.profileImageUrl} alt="" className="w-14 h-14 rounded-lg object-cover bg-[#123629]"/> : <div className="w-14 h-14 rounded-lg bg-[#123629] flex items-center justify-center text-xl">{p.entityKind==='shop'?'🏪':'👤'}</div>}
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-white truncate">{p.displayName}</div>
                    <div className="text-[10px] text-emerald-200">{p.entityKind==='shop'?'দোকান / প্রতিষ্ঠান':'ব্যক্তি / কর্মী'} · {p.verificationStatus}</div>
                    <div className="text-[11px] text-[#C7DFD4]">{p.phoneNormalized}</div>
                    <div className="text-[10px] text-[#8BB3A3] truncate">{p.addressBn||p.addressEn||'ঠিকানা নেই'}</div>
                    <div className="text-[9px] text-[#8BB3A3] font-mono truncate">ID: {p.id}</div>
                    <button type="button" onClick={()=>handleEditProvider(p)} className="mt-2 px-2.5 py-1 rounded-md border border-emerald-500/50 text-emerald-200 text-[10px]">প্রোফাইল দেখুন / সম্পাদনা</button>
                  </div>
                </article>)}
              </div>
            )}
          </div>
          <div className="lg:col-span-2 min-w-0 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1E4A3A] text-[#9CC0B1]">
                <tr>
                  <th className="px-4 py-3 font-semibold">ক্যাটাগরি/ছবি</th>
                  <th className="px-4 py-3 font-semibold">অনুমোদিত মোড</th>
                  <th className="px-4 py-3 font-semibold">অবস্থা</th>
                  <th className="px-4 py-3 font-semibold text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E4A3A]">
                {categories.filter((cat)=>adminSearchMatches(cat.nameBn,cat.nameEn,cat.id,cat.slug)).map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2"><CategoryImage src={cat.imageUrl} alt={cat.nameBn} icon={cat.icon} className="w-12 h-12 rounded-md"/><div><div className="font-semibold text-[#F1F7F4]">{cat.nameBn}</div>
                      <div className="text-[#8BB3A3]">{cat.nameEn}</div></div></div>
                    </td>
                    <td className="px-4 py-3 text-[#C7DFD4]">
                      {(Array.isArray(cat.allowedServiceModes) ? cat.allowedServiceModes : []).join(', ') || 'নির্ধারিত নয়'}
                      {cat.mandatoryServiceMode ? ` (বাধ্যতামূলক: ${cat.mandatoryServiceMode})` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-semibold ${
                          cat.status === 'active' ? 'text-[#6EE7B7]' : 'text-[#8BB3A3]'
                        }`}
                      >
                        {cat.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <label className="inline-flex px-2.5 py-1 text-[11px] font-semibold bg-[#081D16] text-emerald-300 border border-[#235643] rounded-md cursor-pointer mr-1">ছবি বদল<input type="file" accept="image/*" className="absolute w-px h-px opacity-0 overflow-hidden" onChange={(e)=>{const file=e.target.files?.[0];if(file)handleCategoryImageUpload(cat,file);e.currentTarget.value="";}}/></label>
                      <button
                        type="button"
                        onClick={() => handleEditCategory(cat)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-[#081D16] text-[#6EE7B7] border border-[#235643] rounded-md hover:border-emerald-400 inline-flex items-center gap-1 mr-1"
                      >
                        <Edit3 className="w-3 h-3" /> সম্পাদনা
                      </button>
                      {cat.status !== 'archived' && (
                        <button type="button" onClick={() => handleToggleCategoryStatus(cat)} className="px-2.5 py-1 text-[11px] font-semibold bg-[#081D16] text-amber-200 border border-[#235643] rounded-md hover:border-amber-400 inline-flex items-center gap-1 mr-1">
                          <CheckCircle2 className="w-3 h-3" /> {cat.status === 'active' ? 'নিষ্ক্রিয়' : 'সক্রিয়'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleArchiveCategory(cat.id)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-[#081D16] text-[#D6EAE1] border border-[#235643] rounded-md hover:border-amber-400 inline-flex items-center gap-1"
                      >
                        <Archive className="w-3 h-3" />
                        {cat.status === 'archived' ? 'সক্রিয় করুন' : 'আর্কাইভ'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div></div>
      )}

      {section === 'providers' && (
        <div className="space-y-5"><input type="search" value={adminDirectorySearch} onChange={(e)=>setAdminDirectorySearch(e.target.value)} placeholder="কর্মী/দোকান খুঁজুন: নাম, মালিক, মোবাইল বা Profile ID" className={inputClass}/>
          <section className="bg-[#0D261D] border border-amber-500/40 rounded-2xl p-4 space-y-3">
            <div><h3 className="text-sm font-bold text-white">ডুপ্লিকেট কর্মী / দোকান প্রোফাইল একত্র করুন</h3><p className="text-xs text-[#C7DFD4] mt-1">একই মোবাইল নম্বরের দুটি প্রোফাইল হলে একটি মূল ID রেখে অন্যটির অ্যাকাউন্ট, বুকিং ও রিভিউ স্থানান্তর করুন। শুধু Super Admin এই কাজ করতে পারবেন।</p></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-xs text-[#C7DFD4]">যে ID একত্র হবে (Source ID)<input value={mergeSourceId} onChange={e=>setMergeSourceId(e.target.value)} placeholder="যেমন: prv-cb5fe7f8" className={inputClass}/></label>
              <label className="text-xs text-[#C7DFD4]">যে ID থাকবে (মূল / Target ID)<input value={mergeTargetId} onChange={e=>setMergeTargetId(e.target.value)} placeholder="যেমন: prv-54273470" className={inputClass}/></label>
            </div>
            {(()=>{const a=allProviders.find(p=>p.id===mergeSourceId.trim());const b=allProviders.find(p=>p.id===mergeTargetId.trim());return (a||b)?<div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">{a&&<div className="rounded-lg bg-[#081D16] p-3"><b className="text-amber-200">Source · একত্র হবে</b><p>{a.displayName} · {a.entityKind}</p><p className="font-mono">{a.id}</p><p>{a.phoneNormalized}</p></div>}{b&&<div className="rounded-lg bg-[#081D16] p-3"><b className="text-emerald-200">Target · থাকবে</b><p>{b.displayName} · {b.entityKind}</p><p className="font-mono">{b.id}</p><p>{b.phoneNormalized}</p></div>}</div>:null})()}
            <label className="block text-xs text-[#C7DFD4]">নিশ্চিতকরণ লিখুন: <span className="font-mono text-amber-200">MERGE {mergeSourceId||'SOURCE_ID'} INTO {mergeTargetId||'TARGET_ID'}</span><input value={mergeConfirmation} onChange={e=>setMergeConfirmation(e.target.value)} placeholder="উপরের বাক্যটি হুবহু লিখুন" className={inputClass}/></label>
            <button type="button" disabled={mergeBusy||!mergeSourceId||!mergeTargetId||!mergeConfirmation} onClick={handleMergeProviderProfiles} className="px-4 py-2.5 rounded-lg bg-amber-500 disabled:opacity-40 text-[#172016] text-sm font-bold">{mergeBusy?'একত্র করা হচ্ছে…':'প্রোফাইল একত্র করুন'}</button>
            <p className="text-[11px] text-[#9CC0B1]">নিরাপত্তা: মোবাইল নম্বর একই হতে হবে; ভিন্ন অ্যাকাউন্ট থাকলে বা ফোন না মিললে সার্ভার merge আটকে দেবে। মূল ID-এর পরিচয় থাকবে, বুকিং ও রিভিউ মূল ID-তে যাবে এবং Audit Log-এ রেকর্ড হবে।</p>
          </section>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateWorker}
            className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-[#F1F7F4]">নতুন কর্মী / দোকান তৈরি (Admin)</h3>
            <p className="text-[11px] text-[#9CC0B1]">
              একই মোবাইল নম্বর আগে থাকলে স্বয়ংক্রিয়ভাবে বিদ্যমান অ্যাকাউন্টের সাথে লিংক হবে (Phone Deduplication)।
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWrkKind('worker')}
                className={`py-1.5 text-xs font-semibold rounded-xl border ${
                  wrkKind === 'worker'
                    ? 'bg-[#6EE7B7] text-[#05241B] border-[#6EE7B7]'
                    : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                }`}
              >
                কর্মী / মিস্ত্রি
              </button>
              <button
                type="button"
                onClick={() => setWrkKind('shop')}
                className={`py-1.5 text-xs font-semibold rounded-xl border ${
                  wrkKind === 'shop'
                    ? 'bg-[#6EE7B7] text-[#05241B] border-[#6EE7B7]'
                    : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                }`}
              >
                দোকান / ওয়ার্কশপ
              </button>
            </div>
            <ProfileImagePicker value={wrkProfileImage} onChange={setWrkProfileImage} label={wrkKind === 'shop' ? 'দোকান / প্রতিষ্ঠানের প্রোফাইল ছবি' : 'কর্মীর প্রোফাইল ছবি'} />
            <PhonebookContactButton
              onSelectContact={({ name, phone: pickedPhone }) => {
                if (name) setWrkName(name);
                if (pickedPhone) setWrkPhone(pickedPhone);
              }}
            />
            <input
              type="text"
              required
              value={wrkName}
              onChange={(e) => setWrkName(e.target.value)}
              placeholder="নাম / দোকানের নাম *"
              className={inputClass}
            />
            {wrkKind === 'shop' && (
              <input type="text" required minLength={2} value={wrkOwnerName} onChange={(e) => setWrkOwnerName(e.target.value)} placeholder="প্রতিষ্ঠান / দোকানের মালিকের নাম *" className={inputClass} />
            )}
            <input
              type="tel"
              required
              value={wrkPhone}
              onChange={(e) => setWrkPhone(e.target.value)}
              placeholder="মোবাইল 01XXXXXXXXX *"
              className={`${inputClass} font-mono-tabular`}
            />
            <textarea rows={2} value={wrkExtraPhonesText} onChange={(e)=>setWrkExtraPhonesText(e.target.value)} placeholder="অতিরিক্ত যোগাযোগ নম্বর (সর্বমোট ৫টি; কমা/নতুন লাইনে আলাদা করুন)" className={inputClass}/>
            <select
              value={wrkCatId}
              onChange={(e) => setWrkCatId(e.target.value)}
              className={inputClass}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameBn}
                </option>
              ))}
            </select>
            <select
              value={wrkMode}
              onChange={(e) => setWrkMode(e.target.value as ServiceLocationType)}
              className={inputClass}
            >
              <option value="both">Home & Shop উভয়ই</option>
              <option value="home">শুধু Home Service</option>
              <option value="shop">শুধু Shop Service</option>
            </select>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#C7DFD4]">এলাকা / থানা / উপজেলা / ইউনিয়ন *</span>
              <RegistrationLocationSelector selected={wrkSelectedLocation} onChange={(location) => { setWrkSelectedLocation(location); }} onAddressChange={setWrkAddressParts} initialParts={wrkAddressParts} initialCoordinates={wrkGps?{lat:wrkGps.lat,lng:wrkGps.lng}:null} onCoordinatesChange={(point,precision)=>setWrkGps({lat:point.lat,lng:point.lng,precision})} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#C7DFD4]">বিস্তারিত ঠিকানা *</span>
              <input type="text" required value={wrkAddr} onChange={(e) => setWrkAddr(e.target.value)} placeholder="রোড, বাজার, বাসা বা মার্কেটের নাম" className={inputClass} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#C7DFD4]">শুরুর মজুরি (৳)</span>
              <input type="number" min="0" value={wrkRate} onChange={(e) => setWrkRate(e.target.value)} placeholder="সংশ্লিষ্ট ব্যক্তি নিজে পূরণ করবেন" className={`${inputClass} font-mono-tabular`} />
            </label>
            <label className="flex items-center gap-2 text-xs text-[#C7DFD4]"><input type="checkbox" checked={wrkPublicInstitution} onChange={e=>setWrkPublicInstitution(e.target.checked)}/> সরকারি / জনসেবা প্রতিষ্ঠান (যোগাযোগ নম্বর প্রকাশ নয়)</label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-[#C7DFD4]">কাজের সময়সূচি</span><input value={wrkOpeningHours} onChange={e=>setWrkOpeningHours(e.target.value)} className={inputClass}/></label>
            <label className="block space-y-1"><span className="text-xs font-semibold text-[#C7DFD4]">পরিচিতি / সেবা সম্পর্কে বিস্তারিত</span><textarea rows={2} value={wrkBio} onChange={e=>setWrkBio(e.target.value)} className={inputClass}/></label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#C7DFD4]">দক্ষতা / সেবার বিবরণ (কমা দিয়ে)</span>
              <input type="text" value={wrkSkills} onChange={(e) => setWrkSkills(e.target.value)} placeholder="যেমন: ওয়্যারিং, এসি গ্যাস রিফিল, মোটর মেরামত" className={inputClass} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={wrkTravel}
                onChange={(e) => setWrkTravel(e.target.value)}
                placeholder="যাতায়াত ফি ৳"
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl"
            >
              সংরক্ষণ ও যাচাই করুন
            </button>
          </form>

          <div className="lg:col-span-2 min-w-0 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1E4A3A] text-[#9CC0B1]">
                <tr>
                  <th className="px-4 py-3 font-semibold">নাম ও ধরন</th>
                  <th className="px-4 py-3 font-semibold">সার্ভিস মোড</th>
                  <th className="px-4 py-3 font-semibold">অবস্থা</th>
                  <th className="px-4 py-3 font-semibold text-right">যাচাই</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E4A3A]">
                {allProviders.filter((p)=>adminSearchMatches(p.displayName,p.ownerName,p.phoneNormalized,p.id,p.addressBn,...p.categoryIds)).map((p) => (
                  <tr key={p.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#F1F7F4]">{p.displayName}</div>
                      <div className="text-[10px] font-mono text-emerald-300">Provider ID: {p.id}</div>
                      <div className="text-[#8BB3A3] font-mono-tabular">{p.phoneNormalized}</div>
                    </td>
                    <td className="px-4 py-3 text-[#C7DFD4]">{p.serviceMode}</td>
                    <td className="px-4 py-3 font-semibold">
                      <span
                        className={
                          p.verificationStatus === 'verified' ? 'text-[#6EE7B7]' : 'text-emerald-300'
                        }
                      >
                        {p.verificationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <div className="mb-2 text-left min-w-44">
                        <div className="text-[10px] text-[#9CC0B1] mb-1">রিভিউ দায়িত্ব: {p.reviewAssignedToName || 'এখনো বরাদ্দ হয়নি'}</div>
                        <select value={p.reviewAssignedToUserId || ''} onChange={(e) => handleAssignProviderReviewer(p, e.target.value)} className="w-full px-2 py-1 bg-[#081D16] border border-[#235643] rounded-md text-[10px] text-[#F1F7F4]">
                          <option value="">রিভিউয়ার নির্বাচন / বাতিল</option>
                          {users.filter((u) => u.accountStatus === 'active' && (u.role === 'admin' || u.role === 'super_admin')).map((u) => <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>)}
                        </select>
                        {p.reviewAssignedAt && <div className="text-[9px] text-[#8BB3A3] mt-1">বরাদ্দ: {new Date(p.reviewAssignedAt).toLocaleString('bn-BD')}</div>}
                      </div>
                      <button type="button" onClick={()=>handleEditProvider(p)} className="px-2.5 py-1 bg-[#081D16] text-emerald-200 border border-emerald-600/40 rounded-md text-[11px] font-semibold">Edit</button>

                      <button
                        type="button"
                        onClick={() => void handleProviderReviewDecision(p, 'verified')}
                        className="px-2.5 py-1 bg-[#6EE7B7] text-[#05241B] rounded-md text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleProviderReviewDecision(p, 'rejected')}
                        className="px-2.5 py-1 bg-rose-950/60 text-rose-200 border border-rose-500/40 rounded-md text-[11px] font-semibold"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminVerifyProvider(p.id, 'suspended');
                          onRefreshCatalog();
                        }}
                        className="px-2.5 py-1 bg-amber-950/60 text-amber-200 border border-amber-500/40 rounded-md text-[11px] font-semibold"
                      >
                        Suspend
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteProvider(p.id);
                          setNotice(`${p.displayName} তালিকা থেকে মুছে ফেলা হয়েছে।`);
                          onRefreshCatalog();
                          loadAdminData();
                        }}
                        className="px-2.5 py-1 bg-rose-950/60 text-rose-200 border border-rose-500/40 rounded-md text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      {section === 'locations' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAddLocation}
            className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
              <MapPin className="w-4 h-4 text-amber-400" /> {editingLocationId?'পুরোনো লোকেশন সম্পাদনা':'নতুন লোকেশন যোগ করুন'}
            </h3>
            <p className="text-[11px] text-[#9CC0B1]">
              থানা (Police Station) ও উপজেলা আলাদা entity হিসেবে সংরক্ষিত হয়।
            </p>
            <select
              value={locType}
              onChange={(e) => { setLocType(e.target.value); setLocParentId(""); }}
              className={inputClass}
            >
              <option value="division">বিভাগ (Division)</option>
              <option value="district">জেলা (District)</option>
              <option value="police_station">পুলিশ থানা (Police Station)</option>
              <option value="upazila">উপজেলা (Upazila)</option>
              <option value="union">ইউনিয়ন (Union)</option>
              <option value="municipality">পৌরসভা (Municipality)</option>
              <option value="city_corporation">সিটি কর্পোরেশন (City Corporation)</option>
              <option value="ward">ওয়ার্ড (Ward)</option>
              <option value="village">গ্রাম (Village)</option>
              <option value="post_office">পোস্ট অফিস (Master Data)</option>
            </select>
            <input
              type="text"
              required
              value={locNameBn}
              onChange={(e) => setLocNameBn(e.target.value)}
              placeholder="বাংলা নাম *"
              className={inputClass}
            />
            <input
              type="text"
              required
              value={locNameEn}
              onChange={(e) => setLocNameEn(e.target.value)}
              placeholder="English Name *"
              className={inputClass}
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#C7DFD4]">প্যারেন্ট লোকেশন নির্বাচন *</label>
              <input
                type="search"
                value={locParentSearch}
                onChange={(e) => setLocParentSearch(e.target.value)}
                placeholder={locType === 'village' ? 'ইউনিয়নের নাম লিখে খুঁজুন...' : 'প্যারেন্ট লোকেশনের নাম লিখে খুঁজুন...'}
                className={inputClass}
              />
              <select
                required={locType !== 'division'}
                value={locParentId}
                onChange={(e) => setLocParentId(e.target.value)}
                className={inputClass}
              >
                <option value="">প্যারেন্ট লোকেশন নির্বাচন করুন</option>
                {locations
                  .filter((l) => ({division:[],district:["division"],upazila:["district"],police_station:["district"],union:["upazila"],municipality:["upazila"],city_corporation:["district"],ward:["union","municipality","city_corporation"],village:["union","municipality","ward","police_station","upazila"],post_office:["district","upazila","union"]} as Record<string,string[]>)[locType]?.includes(l.location.type))
                  .filter((l) => [l.location.nameBn,l.location.nameEn,l.location.code,l.displayBn,l.displayEn,l.parentContextBn,l.parentContextEn].join(' ').toLocaleLowerCase().includes(locParentSearch.trim().toLocaleLowerCase()))
                  .map((l) => (
                    <option key={l.location.id} value={l.location.id}>
                      {l.location.type === 'union' ? 'ইউনিয়ন: ' : 'Parent: '}{l.displayBn}
                    </option>
                  ))}
              </select>
              <p className="text-[10px] text-[#8BB3A3]">
                {locType === 'village'
                  ? 'গ্রাম যুক্ত করতে সংশ্লিষ্ট উপজেলা/এলাকার সব ইউনিয়ন খুঁজে নির্বাচন করুন।'
                  : 'নাম, ইংরেজি নাম বা কোড লিখে প্যারেন্ট লোকেশন খুঁজুন।'}
              </p>
            </div>
            <input type="text" value={locCode} onChange={e=>setLocCode(e.target.value)} placeholder="লোকেশন কোড (ঐচ্ছিক)" className={inputClass}/>
            <input type="text" value={locAliases} onChange={(e) => setLocAliases(e.target.value)} placeholder="বিকল্প বানান / Aliases (কমা দিয়ে)" className={inputClass}/>
            <div className="grid grid-cols-2 gap-2"><input type="number" step="any" value={locLat} onChange={e=>setLocLat(e.target.value)} placeholder="Latitude (ঐচ্ছিক)" className={inputClass}/><input type="number" step="any" value={locLng} onChange={e=>setLocLng(e.target.value)} placeholder="Longitude (ঐচ্ছিক)" className={inputClass}/></div>
            <select value={locStatus} onChange={e=>setLocStatus(e.target.value as 'active'|'inactive')} className={inputClass}><option value="active">সক্রিয়</option><option value="inactive">নিষ্ক্রিয়</option></select>
            <button type="submit" className="w-full py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-xl">{editingLocationId?'পরিবর্তন সংরক্ষণ করুন':'লোকেশন যোগ করুন'}</button>
            {editingLocationId&&<button type="button" onClick={resetLocationForm} className="w-full py-2.5 text-xs font-semibold border border-rose-500/40 text-rose-200 rounded-xl">সম্পাদনা বাতিল / নতুন লোকেশন</button>}
          </form>

          <div className="lg:col-span-2 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
            <div className="sticky top-0 z-10 bg-[#0D261D] p-3 border-b border-[#1E4A3A]">
              <input type="search" value={locationSearch} onChange={(e)=>setLocationSearch(e.target.value)} placeholder="পুরোনো লোকেশন খুঁজুন: নাম, ইংরেজি নাম, কোড, ধরন, প্যারেন্ট..." className={inputClass}/>
              <div className="mt-1 text-[11px] text-[#9CC0B1]">মোট {locations.length}টি · পাওয়া গেছে {locations.filter((x)=>[x.location.nameBn,x.location.nameEn,x.location.code,x.location.type,x.parentContextBn,x.parentContextEn,...(Array.isArray(x.location.aliases) ? x.location.aliases : [])].join(' ').toLowerCase().includes(locationSearch.toLowerCase())).length}টি</div>
            </div>
            <div className="max-h-[460px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1E4A3A] text-[#9CC0B1] sticky top-0">
                <tr>
                  <th className="px-4 py-3 font-semibold">নাম ও প্যারেন্ট</th>
                  <th className="px-4 py-3 font-semibold">ধরন (Entity)</th>
                  <th className="px-4 py-3 font-semibold">কোড</th><th className="px-4 py-3 font-semibold">বর্তমান অবস্থা</th><th className="px-4 py-3 font-semibold">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E4A3A]">
                {locations.filter((x)=>[x.location.nameBn,x.location.nameEn,x.location.code,x.location.type,x.parentContextBn,x.parentContextEn,...(Array.isArray(x.location.aliases) ? x.location.aliases : [])].join(' ').toLowerCase().includes(locationSearch.toLowerCase())).map((item) => (
                  <tr key={item.location.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-[#F1F7F4]">{item.displayBn}</div>
                      <div className="text-[#8BB3A3]">{item.displayEn}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[#6EE7B7]">{item.location.type}</td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[#8BB3A3]">{item.location.code}</td><td className="px-4 py-2.5"><span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${item.location.status==="inactive"?"bg-rose-500/15 text-rose-200":"bg-emerald-500/15 text-emerald-200"}`}>{item.location.status==="inactive"?"নিষ্ক্রিয়":"সক্রিয়"}</span></td><td className="px-4 py-2.5 space-x-1"><button type="button" onClick={()=>handleEditLocation(item)} className="px-2 py-1 rounded border border-emerald-500/40 text-emerald-200">সম্পাদনা</button><button type="button" onClick={async()=>{try{await api.adminUpdateLocation(item.location.id,{status:item.location.status==="inactive"?"active":"inactive"});loadAdminData();onRefreshCatalog();}catch(e){setError(e instanceof Error?e.message:"Status update failed");}}} className="px-2 py-1 rounded border border-amber-500/40 text-amber-200">{item.location.status==="inactive"?"সক্রিয় করুন":"নিষ্ক্রিয় করুন"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {section === 'users' && (
        <div className="space-y-6"><input type="search" value={adminDirectorySearch} onChange={(e)=>setAdminDirectorySearch(e.target.value)} placeholder="ইউজার/এডমিন খুঁজুন: নাম, মোবাইল, ভূমিকা বা ID" className={inputClass}/>
          <form onSubmit={async e=>{e.preventDefault();try{await api.adminCreateUser({fullName:newUserName,phone:newUserPhone,phoneNumbers:[newUserPhone.trim(),...newUserExtraPhonesText.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)].slice(0,5),password:newUserPassword,role:newUserRole,profileImageUrl:newUserProfileImage||undefined,locationId:newAccountLocationId||null,...newAccountParts,detailedAddress:newAccountDetailedAddress,mapLat:newAccountGps?.lat??null,mapLng:newAccountGps?.lng??null});setNewUserName('');setNewUserPhone('');setNewUserExtraPhonesText('');setNewUserPassword('');setNewUserProfileImage('');setNewAccountLocationId('');setNewAccountParts({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});setNewAccountGps(null);setNewAccountDetailedAddress('');setNewAccountSelectedLocation(null);setNotice('নতুন ইউজার তৈরি হয়েছে।');loadAdminData();}catch(err:unknown){setError(err instanceof Error?err.message:'ইউজার তৈরি ব্যর্থ।');}}} className="bg-[#0D261D] border border-emerald-700/40 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">নতুন ইউজার তৈরি করুন</h3>
            <ProfileImagePicker value={newUserProfileImage} onChange={setNewUserProfileImage} />
            <UnifiedRegistrationFields name={newUserName} onNameChange={setNewUserName} nameId="admin-new-user-name" nameLabel="পূর্ণ নাম *" namePlaceholder="পূর্ণ নাম" phone={newUserPhone} onPhoneChange={setNewUserPhone} phoneId="admin-new-user-phone" phoneLabel="মোবাইল নম্বর *" phonePlaceholder="মোবাইল 01XXXXXXXXX" extraPhonesText={newUserExtraPhonesText} onExtraPhonesChange={setNewUserExtraPhonesText} extraPhonesId="admin-new-user-extra-phones" containerClassName="grid sm:grid-cols-3 gap-2" inputClassName={inputClass} textareaClassName={inputClass} labelClassName="block text-xs font-semibold text-[#C7DFD4] mb-1"/>
            <PhonebookContactButton onSelectContact={({name,phone})=>{setNewUserName(v=>name||v);setNewUserPhone(v=>phone||v);}}/><AccountLocationFields selected={newAccountSelectedLocation} onSelectedChange={item=>{setNewAccountSelectedLocation(item);setNewAccountLocationId(item?.location?.id||'');}} addressParts={newAccountParts} onAddressPartsChange={setNewAccountParts} coordinates={newAccountGps} onCoordinatesChange={setNewAccountGps} detailedAddress={newAccountDetailedAddress} onDetailedAddressChange={setNewAccountDetailedAddress} inputClassName={inputClass}/>
            <div className="grid sm:grid-cols-4 gap-2">
              
              
              <input required minLength={6} type="password" value={newUserPassword} onChange={e=>setNewUserPassword(e.target.value)} placeholder="প্রাথমিক পাসওয়ার্ড" className={inputClass}/>
              
              <div className="flex gap-2"><select value={newUserRole} onChange={e=>setNewUserRole(e.target.value as typeof newUserRole)} className={inputClass}><option value="customer">Customer</option><option value="provider">Provider</option><option value="shop_owner">Shop Owner</option></select><button className="min-h-11 px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold">তৈরি</button></div>
            </div><p className="text-[11px] text-[#9CC0B1]">নতুন account-এ OTP ছাড়াই password login; ফোন নম্বর unverified হিসেবে থাকবে। Elevated Admin role শুধুমাত্র Super Admin তৈরি করতে পারবেন।</p>
          </form>

          {resetReqs.length > 0 && (
            <div className="bg-[#9A3D12]/20 border border-[#C25A27]/50 rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#F1F7F4]">
                অ্যাডমিন-সহায়তা পাসওয়ার্ড রিকভারি অনুরোধ (OTP ছাড়া)
              </h3>
              {resetReqs.map((r) => (
                <div
                  key={r.id}
                  className="bg-[#0D261D] border border-[#1E4A3A] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#F1F7F4]">
                      {r.fullName} ({r.phoneNormalized}) — {r.status}
                    </div>
                    <div className="text-[#9CC0B1]">{r.reason}</div>
                  </div>
                  {r.status === 'pending' && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="অস্থায়ী পাসওয়ার্ড"
                        value={tempPwMap[r.id] || ''}
                        onChange={(e) =>
                          setTempPwMap((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 bg-[#081D16] border border-[#235643] rounded-md text-xs text-[#F1F7F4]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const pw = tempPwMap[r.id] || 'TempPass@2026';
                          await api.adminResetUserPassword(r.userId, pw, r.id);
                          setNotice(`নতুন অস্থায়ী পাসওয়ার্ড সেট হয়েছে (${r.phoneNormalized})।`);
                          loadAdminData();
                        }}
                        className="px-3 py-1.5 bg-[#6EE7B7] text-[#05241B] rounded-md font-bold"
                      >
                        পাসওয়ার্ড রিসেট করুন
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {currentUser.role === 'super_admin' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setError('');
                setNotice('');
                try {
                  await api.adminCreateAdmin({
                    fullName: admName,
                    phone: admPhone,
                    phoneNumbers: [admPhone.trim(), ...admExtraPhonesText.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)].slice(0,5),
                    profileImageUrl: admProfileImage || undefined,
                    email: admEmail.trim() || undefined,
                    password: admPassword,
                    role: admRole,
                    locationId:newAccountLocationId||null,...newAccountParts,detailedAddress:newAccountDetailedAddress,mapLat:newAccountGps?.lat??null,mapLng:newAccountGps?.lng??null,
                  });
                  setAdmName('');
                  setAdmPhone('');
                  setAdmExtraPhonesText('');
                  setAdmProfileImage('');
                  setAdmEmail('');
                  setAdmPassword('');setNewAccountLocationId('');setNewAccountParts({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});setNewAccountGps(null);setNewAccountDetailedAddress('');
                  setNotice('নতুন অ্যাডমিন / ক্রিয়েটর অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।');
                  loadAdminData();
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : 'অ্যাডমিন তৈরি ব্যর্থ।');
                }
              }}
              className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#F1F7F4] flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-400" />
                <span>নতুন অ্যাডমিন / ক্রিয়েটর তৈরি করুন (Super Admin)</span>
              </h3>
              <ProfileImagePicker value={admProfileImage} onChange={setAdmProfileImage} label="অ্যাডমিন / ক্রিয়েটরের প্রোফাইল ছবি" />
              <UnifiedRegistrationFields name={admName} onNameChange={setAdmName} nameId="admin-create-name" nameLabel="পূর্ণ নাম *" namePlaceholder="পূর্ণ নাম *" phone={admPhone} onPhoneChange={setAdmPhone} phoneId="admin-create-phone" phoneLabel="মোবাইল নম্বর *" phonePlaceholder="মোবাইল 01XXXXXXXXX *" extraPhonesText={admExtraPhonesText} onExtraPhonesChange={setAdmExtraPhonesText} extraPhonesId="admin-create-extra-phones" containerClassName="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5" inputClassName="px-3 py-2 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]" phoneClassName="px-3 py-2 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular" textareaClassName="px-3 py-2 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]" labelClassName="block text-xs font-semibold text-[#C7DFD4] mb-1"/>
            <PhonebookContactButton onSelectContact={({name,phone})=>{setAdmName(v=>name||v);setAdmPhone(v=>phone||v);}}/><div className="rounded-xl border border-[#235643] p-3 space-y-2"><div className="text-xs font-bold text-emerald-200">একই ঠিকানা ও GPS ফর্ম</div><RegistrationLocationSelector selected={null} onChange={item=>setNewAccountLocationId(item?.location?.id||'')} initialParts={newAccountParts} onAddressChange={setNewAccountParts} initialCoordinates={newAccountGps} onCoordinatesChange={setNewAccountGps}/><label className="block text-xs font-semibold text-[#C7DFD4]">বিস্তারিত ঠিকানা<textarea rows={2} value={newAccountDetailedAddress} onChange={e=>setNewAccountDetailedAddress(e.target.value)} className={inputClass}/></label><div className="text-[11px] text-[#9CC0B1]">GPS: {newAccountGps?`${newAccountGps.lat.toFixed(6)}, ${newAccountGps.lng.toFixed(6)}`:'নির্ধারিত নয় — কোনো ডিফল্ট স্থান বসানো হবে না'}</div></div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                
                
                
                <input
                  type="email"
                  value={admEmail}
                  onChange={(e) => setAdmEmail(e.target.value)}
                  placeholder="ইমেইল (ঐচ্ছিক)"
                  className="px-3 py-2 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={admPassword}
                  onChange={(e) => setAdmPassword(e.target.value)}
                  placeholder="পাসওয়ার্ড (৬+ অক্ষর) *"
                  className="px-3 py-2 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                />
                <div className="flex gap-2">
                  <select
                    value={admRole}
                    onChange={(e) => setAdmRole(e.target.value as 'admin' | 'super_admin')}
                    className="flex-1 px-2.5 py-2 text-xs bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]"
                  >
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3.5 py-2 text-xs font-semibold bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-lg whitespace-nowrap"
                  >
                    তৈরি করুন
                  </button>
                </div>
              </div>
            </form>
          )}

          {editingUser && (
            <form onSubmit={async (e) => { e.preventDefault(); try {
              await api.adminUpdateUser(editingUser.id,{fullName:editUserName,phone:editUserPhone,profileImageUrl:editUserProfileImage,phoneNumbers:[editUserPhone.trim(),...editUserExtraPhonesText.split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean)].slice(0,5),email:editUserEmail,...editUserParts,locationId:editUserLocationId||null,villageName:editUserVillage||editUserParts.villageName,postOfficeName:editUserPostOffice,postOfficeCode:editUserPostCode,detailedAddress:editUserAddress,mapLat:editUserGps?.lat??null,mapLng:editUserGps?.lng??null});
              setNotice('ব্যবহারকারীর তথ্য সংশোধন হয়েছে।'); setEditingUser(null); await loadAdminData();
            } catch(err) { setError(err instanceof Error ? err.message : 'তথ্য সংশোধন ব্যর্থ হয়েছে।'); } }} className="bg-[#0D261D] border border-amber-500/40 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between"><h3 className="font-bold text-white">ব্যবহারকারীর তথ্য সংশোধন: {editingUser.fullName}</h3><button type="button" onClick={()=>setEditingUser(null)} className="text-xs text-rose-200">বন্ধ করুন</button></div>
              <ProfileImagePicker value={editUserProfileImage} onChange={setEditUserProfileImage} label="প্রোফাইল ছবি পরিবর্তন" />
              <UnifiedRegistrationFields name={editUserName} onNameChange={setEditUserName} nameId="admin-edit-user-name" nameLabel="পূর্ণ নাম *" namePlaceholder="পূর্ণ নাম" phone={editUserPhone} onPhoneChange={setEditUserPhone} phoneId="admin-edit-user-phone" phoneLabel="প্রধান মোবাইল নম্বর *" phonePlaceholder="01XXXXXXXXX" extraPhonesText={editUserExtraPhonesText} onExtraPhonesChange={setEditUserExtraPhonesText} extraPhonesId="admin-edit-user-extra-phones" containerClassName="grid sm:grid-cols-2 lg:grid-cols-3 gap-2" inputClassName={inputClass} textareaClassName={inputClass} labelClassName="block text-xs font-semibold text-[#C7DFD4] mb-1"/><PhonebookContactButton onSelectContact={({name,phone})=>{setEditUserName(v=>name||v);setEditUserPhone(v=>phone||v);}}/><div className="grid sm:grid-cols-2 gap-2"><input type="email" value={editUserEmail} onChange={e=>setEditUserEmail(e.target.value)} placeholder="ইমেইল (ঐচ্ছিক)" className={inputClass}/><input value={editUserVillage} onChange={e=>setEditUserVillage(e.target.value)} placeholder="গ্রাম / মহল্লা" className={inputClass}/><input value={editUserPostOffice} onChange={e=>setEditUserPostOffice(e.target.value)} placeholder="পোস্ট অফিস (পুরোনো রেকর্ড থাকলে)" className={inputClass}/><input value={editUserPostCode} onChange={e=>setEditUserPostCode(e.target.value)} placeholder="পোস্ট কোড (ঐচ্ছিক)" className={inputClass}/></div>
              <AccountLocationFields selected={null} onSelectedChange={item=>setEditUserLocationId(item?.location?.id||'')} addressParts={editUserParts} onAddressPartsChange={setEditUserParts} coordinates={editUserGps || (editingUser.mapLat!=null && editingUser.mapLng!=null ? {lat:Number(editingUser.mapLat),lng:Number(editingUser.mapLng)} : null)} onCoordinatesChange={setEditUserGps} detailedAddress={editUserAddress} onDetailedAddressChange={setEditUserAddress} inputClassName={inputClass}/>
              <div className="flex gap-2"><button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">পরিবর্তন সংরক্ষণ</button><button type="button" onClick={()=>setEditingUser(null)} className="px-4 py-2 rounded-lg border border-[#47715F] text-xs text-white">বাতিল</button></div>
            </form>
          )}

          <section className="space-y-3">
            <h3 className="text-sm font-bold text-white">সকল গ্রাহক ও অ্যাকাউন্ট প্রোফাইল ({users.length})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
              {users.map(u=><article key={u.id} className="rounded-xl border border-[#235643] bg-[#081D16] p-3 flex gap-3">
                {u.profileImageUrl ? <img src={u.profileImageUrl} alt="" className="w-12 h-12 rounded-full object-cover"/> : <div className="w-12 h-12 rounded-full bg-[#123629] flex items-center justify-center">👤</div>}
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-white truncate">{u.fullName}</div>
                  <div className="text-[10px] text-emerald-200">{u.role} · {u.accountStatus}</div>
                  <div className="text-[11px] text-[#C7DFD4]">{u.phoneNormalized}</div>
                  <div className="text-[9px] text-[#8BB3A3] font-mono truncate">ID: {u.id}</div>
                  <button type="button" onClick={()=>{setEditingUser(u);setEditUserName(u.fullName);setEditUserPhone(u.phoneNormalized);setEditUserProfileImage(u.profileImageUrl||'');setEditUserExtraPhonesText((u.phoneNumbers?.length ? u.phoneNumbers : [u.phoneNormalized]).filter(value=>value!==u.phoneNormalized).join(', '));setEditUserEmail(u.email||'');setEditUserVillage(u.villageName||'');setEditUserPostOffice(u.postOfficeName||'');setEditUserPostCode(u.postOfficeCode||'');setEditUserAddress(u.detailedAddress||'');setEditUserLocationId(u.locationId||'');setEditUserParts({divisionId:u.divisionId||'',districtId:u.districtId||'',upazilaId:u.upazilaId||'',policeStationId:u.policeStationId||'',policeStationName:u.policeStationName||'',municipalityId:u.municipalityId||'',cityCorporationId:u.cityCorporationId||'',unionOrAreaId:u.unionOrAreaId||'',wardId:u.wardId||'',wardName:u.wardName||'',localAreaName:u.localAreaName||'',villageName:u.villageName||'',stationName:u.stationName||''});setEditUserGps(u.mapLat!=null&&u.mapLng!=null?{lat:Number(u.mapLat),lng:Number(u.mapLng)}:null);}} className="mt-2 px-2.5 py-1 rounded-md border border-emerald-500/50 text-emerald-200 text-[10px]">প্রোফাইল দেখুন / সম্পাদনা</button>
                </div>
              </article>)}
            </div>
          </section>
          <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-x-auto">
            <div className="px-4 py-3 border-b border-[#1E4A3A] flex items-center gap-2 bg-[#081D16] min-w-[720px]">
              <Users className="w-4 h-4 text-[#6EE7B7]" />
              <span className="text-sm font-bold text-[#F1F7F4]">সকল ব্যবহারকারী ও অ্যাডমিন ({users.length})</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1E4A3A] text-[#9CC0B1]">
                <tr>
                  <th className="px-4 py-3 font-semibold">নাম ও মোবাইল</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">ফোন স্ট্যাটাস</th>
                  <th className="px-4 py-3 font-semibold text-right">সম্পাদনা ও অ্যাকাউন্ট নিয়ন্ত্রণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E4A3A]">
                {users.filter((u)=>adminSearchMatches(u.fullName,u.phoneNormalized,u.id,u.role,u.email)).map((u) => (
                  <tr key={u.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#F1F7F4]">{u.fullName}</div>
                      <div className="text-[10px] font-mono text-emerald-300">User ID: {u.id}</div>
                      <div className="font-mono-tabular text-[#8BB3A3]">{u.phoneNormalized}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#D6EAE1]">
                      {currentUser.role === 'super_admin' && u.id !== currentUser.id ? (
                        <select
                          aria-label={`${u.fullName} রোল`}
                          value={u.role}
                          onChange={async (e) => {
                            await api.adminSetUserRole(u.id, e.target.value);
                            setNotice(`${u.fullName}-এর রোল আপডেট হয়েছে।`);
                            loadAdminData();
                          }}
                          className="px-2 py-1 text-xs bg-[#081D16] border border-[#235643] rounded-md text-[#F1F7F4]"
                        >
                          <option value="customer">customer</option>
                          <option value="provider">provider</option>
                          <option value="shop_owner">shop_owner</option>
                          <option value="admin">admin</option>
                          <option value="super_admin">super_admin</option>
                        </select>
                      ) : (
                        u.role
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#9CC0B1]">{u.phoneVerificationStatus}</td>
                    <td className="px-3 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {(u.role !== 'admin' && u.role !== 'super_admin' || currentUser.role === 'super_admin' || u.id === currentUser.id) && (
                          <button type="button" onClick={()=>{setEditingUser(u);setEditUserName(u.fullName);setEditUserPhone(u.phoneNormalized);setEditUserExtraPhonesText((u.phoneNumbers?.length ? u.phoneNumbers : [u.phoneNormalized]).filter(value=>value!==u.phoneNormalized).join('\n'));setEditUserEmail(u.email||'');setEditUserVillage(u.villageName||'');setEditUserPostOffice(u.postOfficeName||'');setEditUserPostCode(u.postOfficeCode||'');setEditUserAddress(u.detailedAddress||'');setEditUserParts({divisionId:u.divisionId||'',districtId:u.districtId||'',upazilaId:u.upazilaId||'',policeStationId:u.policeStationId||'',policeStationName:u.policeStationName||'',municipalityId:u.municipalityId||'',cityCorporationId:u.cityCorporationId||'',unionOrAreaId:u.unionOrAreaId||'',wardId:u.wardId||'',wardName:u.wardName||'',localAreaName:u.localAreaName||'',villageName:u.villageName||'',stationName:u.stationName||''});setEditUserGps(u.mapLat!=null&&u.mapLng!=null?{lat:Number(u.mapLat),lng:Number(u.mapLng)}:null);setEditUserLocationId(u.locationId||'');}} className="px-2.5 py-1 rounded-md border border-sky-500/50 text-sky-200">Edit</button>
                        )}
                        {u.role !== 'super_admin' && (u.role !== 'admin' || currentUser.role === 'super_admin') && u.id !== currentUser.id && !u.archivedAt && (
                          <button type="button" onClick={async()=>{if(!window.confirm('এই অ্যাকাউন্টটি তালিকা থেকে আর্কাইভ করবেন? পরে Restore করা যাবে।'))return;try{await api.adminArchiveUser(u.id,true);setNotice('অ্যাকাউন্টটি আর্কাইভ হয়েছে।');await loadAdminData();}catch(err){setError(err instanceof Error?err.message:'আর্কাইভ ব্যর্থ হয়েছে।');}}} className="px-2.5 py-1 rounded-md border border-rose-500/50 text-rose-200">বাদ দিন</button>
                        )}
                        {u.archivedAt && (u.role !== 'admin' || currentUser.role === 'super_admin') && (
                          <button type="button" onClick={async()=>{try{await api.adminArchiveUser(u.id,false);setNotice('অ্যাকাউন্ট পুনরুদ্ধার হয়েছে।');await loadAdminData();}catch(err){setError(err instanceof Error?err.message:'পুনরুদ্ধার ব্যর্থ হয়েছে।');}}} className="px-2.5 py-1 rounded-md border border-emerald-500/50 text-emerald-200">Restore</button>
                        )}
                        {u.role !== 'super_admin' && !u.archivedAt && (
                          <button type="button" onClick={async()=>{try{const next=u.accountStatus==='suspended'?'active':'suspended';await api.adminSetUserStatus(u.id,next);await loadAdminData();}catch(err){setError(err instanceof Error?err.message:'স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে।');}}} className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${u.accountStatus==='suspended'?'bg-[#6EE7B7] text-[#05241B]':'bg-rose-950/60 text-rose-200 border border-rose-500/40'}`}>{u.accountStatus==='suspended'?'Reactivate':'Suspend'}</button>
                        )}
                      </div>
                      {u.archivedAt && <div className="mt-1 text-[10px] text-emerald-300">আর্কাইভ করা</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'complaints' && (
        <div className="space-y-3">
          {complaints.length === 0 && (
            <div className="rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-5 text-sm text-[#BBD6CB]">
              বর্তমানে কোনো অভিযোগ বা বিরোধের টিকেট নেই।
            </div>
          )}
          {complaints.map((t) => (
            <div key={t.id} className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono-tabular font-bold text-[#F1F7F4]">
                  {t.ticketNo} · {t.customerName} ({t.phoneNormalized})
                </span>
                <span className={`font-semibold ${t.status === 'resolved' ? 'text-emerald-300' : 'text-emerald-300'}`}>{t.status}</span>
              </div>
              <div className="text-xs text-amber-200">রিভিউ দায়িত্ব: {t.assignedToName || users.find(u=>u.id===t.assignedTo)?.fullName || 'এখনো কোনো Admin বরাদ্দ হয়নি'}</div>
              {currentUser.role === 'super_admin' && <label className="block text-xs text-[#9CC0B1]">রিভিউয়ার পরিবর্তন<select value={t.assignedTo || ''} onChange={async e=>{try{await api.adminAssignComplaint(t.id,e.target.value);setNotice('অভিযোগের রিভিউ দায়িত্ব পরিবর্তন হয়েছে।');await loadAdminData();}catch(err){setError(err instanceof Error?err.message:'রিভিউয়ার বরাদ্দ ব্যর্থ হয়েছে।');}}} className="mt-1 w-full px-3 py-2 bg-[#081D16] border border-[#235643] rounded-lg text-white">{users.filter(u=>u.accountStatus==='active'&&u.role==='admin'&&!u.archivedAt).map(u=><option key={u.id} value={u.id}>{u.fullName}</option>)}</select></label>}
              {t.bookingId && <div className="text-xs text-sky-300">সংশ্লিষ্ট বুকিং: {t.bookingId}</div>}
              {t.providerName && <div className="text-xs text-[#9CC0B1]">সংশ্লিষ্ট সেবাদাতা: {t.providerName}</div>}
              {t.workCompletedAt && <div className="text-xs text-emerald-300">কাজ সম্পন্ন: {new Date(t.workCompletedAt).toLocaleString('bn-BD')}</div>}
              {!t.workCompletedAt && (t.completionConfirmedByUserIds || []).length > 0 && <div className="text-xs text-emerald-300">কাজ সম্পন্ন নিশ্চিতকরণ: {(t.completionConfirmedByUserIds || []).length} পক্ষ</div>}
              <div className="text-sm font-bold text-[#F1F7F4]">{t.subject}</div>
              <p className="text-xs leading-6 text-[#BBD6CB]">{t.message}</p>
              {(t.replies || []).map((reply, index) => (
                <div key={index} className="rounded-lg border border-[#235643] bg-[#081D16] p-3">
                  <div className="text-[11px] font-bold text-[#6EE7B7]">{reply.actorName} · {new Date(reply.timestamp).toLocaleString('bn-BD')}</div>
                  <p className="mt-1 text-xs text-[#D6E8DF]">{reply.message}</p>
                </div>
              ))}
              {t.status !== 'resolved' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {t.status !== 'in_review' && (
                    <button type="button" onClick={async () => {
                      await api.adminReplyComplaint(t.id, 'অ্যাডমিন বিষয়টি পর্যালোচনার জন্য গ্রহণ করেছেন।', 'in_review');
                      await loadAdminData();
                    }} className="px-3 py-2 text-xs font-bold border border-amber-400/50 text-amber-200 rounded-lg">
                      পর্যালোচনা শুরু
                    </button>
                  )}
                  <button type="button" onClick={async () => {
                    const decision = window.prompt('বিরোধের বিষয়ে আপনার পর্যালোচনা ও সিদ্ধান্ত লিখুন:');
                    if (decision === null || !decision.trim()) return;
                    await api.adminReplyComplaint(t.id, decision.trim(), 'resolved');
                    await loadAdminData();
                  }} className="px-3 py-2 text-xs font-bold bg-[#6EE7B7] text-[#05241B] rounded-lg">
                    সিদ্ধান্ত লিখে সমাধান করুন
                  </button>
                </div>
              )}
            </div>
          ))}
          </div>
      )}


      {section === 'reviewInbox' && (
        <div className="bg-[#0D261D] border border-amber-500/40 rounded-2xl p-4 sm:p-5 space-y-4"><input type="search" value={adminDirectorySearch} onChange={(e)=>setAdminDirectorySearch(e.target.value)} placeholder="Pending Review খুঁজুন: নাম, ফোন বা Profile ID" className={inputClass}/>
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-base font-bold text-white">Pending Review Inbox ({pendingReviewProviders.length} / {pendingReviewTotal})</h3><p className="text-xs text-[#9CC0B1] mt-1">সব Admin সম্পূর্ণ অপেক্ষমাণ তালিকা দেখতে পাবেন। তবে অনুমোদন/বাতিল করতে দায়িত্বপ্রাপ্ত Admin হতে হবে; Super Admin সবগুলো পরিচালনা করতে পারবেন।</p></div><button type="button" onClick={() => void loadPendingReviewProviders()} disabled={pendingReviewLoading} className="px-3 py-2 rounded-lg text-xs font-bold bg-[#6EE7B7] text-[#05241B] disabled:opacity-50">{pendingReviewLoading ? 'লোড হচ্ছে...' : 'তালিকা রিফ্রেশ'}</button></div>
          {pendingReviewError && <p className="text-sm text-rose-300">তালিকা লোড হয়নি: {pendingReviewError}</p>}
          {pendingReviewLoading && pendingReviewProviders.length===0 ? <p className="text-sm text-[#9CC0B1]">অপেক্ষমাণ তালিকা লোড হচ্ছে...</p> : pendingReviewProviders.length===0 ? <p className="text-sm text-[#9CC0B1]">{pendingReviewTotal > 0 ? `সার্ভার ${pendingReviewTotal}টি অপেক্ষমাণ প্রোফাইলের সংখ্যা জানিয়েছে, কিন্তু তালিকায় কোনো প্রোফাইল ফেরত আসেনি। এটি ডেটা/সিঙ্ক সমস্যা হতে পারে—তালিকা রিফ্রেশ করুন; সমস্যা থাকলে Super Admin-কে জানান।` : 'সার্ভারে বর্তমানে কোনো অপেক্ষমাণ রিভিউ পাওয়া যায়নি।'}</p> : pendingReviewProviders.filter((p)=>adminSearchMatches(p.displayName,p.phoneNormalized,p.id,p.addressBn,...(p.categoryIds ?? []))).map(p=>(
            <div key={p.id} className="rounded-xl border border-[#235643] bg-[#081D16] p-4 space-y-3">
              <div className="flex flex-wrap justify-between gap-2"><div><div className="font-bold text-white">{p.displayName} <span className="text-emerald-300 text-xs">({p.entityKind==='shop'?'দোকান':'কর্মী'})</span></div>
                <div className="text-[10px] font-mono text-[#6EE7B7]">প্রোফাইল ID: {p.id}</div><div className="text-xs text-[#9CC0B1]">{p.phoneNormalized}</div><div className="text-xs text-amber-200 mt-1">রিভিউ দায়িত্ব: {p.reviewAssignedToName || 'এখনো বরাদ্দ হয়নি'}</div><div className="text-xs text-[#9CC0B1] mt-1">{p.addressBn||'ঠিকানা দেওয়া নেই'}</div></div><div className="text-xs text-emerald-300">জমা: {new Date(p.createdAt).toLocaleString('bn-BD')}</div></div>
              {p.profileClaimReviewStatus === 'pending_manual_review' && p.possibleDuplicateProviderId && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 text-xs text-amber-100">
                  একই নম্বরে একটি পুরোনো কমিউনিটি প্রোফাইল পাওয়া গেছে (ID: <span className="font-mono">{p.possibleDuplicateProviderId}</span>)।
                  মোবাইল নম্বর Unverified—মালিকানা যাচাই ছাড়া পুরোনো প্রোফাইলের সঙ্গে Merge/Link করবেন না।
                </div>
              )}
              <div className="text-xs text-[#C7DFD4]">পরিচিতি: {p.bioBn||'নেই'} · দক্ষতা: {(p.skills||[]).join(', ')||'উল্লেখ নেই'}</div>
              <label className="block text-xs text-[#9CC0B1]">রিভিউ দায়িত্ব বরাদ্দ<select value={p.reviewAssignedToUserId||''} onChange={e=>handleAssignProviderReviewer(p,e.target.value)} className="mt-1 w-full px-2 py-2 bg-[#0D261D] border border-[#235643] rounded-md text-white"><option value="">Unassigned</option>{users.filter(u=>u.accountStatus==='active'&&(u.role==='admin'||u.role==='super_admin')).map(u=><option key={u.id} value={u.id}>{u.fullName}</option>)}</select></label>
              <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>handleEditProvider(p)} className="px-3 py-2 text-xs rounded-lg border border-sky-500/50 text-sky-200">তথ্য সম্পাদনা</button><button type="button" onClick={async()=>{try{await api.adminVerifyProvider(p.id,'verified');setNotice('অনুমোদন সম্পন্ন হয়েছে।');await loadPendingReviewProviders();await loadAdminData();onRefreshCatalog();}catch(err){setError(err instanceof Error?err.message:'অনুমোদন ব্যর্থ');}}} disabled={Boolean(p.reviewAssignedToUserId && p.reviewAssignedToUserId !== currentUser.id && currentUser.role !== 'super_admin')} className="px-3 py-2 text-xs rounded-lg bg-[#6EE7B7] text-[#05241B] font-bold disabled:opacity-40 disabled:cursor-not-allowed">অনুমোদন</button><button type="button" onClick={async()=>{const reason=window.prompt('বাতিলের কারণ লিখুন (ঐচ্ছিক)');if(reason===null)return;try{await api.adminVerifyProvider(p.id,'rejected',reason.trim());setNotice('রিভিউ বাতিল করা হয়েছে।');await loadPendingReviewProviders();await loadAdminData();onRefreshCatalog();}catch(err){setError(err instanceof Error?err.message:'বাতিল ব্যর্থ');}}} disabled={Boolean(p.reviewAssignedToUserId && p.reviewAssignedToUserId !== currentUser.id && currentUser.role !== 'super_admin')} className="px-3 py-2 text-xs rounded-lg border border-rose-500/50 text-rose-200 disabled:opacity-40 disabled:cursor-not-allowed">বাতিল / Reject</button></div>
            </div>
          ))}
        </div>
      )}

      {section === 'provider-candidates' && (
        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4"><input type="search" value={adminDirectorySearch} onChange={(e)=>setAdminDirectorySearch(e.target.value)} placeholder="নতুন প্রতিষ্ঠান/সেবাদাতা খুঁজুন: নাম, ফোন বা ID" className={inputClass}/>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#F1F7F4]">নতুন প্রতিষ্ঠান ও সেবাদাতা যাচাই · মোট {providerCandidates.length} · অপেক্ষমাণ {providerCandidates.filter((item) => item.status === 'pending_review').length}</h3>
            <button type="button" onClick={loadAdminData} className="px-3 py-1.5 text-xs rounded-lg border border-[#235643] text-[#C7DFD4]">রিফ্রেশ</button>
          </div>
          <p className="text-xs text-[#9CC0B1]">প্রাথমিকভাবে অনুমোদিত: {providerCandidates.filter((item) => item.status === 'approved').length} · বাতিল: {providerCandidates.filter((item) => item.status === 'rejected').length}। পাবলিক ডিরেক্টরি থেকে পাওয়া প্রার্থীদের তথ্য, ক্যাটাগরি ও সম্ভাব্য ডুপ্লিকেট এখানে পর্যালোচনা করুন। উৎস, ঠিকানা ও অবস্থান যাচাই না হওয়া পর্যন্ত প্রার্থী লাইভ তালিকা/ম্যাপে যাবে না। মালিকানা বা লাইসেন্স যাচাইকে বাধ্যতামূলক ধরা হচ্ছে না। অজানা GPS-কে বানানো স্থানাঙ্কে রূপান্তর করা হয় না।</p>
          {providerCandidates.length === 0 ? <p className="text-xs text-[#9CC0B1]">এখন কোনো নতুন প্রার্থী নেই।</p> : providerCandidates.filter((item)=>adminSearchMatches(item.displayName,item.phone,item.id,item.address,...(item.categoryIds ?? []))).map((item) => (
            <div key={item.id} className="rounded-xl border border-[#235643] bg-[#081D16] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-[#F1F7F4]">{item.displayName}</div>
                <span className={`text-[11px] font-semibold ${item.status === 'approved' ? 'text-emerald-300' : item.status === 'rejected' ? 'text-rose-300' : 'text-amber-300'}`}>{item.status === 'pending_review' ? 'তথ্য যাচাই অপেক্ষমাণ' : item.status === 'approved' ? 'প্রাথমিকভাবে অনুমোদিত · লাইভ নয়' : 'বাতিল'}</span>
              </div>
              <div className="text-xs text-[#C7DFD4]">ক্যাটাগরি: {(item.categoryIds || []).map((id) => categories.find((cat) => cat.id === id)?.nameBn || id).join(" · ") || item.categoryLabel} · ঠিকানা: {item.address}</div>{item.duplicateOfProviderId && <div className="text-xs text-amber-300">সম্ভাব্য ডুপ্লিকেট — বিদ্যমান প্রোফাইল: {item.duplicateOfProviderId}</div>}
              <div className="text-xs text-[#9CC0B1]">ফোন: {item.phone || 'যাচাই প্রয়োজন'} · GPS: {item.coordinateAccuracy === 'gps' ? 'নির্ভুল GPS' : item.coordinateAccuracy === 'area' ? 'এলাকাভিত্তিক' : 'এখনো নিশ্চিত নয়'}</div>
              <div className="text-xs text-[#9CC0B1]">তথ্যসূত্র: {item.source} · {item.notes}</div>
              <div className="text-[11px] text-amber-200/90">এই নামটি প্রার্থী তালিকায় এসেছে কারণ রেকর্ডে একটি তথ্যসূত্র/ডিরেক্টরি উৎস সংরক্ষিত আছে। উৎসের নাম, লিংক, ঠিকানা, ফোন ও ক্যাটাগরি মিলিয়ে দেখুন। এই তালিকা নিজে থেকে লাইভ প্রোফাইল নয়।</div>
              {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-emerald-300 underline break-all">তথ্যসূত্র খুলুন</a>}
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={()=>{setWrkKind(item.entityKind);setWrkName(item.displayName);setWrkOwnerName('');setWrkPhone(item.phone||'');setWrkExtraPhonesText('');setWrkAddr(item.address||'');setWrkCatId((item.categoryIds||[]).find(id=>categories.some(c=>c.id===id))||'');setWrkProfileImage('');setWrkSelectedLocation(null);setWrkAddressParts({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});if(item.lat!=null&&item.lng!=null)setMapPickerPoint({lat:item.lat,lng:item.lng});setSection('providers');setNotice('প্রার্থীর তথ্য কর্মী/দোকান তৈরির ফর্মে নেওয়া হয়েছে। তথ্য যাচাই ও প্রয়োজনীয় ঘর পূরণ করে সংরক্ষণ করুন।');window.scrollTo({top:0,behavior:'smooth'});}} className="px-3 py-1.5 text-xs rounded-lg border border-cyan-500/40 text-cyan-200">সঠিক প্রোফাইল তৈরির ফর্মে নিন</button>
                <button type="button" onClick={async () => { await api.adminReviewProviderCandidate(item.id, 'pending_review'); await loadAdminData(); setNotice('প্রার্থীকে যাচাই অপেক্ষমাণ রাখা হয়েছে।'); }} className="px-3 py-1.5 text-xs rounded-lg border border-amber-500/40 text-amber-200">অপেক্ষমাণ রাখুন</button>
                <button type="button" onClick={async () => { await api.adminReviewProviderCandidate(item.id, 'approved'); await loadAdminData(); setNotice('প্রার্থী প্রাথমিকভাবে অনুমোদিত হয়েছে; এটি মালিকানা/লাইসেন্স যাচাই বা লাইভ প্রকাশ বোঝায় না।'); }} className="px-3 py-1.5 text-xs rounded-lg bg-[#7DE0C1] text-[#05241B]">প্রাথমিক অনুমোদন</button>
                <button type="button" onClick={async () => { await api.adminReviewProviderCandidate(item.id, 'rejected'); await loadAdminData(); setNotice('প্রার্থী বাতিল করা হয়েছে।'); }} className="px-3 py-1.5 text-xs rounded-lg border border-rose-500/40 text-rose-200">বাতিল</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'reviews' && (
        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400" />
              <span>গ্রাহক রিভিউ ও রেটিং মডারেশন ({reviewsList.length})</span>
            </h3>
          </div>
          {reviewsList.length === 0 ? (
            <p className="text-xs text-[#9CC0B1]">এখনো কোনো রিভিউ জমা হয়নি।</p>
          ) : (
            <div className="space-y-3">
              {reviewsList.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-[#081D16] border border-[#1B4636] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#F1F7F4]">{rev.providerName || rev.providerId}</span>
                      <span className="text-[#8BB3A3]">· গ্রাহক: {rev.customerName}</span>
                      <span className="text-amber-400 font-bold font-mono-tabular">
                        {rev.rating}★
                      </span>
                      <span
                        className={`font-semibold ${
                          rev.moderationStatus === 'approved' ? 'text-[#6EE7B7]' : 'text-rose-300'
                        }`}
                      >
                        [{rev.moderationStatus === 'approved' ? 'প্রকাশিত' : 'লুকানো'}]
                      </span>
                    </div>
                    <p className="text-xs text-[#C7DFD4]">{rev.comment}</p>
                    <div className="text-[11px] text-[#789D8D] font-mono-tabular">
                      বুকিং #{rev.bookingId} · {new Date(rev.createdAt).toLocaleString('bn-BD')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const next = rev.moderationStatus === 'approved' ? 'hidden' : 'approved';
                        await api.adminModerateReview(rev.id, next);
                        setNotice(
                          next === 'approved'
                            ? 'রিভিউটি প্রোফাইলে পুনরায় প্রকাশিত হয়েছে।'
                            : 'রিভিউটি লুকানো হয়েছে এবং প্রোভাইডারের গড় রেটিং হালনাগাদ হয়েছে।'
                        );
                        onRefreshCatalog();
                        loadAdminData();
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                        rev.moderationStatus === 'approved'
                          ? 'bg-rose-950/70 text-rose-200 border border-rose-500/40'
                          : 'bg-[#6EE7B7] text-[#05241B]'
                      }`}
                    >
                      {rev.moderationStatus === 'approved' ? 'লুকান (Hide)' : 'প্রকাশ করুন (Approve)'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'audit' && (
        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#081D16] border-b border-[#1E4A3A] text-[#9CC0B1]">
              <tr>
                <th className="px-4 py-3 font-semibold">সময়</th>
                <th className="px-4 py-3 font-semibold">অ্যাক্টর</th>
                <th className="px-4 py-3 font-semibold">অ্যাকশন</th>
                <th className="px-4 py-3 font-semibold">বিবরণ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E4A3A]">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#113327]">
                  <td className="px-4 py-2.5 font-mono-tabular text-[#8BB3A3] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('bn-BD')}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#F1F7F4]">
                    {log.actorName} ({log.actorRole})
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-emerald-300">{log.action}</td>
                  <td className="px-4 py-2.5 text-[#C7DFD4]">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {section === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              setNotice('');
              try {
                if (ntcEditingId) {
                  await api.updateNotice(ntcEditingId, {
                    titleBn: ntcTitleBn,
                    titleEn: ntcTitleEn || undefined,
                    bodyBn: ntcBodyBn || ntcTitleBn,
                    priority: ntcPriority,
                    pinned: ntcPinned,
                    isActive: ntcActive,
                  });
                  setNotice('নোটিশটি সফলভাবে আপডেট হয়েছে।');
                } else {
                  await api.createNotice({
                    titleBn: ntcTitleBn,
                    titleEn: ntcTitleEn || undefined,
                    bodyBn: ntcBodyBn || ntcTitleBn,
                    priority: ntcPriority,
                    pinned: ntcPinned,
                    isActive: ntcActive,
                  });
                  setNotice('নতুন স্ক্রলযোগ্য নোটিশ সফলভাবে যুক্ত হয়েছে।');
                }
                setNtcEditingId(null);
                setNtcTitleBn('');
                setNtcTitleEn('');
                setNtcBodyBn('');
                setNtcPriority('normal');
                setNtcPinned(false);
                setNtcActive(true);
                await loadAdminData();
                onNoticesUpdated?.();
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'নোটিশ সংরক্ষণ করা যায়নি।');
              }
            }}
            className="lg:col-span-5 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-400" />
                <span>{ntcEditingId ? 'নোটিশ এডিট করুন' : 'নতুন স্ক্রলযোগ্য নোটিশ যুক্ত করুন'}</span>
              </h3>
              {ntcEditingId && (
                <button
                  type="button"
                  onClick={() => {
                    setNtcEditingId(null);
                    setNtcTitleBn('');
                    setNtcTitleEn('');
                    setNtcBodyBn('');
                    setNtcPriority('normal');
                    setNtcPinned(false);
                    setNtcActive(true);
                  }}
                  className="text-xs font-semibold text-[#9CC0B1] hover:text-white"
                >
                  নতুন ফর্ম
                </button>
              )}
            </div>

            <div>
              <label htmlFor="ntc-title-bn" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                নোটিশের শিরোনাম (বাংলা) *
              </label>
              <input
                id="ntc-title-bn"
                type="text"
                required
                value={ntcTitleBn}
                onChange={(e) => setNtcTitleBn(e.target.value)}
                placeholder="যেমন: আজ শুক্রবার সকল ইলেকট্রিক ও এসি হোম সার্ভিস চালু আছে"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="ntc-title-en" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                English Title (ঐচ্ছিক)
              </label>
              <input
                id="ntc-title-en"
                type="text"
                value={ntcTitleEn}
                onChange={(e) => setNtcTitleEn(e.target.value)}
                placeholder="Optional English headline for EN mode"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="ntc-body-bn" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                বিস্তারিত বার্তা
              </label>
              <textarea
                id="ntc-body-bn"
                rows={3}
                value={ntcBodyBn}
                onChange={(e) => setNtcBodyBn(e.target.value)}
                placeholder="ব্যবহারকারীদের জন্য বিস্তারিত ঘোষণা লিখুন..."
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ntc-priority" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  গুরুত্ব (Priority)
                </label>
                <select
                  id="ntc-priority"
                  value={ntcPriority}
                  onChange={(e) => setNtcPriority(e.target.value as NoticePriority)}
                  className={inputClass}
                >
                  <option value="normal">সাধারণ (Normal)</option>
                  <option value="important">গুরুত্বপূর্ণ (Important)</option>
                  <option value="urgent">জরুরি (Urgent)</option>
                </select>
              </div>
              <div className="flex flex-col justify-end gap-2 pb-1 text-xs">
                <label className="flex items-center gap-2 text-[#D6EAE1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ntcPinned}
                    onChange={(e) => setNtcPinned(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <span>শুরুতে পিন করুন</span>
                </label>
                <label className="flex items-center gap-2 text-[#D6EAE1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ntcActive}
                    onChange={(e) => setNtcActive(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  <span>স্ক্রল বারে দেখান (Active)</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl"
            >
              {ntcEditingId ? 'নোটিশ আপডেট করুন' : 'নোটিশ প্রকাশ করুন'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-3">
            <h3 className="text-base font-bold text-[#F1F7F4] border-b border-[#1E4A3A] pb-3">
              সকল নোটিশ ({noticesList.length})
            </h3>
            {noticesList.length === 0 ? (
              <p className="text-xs text-[#9CC0B1] py-8 text-center">কোনো নোটিশ তৈরি করা হয়নি।</p>
            ) : (
              <div className="divide-y divide-[#1E4A3A]">
                {noticesList.map((n) => (
                  <div key={n.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8BB3A3]">
                        <span
                          className={
                            n.priority === 'urgent'
                              ? 'text-rose-300 font-bold'
                              : n.priority === 'important'
                                ? 'text-emerald-300 font-bold'
                                : 'text-[#6EE7B7] font-semibold'
                          }
                        >
                          {n.priority}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={n.isActive ? 'text-[#6EE7B7] font-semibold' : 'text-[#789D8D]'}>
                          {n.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                        </span>
                        {n.pinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-emerald-300 font-semibold">
                              <Pin className="w-3 h-3" /> পিন করা
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[#F1F7F4]">{n.titleBn}</div>
                      <div className="text-xs text-[#BBD6CB] line-clamp-2">{n.bodyBn}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.updateNotice(n.id, { isActive: !n.isActive });
                          await loadAdminData();
                          onNoticesUpdated?.();
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#081D16] text-[#D6EAE1] border border-[#235643] rounded-md hover:border-emerald-400"
                      >
                        {n.isActive ? 'লুকান' : 'চালু করুন'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNtcEditingId(n.id);
                          setNtcTitleBn(n.titleBn);
                          setNtcTitleEn(n.titleEn || '');
                          setNtcBodyBn(n.bodyBn);
                          setNtcPriority(n.priority);
                          setNtcPinned(n.pinned);
                          setNtcActive(n.isActive);
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 bg-[#9A3D12]/30 border border-[#C25A27]/50 rounded-md inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" /> এডিট
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.deleteNotice(n.id);
                          setNotice('নোটিশটি মুছে ফেলা হয়েছে।');
                          await loadAdminData();
                          onNoticesUpdated?.();
                        }}
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-md inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> মুছুন
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'publish' && (
        <div className="space-y-5">
          <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#6EE7B7]" />
              <h3 className="text-base font-bold text-[#F1F7F4]">
                পাবলিশ ও ফ্রি হোস্টিং গাইড (Publish &amp; Free Hosting Guide)
              </h3>
            </div>
            <p className="text-xs text-[#BBD6CB] leading-relaxed">
              সফটওয়্যারটি প্রোডাকশন বিল্ড (<span className="font-mono-tabular text-[#6EE7B7]">npm run build &amp;&amp; npm start</span>) ও ক্লাউড হোস্টিংয়ের জন্য সম্পূর্ণ প্রস্তুত।
            </p>

            <div className="bg-[#9A3D12]/20 border border-[#C25A27]/60 rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-amber-200">
                কেন AI Studio-তে Publish দিলে &ldquo;Step 1: Confirm project and billing&rdquo; দেখায়?
              </div>
              <p className="text-xs text-[#E4EDE8] leading-relaxed">
                Google AI Studio-র <strong>Publish</strong> বাটনটি আপনার অ্যাপকে Google Cloud Run-এ হোস্ট করে। Google Cloud Run ব্যবহার করতে হলে একটি Google Cloud Project এবং তার সাথে Billing Account (বিনামূল্যের ফ্রি টায়ার কোটা থাকলেও) লিংক করা থাকতে হয়—এটি Google Cloud-এর নিয়ম, কোনো কোডের ত্রুটি নয়।
              </p>
              <p className="text-xs text-[#BBD6CB] leading-relaxed">
                • Billing-যুক্ত প্রজেক্ট থাকলে Step 1-এ সেটি সিলেক্ট করে <strong>Continue</strong> দিন (Cloud Run-এর ফ্রি কোটায় সাধারণ ব্যবহারে কোনো চার্জ কাটবে না)।<br />
                • কোনো বিলিং/কার্ড না থাকলে নিচের <strong>Render.com Free Tier</strong> অথবা AI Studio-র <strong>Share</strong> লিংক ব্যবহার করুন।
              </p>
            </div>

            <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-4 space-y-2">
              <div className="text-xs font-bold text-[#F1F7F4]">
                ১. তাৎক্ষণিক শেয়ার লিংক (কোনো বিলিং ছাড়া প্রিভিউ শেয়ার)
              </div>
              <p className="text-xs text-[#9CC0B1]">
                টেস্টিং বা ব্যবহারকারীদের সাথে লিংক শেয়ার করতে AI Studio-র উপরের <strong>Share</strong> ব্যবহার করুন। অ্যাডমিন কোড ও AI ফিচারের জন্য Settings -&gt; Secrets-এ <span className="font-mono-tabular text-[#6EE7B7]">ADMIN_SETUP_CODE</span> এবং <span className="font-mono-tabular text-[#6EE7B7]">GEMINI_API_KEY</span> যুক্ত রাখুন।
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <code className="px-3 py-1.5 bg-[#0D261D] border border-[#235643] rounded-lg text-xs font-mono-tabular text-[#6EE7B7] break-all">
                  {typeof window !== 'undefined' ? window.location.origin : ''}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined' && navigator.clipboard) {
                      navigator.clipboard.writeText(window.location.origin);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2000);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-lg inline-flex items-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedUrl ? 'কপি হয়েছে' : 'URL কপি করুন'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-4 space-y-1.5">
                <div className="font-bold text-[#F1F7F4]">২. Render.com Free Tier (কোনো কার্ড/বিলিং ছাড়াই ফ্রি)</div>
                <p className="text-[#9CC0B1] leading-relaxed">
                  প্রজেক্টটি ডাউনলোড করে GitHub-এ আপলোড করুন, তারপর Render.com-এ <strong>New Blueprint</strong> নির্বাচন করলেই সাথে থাকা <span className="font-mono-tabular text-[#6EE7B7]">render.yaml</span> দিয়ে সম্পূর্ণ ফ্রি HTTPS লাইভ ওয়েবসাইট চালু হয়ে যাবে।
                </p>
                <div className="font-mono-tabular text-[11px] text-[#D6EAE1] pt-1">
                  Build: npm install &amp;&amp; npm run build · Start: npm start
                </div>
              </div>

              <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-4 space-y-1.5">
                <div className="font-bold text-[#F1F7F4]">৩. Render Preview + Neon PostgreSQL</div>
                <p className="text-[#9CC0B1] leading-relaxed">
                  সেবা বন্ধু (চারু)-এর বর্তমান Preview পরিবেশ Render-এ চলে এবং স্থায়ী ডেটা Neon PostgreSQL-এ সংরক্ষিত হয়। DATABASE_URL ও GEMINI_API_KEY শুধু Render Environment-এ রাখুন; Frontend বা GitHub-এ কোনো Secret প্রকাশ করবেন না।
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingProvider && (
        <div className="fixed inset-0 z-[100] bg-black/80 overflow-y-auto p-2 sm:p-5" role="dialog" aria-modal="true" aria-label="কর্মী বা দোকানের সম্পূর্ণ তথ্য সম্পাদনা">
          <form onSubmit={handleSaveProviderEdit} className="mx-auto my-2 max-w-5xl bg-[#0D261D] border border-amber-500/50 rounded-2xl p-4 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex justify-between items-start gap-3 border-b border-[#235643] pb-3"><div><h2 className="text-lg font-bold text-white">কর্মী / দোকানের সম্পূর্ণ তথ্য সম্পাদনা</h2><p className="text-xs text-[#9CC0B1] mt-1">Provider ID: {editingProvider.id} · সব সংরক্ষিত প্রোফাইল তথ্য</p></div><button type="button" onClick={()=>setEditingProvider(null)} className="px-3 py-2 rounded-lg border border-[#68758D] text-white">বন্ধ</button></div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-1 bg-[#081D16] border border-[#235643] rounded-xl p-3 space-y-3">
                <ProfileImagePicker value={providerDraft.profileImageUrl} onChange={v=>setProviderDraft(d=>({...d,profileImageUrl:v}))} label="প্রোফাইল / প্রতিষ্ঠানের ছবি"/>
                <label className="block text-xs text-[#C7DFD4]">নাম / প্রতিষ্ঠানের নাম *<input required value={providerDraft.displayName} onChange={e=>setProviderDraft({...providerDraft,displayName:e.target.value})} className={inputClass}/></label>
                {editingProvider.entityKind==='shop'&&<label className="block text-xs text-[#C7DFD4]">প্রতিষ্ঠান / দোকান মালিকের নাম<input value={providerDraft.ownerName} onChange={e=>setProviderDraft({...providerDraft,ownerName:e.target.value})} className={inputClass}/></label>}
                <label className="block text-xs text-[#C7DFD4]">প্রধান মোবাইল নম্বর *<input required type="tel" value={providerDraft.phone} onChange={e=>setProviderDraft({...providerDraft,phone:e.target.value})} className={inputClass}/></label>
                <label className="block text-xs text-[#C7DFD4]">বিকল্প মোবাইল নম্বর<input type="tel" value={providerDraft.altPhone} onChange={e=>setProviderDraft({...providerDraft,altPhone:e.target.value})} className={inputClass}/></label>
                <PhonebookContactButton onSelectContact={({name,phone})=>setProviderDraft(d=>({...d,displayName:name||d.displayName,phone:phone||d.phone}))}/><label className="flex items-center gap-2 text-xs text-white"><input type="checkbox" checked={providerDraft.isPublicInstitution} onChange={e=>setProviderDraft(d=>({...d,isPublicInstitution:e.target.checked}))}/> সরকারি / জনসেবা প্রতিষ্ঠান (যোগাযোগ নম্বর প্রকাশ নয়)</label><label className="block text-xs text-[#C7DFD4]">আরও যোগাযোগ নম্বর (সর্বমোট সর্বোচ্চ ৫টি)<textarea rows={2} value={providerDraft.phoneNumbersText} onChange={e=>setProviderDraft({...providerDraft,phoneNumbersText:e.target.value})} placeholder="কমা বা নতুন লাইনে আলাদা করুন" className={inputClass}/></label>
                <label className="block text-xs text-[#C7DFD4]">সেবা ধরন<select value={providerDraft.serviceMode} onChange={e=>setProviderDraft({...providerDraft,serviceMode:e.target.value as ServiceLocationType})} className={inputClass}><option value="home">গ্রাহকের বাসায়</option><option value="shop">দোকানে</option><option value="both">বাসা ও দোকান উভয়ই</option></select></label>
                <label className="flex items-center gap-2 text-xs text-white"><input type="checkbox" checked={providerDraft.availableNow} onChange={e=>setProviderDraft({...providerDraft,availableNow:e.target.checked})}/> বর্তমানে সেবা দিতে উপলব্ধ</label>
                <label className="flex items-center gap-2 text-xs text-white"><input type="checkbox" checked={providerDraft.appointmentRequired} onChange={e=>setProviderDraft({...providerDraft,appointmentRequired:e.target.checked})}/> আগে থেকে অ্যাপয়েন্টমেন্ট প্রয়োজন</label>
              </div>
              <div className="lg:col-span-2 space-y-4">
                <section className="bg-[#081D16] border border-[#235643] rounded-xl p-3 space-y-3">
                  <h3 className="text-sm font-bold text-white">ক্যাটাগরি ও ঠিকানা</h3>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-[#C7DFD4]">সেবা ক্যাটাগরি নির্বাচন করুন <span className="text-rose-300">*</span></label>
                      <span className="text-[10px] text-[#9CC0B1]">{providerDraft.categoryIds.split(',').map(id=>id.trim()).filter(Boolean).length}টি নির্বাচিত</span>
                    </div>
                    <p className="text-[11px] text-[#9CC0B1]">এক বা একাধিক ক্যাটাগরি টিক দিন। Worker / Shop-এর সেবার সঙ্গে মিল রেখে নির্বাচন করুন।</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-[#235643] bg-[#061710] p-3 max-h-64 overflow-y-auto">
                      {categories.filter(cat => cat.status === 'active' || providerDraft.categoryIds.split(',').map(id=>id.trim()).includes(cat.id)).map(cat => {
                        const selected = providerDraft.categoryIds.split(',').map(id=>id.trim()).includes(cat.id);
                        return (
                          <label key={cat.id} className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer ${selected ? 'border-emerald-400/70 bg-emerald-950/50 text-emerald-100' : 'border-[#235643] bg-[#0D261D] text-[#C7DFD4]'}`}>
                            <input type="checkbox" checked={selected} onChange={e=>setProviderDraft(d=>({...d,categoryIds:e.target.checked ? [...new Set([...d.categoryIds.split(',').map(id=>id.trim()).filter(Boolean),cat.id])].join(',') : d.categoryIds.split(',').map(id=>id.trim()).filter(id=>id && id!==cat.id).join(',')}))} className="h-4 w-4 accent-emerald-400"/>
                            <span className="min-w-0 flex-1">{cat.nameBn || cat.nameEn}</span>
                            {selected && <span className="text-[10px] text-emerald-300">নির্বাচিত</span>}
                          </label>
                        );
                      })}
                      {categories.filter(cat => cat.status === 'active' || providerDraft.categoryIds.split(',').map(id=>id.trim()).includes(cat.id)).length === 0 && <p className="col-span-full text-xs text-amber-200">কোনো সক্রিয় ক্যাটাগরি পাওয়া যায়নি। আগে Category Management থেকে ক্যাটাগরি যোগ করুন।</p>}
                    </div>
                  </div>
                  <RegistrationLocationSelector selected={providerSelectedLocation} onChange={loc=>{setProviderSelectedLocation(loc);if(loc?.location.id)setProviderDraft(d=>({...d,locationId:loc.location.id}));}} onAddressChange={setProviderAddressParts} initialParts={providerAddressParts} initialCoordinates={providerDraft.mapLat&&providerDraft.mapLng?{lat:Number(providerDraft.mapLat),lng:Number(providerDraft.mapLng)}:null} onCoordinatesChange={(point, precision)=>setProviderDraft(d=>({...d,mapLat:String(point.lat),mapLng:String(point.lng),mapLocationPrecision:precision}))}/>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="text-xs text-[#C7DFD4]">পোস্ট অফিসের নাম<input value={providerPostOffice.name} onChange={e=>setProviderPostOffice({...providerPostOffice,name:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4]">পোস্ট কোড<input value={providerPostOffice.code} onChange={e=>setProviderPostOffice({...providerPostOffice,code:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4] sm:col-span-2">বিস্তারিত ঠিকানা (বাংলা)<textarea rows={2} value={providerDraft.addressBn} onChange={e=>setProviderDraft({...providerDraft,addressBn:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4] sm:col-span-2">Detailed Address (English)<textarea rows={2} value={providerDraft.addressEn} onChange={e=>setProviderDraft({...providerDraft,addressEn:e.target.value})} className={inputClass}/></label>
                    <div className="sm:col-span-2 rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 space-y-2">
                      <p className="text-xs font-semibold text-amber-200">Admin Map Location Correction (Bangladesh coordinates)</p>
                      <p className="text-[11px] text-[#C7DFD4]">সঠিক Latitude ও Longitude জানা থাকলে দিন। দুটো ঘর খালি রাখলে নির্বাচিত ঠিকানার এলাকার আনুমানিক অবস্থান ব্যবহার হবে; ভুল পিন বসাবেন না।</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="text-xs text-[#C7DFD4]">Latitude<input type="number" step="any" min="20.5" max="26.8" value={providerDraft.mapLat} onChange={e=>setProviderDraft({...providerDraft,mapLat:e.target.value})} className={inputClass} placeholder="যেমন 22.3569"/></label>
                        <label className="text-xs text-[#C7DFD4]">Longitude<input type="number" step="any" min="88" max="93" value={providerDraft.mapLng} onChange={e=>setProviderDraft({...providerDraft,mapLng:e.target.value})} className={inputClass} placeholder="যেমন 91.7832"/></label>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={geocodeBusy} onClick={handleFindProviderMapLocation} className="px-3 py-2 rounded-lg bg-cyan-700 text-white text-xs font-semibold disabled:opacity-50">{geocodeBusy?'খোঁজা হচ্ছে…':'ঠিকানা থেকে সম্ভাব্য GPS খুঁজুন'}</button>
                        <span className="text-[11px] text-[#C7DFD4] self-center">অনুসন্ধান: {geocodeQuery||'ঠিকানার প্রশাসনিক অংশ'}</span>
                      </div>

                      <button type="button" onClick={()=>{setMapPickerPoint(null);setMapPickerTouched(false);setMapPickerOpen(true);}} className="px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold">ম্যাপ খুলে সরাসরি পিন বসান / সঠিক GPS নির্বাচন করুন</button>
                      {mapPickerOpen&&<div className="fixed inset-0 z-[120] bg-black/80 p-3 sm:p-6 flex items-center justify-center">
                        <div className="w-full max-w-4xl rounded-xl border border-emerald-500 bg-[#081D16] p-3 space-y-3">
                          <div className="flex items-center justify-between gap-2"><h3 className="text-white font-bold">ম্যাপ থেকে সঠিক অবস্থান নির্বাচন</h3><button type="button" onClick={()=>setMapPickerOpen(false)} className="px-3 py-1 rounded border border-white/30 text-white">বন্ধ</button></div>
                          <p className="text-xs text-[#C7DFD4]">ম্যাপে বাড়ি/দোকানের সঠিক জায়গায় ট্যাপ করুন, অথবা পিনটি ধরে টেনে সঠিক স্থানে বসান। + / − বা মোবাইলে দুই আঙুলে সর্বোচ্চ জুম করুন।</p>
                          <div ref={mapPickerElementRef} className="w-full h-[55vh] min-h-[300px] rounded-lg overflow-hidden bg-[#18382B]"/>
                          {mapPickerError&&<p className="text-sm text-red-300">{mapPickerError}</p>}
                          {mapPickerPoint&&<p className="text-xs text-emerald-200">নির্বাচিত GPS: {mapPickerPoint.lat.toFixed(7)}, {mapPickerPoint.lng.toFixed(7)}</p>}
                          <div className="flex flex-wrap justify-between gap-2"><button type="button" onClick={()=>{if(mapPickerInstanceRef.current&&mapPickerMarkerRef.current){const p=mapPickerMarkerRef.current.getLatLng();mapPickerInstanceRef.current.setView(p,17);}}} className="px-3 py-2 rounded border border-[#54836F] text-white text-xs">পিনের কাছে জুম</button><button type="button" disabled={!mapPickerReady||!mapPickerPoint||!mapPickerTouched} onClick={confirmMapPickerPoint} className="px-4 py-2 rounded bg-emerald-600 text-white text-sm font-bold disabled:opacity-50">এই GPS নির্বাচন করুন</button></div>
                          <p className="text-[10px] text-[#A9C9BC]">ম্যাপ: © OpenStreetMap contributors</p>
                        </div>
                      </div>}
                      {geocodeCandidates.length>0&&<div className="space-y-2 rounded-lg border border-cyan-500/30 p-2">
                        <p className="text-xs font-semibold text-cyan-200">সম্ভাব্য অবস্থান — সঠিকটি যাচাই করে নির্বাচন করুন</p>
                        {geocodeCandidates.map((item,index)=><button type="button" key={index} onClick={()=>handleChooseGeocodeCandidate(item)} className="w-full text-left rounded-lg border border-[#376B58] p-2 text-xs text-white hover:bg-[#173D2D]">
                          <span className="block">{item.displayName}</span><span className="text-[10px] text-[#A9C9BC]">Lat {item.lat.toFixed(6)} · Lng {item.lng.toFixed(6)} · মানচিত্রে যাচাই আবশ্যক</span>
                        </button>)}
                      </div>}
                    </div>
                  </div>
                </section>
                <section className="bg-[#081D16] border border-[#235643] rounded-xl p-3 space-y-3">
                  <h3 className="text-sm font-bold text-white">মূল্য, দক্ষতা ও সময়সূচি</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="text-xs text-[#C7DFD4]">সেবা মূল্য / প্রাথমিক মজুরি (৳)<input type="number" min="0" value={providerDraft.baseRate} onChange={e=>setProviderDraft({...providerDraft,baseRate:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4]">যাতায়াত ফি (৳)<input type="number" min="0" value={providerDraft.travelFeeBase} onChange={e=>setProviderDraft({...providerDraft,travelFeeBase:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4]">সেবা দূরত্ব (কিমি)<input type="number" min="0" value={providerDraft.maxTravelRadiusKm} onChange={e=>setProviderDraft({...providerDraft,maxTravelRadiusKm:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4]">অভিজ্ঞতা (বছর)<input type="number" min="0" value={providerDraft.experienceYears} onChange={e=>setProviderDraft({...providerDraft,experienceYears:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4] sm:col-span-2">দক্ষতা / সেবা (কমা দিয়ে)<textarea rows={2} value={providerDraft.skills} onChange={e=>setProviderDraft({...providerDraft,skills:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4]">কাজের সময়<input value={providerDraft.openingHours} onChange={e=>setProviderDraft({...providerDraft,openingHours:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4]">কাজের দিন (কমা দিয়ে)<input value={providerDraft.workingDays} onChange={e=>setProviderDraft({...providerDraft,workingDays:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4] sm:col-span-2">যাতায়াত ফি নীতি<textarea rows={2} value={providerDraft.travelFeePolicy} onChange={e=>setProviderDraft({...providerDraft,travelFeePolicy:e.target.value})} className={inputClass}/></label>
                    <label className="text-xs text-[#C7DFD4] sm:col-span-2">কোটেশন / মূল্যনীতি<textarea rows={2} value={providerDraft.quotationPolicy} onChange={e=>setProviderDraft({...providerDraft,quotationPolicy:e.target.value})} className={inputClass}/></label>
                  </div>
                </section>
              </div>
            </div>
            <section className="bg-[#081D16] border border-[#235643] rounded-xl p-3 space-y-3">
              <h3 className="text-sm font-bold text-white">পরিচিতি, ইংরেজি তথ্য ও অতিরিক্ত ব্যবস্থাপনা</h3>
              <label className="block text-xs text-[#C7DFD4]">বিস্তারিত পরিচিতি (বাংলা)<textarea rows={3} value={providerDraft.bioBn} onChange={e=>setProviderDraft({...providerDraft,bioBn:e.target.value})} className={inputClass}/></label>
              <label className="block text-xs text-[#C7DFD4]">Description (English)<textarea rows={2} value={providerDraft.bioEn} onChange={e=>setProviderDraft({...providerDraft,bioEn:e.target.value})} className={inputClass}/></label>
              <div className="space-y-2 rounded-xl border border-emerald-900 bg-[#102D22] p-3"><div className="flex items-center justify-between gap-2"><div><h4 className="text-xs font-bold text-white">শাখা ব্যবস্থাপনা</h4><p className="text-[10px] text-[#9CC0B1]">JSON নয়—সহজ ফর্মে শাখা যোগ, সম্পাদনা ও বাদ দিন</p></div><button type="button" onClick={()=>setProviderBranchRows(rows=>[...rows,{id:'',name:'',address:'',locationId:'',openingHours:'',lat:'',lng:''}])} className="rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold text-white">+ শাখা যোগ</button></div>{providerBranchRows.map((branch,index)=><div key={branch.id||index} className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-emerald-950 bg-[#0B2119] p-2"><input value={branch.name} onChange={e=>setProviderBranchRows(rows=>rows.map((x,i)=>i===index?{...x,name:e.target.value}:x))} placeholder="শাখার নাম" className={inputClass}/><input value={branch.address} onChange={e=>setProviderBranchRows(rows=>rows.map((x,i)=>i===index?{...x,address:e.target.value}:x))} placeholder="সম্পূর্ণ ঠিকানা" className={inputClass}/><select value={branch.locationId} onChange={e=>setProviderBranchRows(rows=>rows.map((x,i)=>i===index?{...x,locationId:e.target.value}:x))} className={inputClass}><option value="">লোকেশন নির্বাচন করুন</option>{locations.filter(x=>x.location.status==='active'&&x.location.type!=='post_office').map(x=><option key={x.location.id} value={x.location.id}>{x.displayBn}</option>)}</select><input value={branch.openingHours} onChange={e=>setProviderBranchRows(rows=>rows.map((x,i)=>i===index?{...x,openingHours:e.target.value}:x))} placeholder="খোলার সময়" className={inputClass}/><input type="number" step="any" value={branch.lat} onChange={e=>setProviderBranchRows(rows=>rows.map((x,i)=>i===index?{...x,lat:e.target.value}:x))} placeholder="Latitude (ঐচ্ছিক)" className={inputClass}/><input type="number" step="any" value={branch.lng} onChange={e=>setProviderBranchRows(rows=>rows.map((x,i)=>i===index?{...x,lng:e.target.value}:x))} placeholder="Longitude (ঐচ্ছিক)" className={inputClass}/><button type="button" onClick={()=>setProviderBranchRows(rows=>rows.filter((_,i)=>i!==index))} className="sm:col-span-2 justify-self-start rounded-lg border border-red-700 px-3 py-2 text-[11px] text-red-200">এই শাখা বাদ দিন</button></div>)}{providerBranchRows.length===0&&<p className="text-[11px] text-[#9CC0B1]">এখনো কোনো শাখা যোগ করা হয়নি।</p>}</div>
              <label className="block text-xs text-[#C7DFD4]">কর্মীদের নাম (কমা দিয়ে)<input value={providerDraft.staffNames} onChange={e=>setProviderDraft({...providerDraft,staffNames:e.target.value})} className={inputClass}/></label>
            </section>
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end border-t border-[#235643] pt-3"><button type="button" onClick={()=>setEditingProvider(null)} className="w-full sm:w-auto px-4 py-3 rounded-lg border border-[#68758D] text-white">বাতিল</button><button type="submit" className="w-full sm:w-auto px-4 py-3 rounded-lg bg-amber-500 text-[#172016] font-bold">সম্পূর্ণ তথ্য সংরক্ষণ করুন</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
