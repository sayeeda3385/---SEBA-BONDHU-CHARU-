import { Archive, CheckCircle2, Copy, Edit3, FolderPlus, Globe, KeyRound, MapPin, Megaphone, Pin, Shield, Star, Trash2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type {
  AuditLogEntry,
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
import { PrivateNotesWorkspace } from './PrivateNotesWorkspace';
import { AdminProfileModal } from './AdminProfileModal';
import { AddressHierarchySelect } from './AddressHierarchySelect';
import { LocationSearchInput } from './LocationSearchInput';
import { ProfileImagePicker } from './ProfileImagePicker';

export type AdminSection =
  | 'overview'
  | 'analytics'
  | 'notices'
  | 'categories'
  | 'providers'
  | 'provider-candidates'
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

function RecoveryCodeManager() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [unusedCount, setUnusedCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refreshCount() {
    try { const result = await api.recoveryCodesStatus(); setUnusedCount(result.unusedCount); } catch { /* status is optional until signed in */ }
  }
  useEffect(() => { void refreshCount(); }, []);

  async function generate(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(''); setNotice(''); setCodes([]);
    try {
      const result = await api.generateRecoveryCodes({ currentPassword });
      setCodes(result.codes); setNotice(result.warning); setCurrentPassword('');
      setUnusedCount(result.codes.length);
    } catch (err) { setError(err instanceof Error ? err.message : 'Recovery Code তৈরি করা যায়নি।'); }
    finally { setBusy(false); }
  }

  return (
    <section className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-2 text-[#6EE7B7] font-bold"><KeyRound className="w-4 h-4" /> নিজের অ্যাকাউন্টের Recovery Code</div>
      <p className="text-xs text-[#BBD6CB]">১০টি একবার-ব্যবহারযোগ্য কোড তৈরি হবে। পুরোনো অব্যবহৃত কোড বাতিল হবে। কোডগুলো শুধু এই মুহূর্তে একবার দেখানো হবে—অফলাইনে নিরাপদে রাখুন।</p>
      <p className="text-xs text-[#9CC0B1]">অব্যবহৃত কোড: {unusedCount === null ? 'লোড হচ্ছে…' : unusedCount}</p>
      <form onSubmit={generate} className="flex flex-wrap gap-2">
        <input type="password" required autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="বর্তমান পাসওয়ার্ড দিয়ে নিশ্চিত করুন" className="min-w-0 flex-1 px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]" />
        <button disabled={busy} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">{busy ? 'তৈরি হচ্ছে…' : '১০টি কোড তৈরি / রোটেট'}</button>
      </form>
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {notice && <p className="text-xs text-emerald-200">{notice}</p>}
      {codes.length > 0 && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {codes.map((code) => <code key={code} className="p-2 rounded bg-[#061812] border border-[#235643] text-sm text-white select-all">{code}</code>)}
          </div>
          <button type="button" onClick={() => { void navigator.clipboard?.writeText(codes.join('\n')); }} className="px-3 py-2 rounded-lg border border-[#39765D] text-xs text-[#C7DFD4]">সব কোড কপি করুন</button>
          <p className="text-xs text-amber-200">এই প্যানেল বন্ধ করলে কোডগুলো আর দেখা যাবে না। কাউকে চ্যাট/ফোনে পাঠাবেন না।</p>
        </div>
      )}
    </section>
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
  const [sysConfig, setSysConfig] = useState<SystemConfig | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [profileToView, setProfileToView] = useState<{ user: UserAccount | null; provider: ProviderProfile | null } | null>(null);
  const [resetReqs, setResetReqs] = useState<PasswordResetRequest[]>([]);
  const [locations, setLocations] = useState<LocationSearchResult[]>([]);
  const [complaints, setComplaints] = useState<ComplaintTicket[]>([]);
  const [reviewsList, setReviewsList] = useState<(Review & { providerName?: string })[]>([]);
  const [providerCandidates, setProviderCandidates] = useState<ProviderCandidate[]>([]);
  const [candidateSummary, setCandidateSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, matchedExistingProfiles: 0 });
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

  // New Worker/Shop Form
  const [wrkKind, setWrkKind] = useState<'worker' | 'shop'>('worker');
  const [wrkName, setWrkName] = useState('');
  const [wrkPhone, setWrkPhone] = useState('');
  const [wrkMode, setWrkMode] = useState<ServiceLocationType>('both');
  const [wrkCatId, setWrkCatId] = useState(categories[0]?.id || 'cat-electric');
  const [wrkLocation, setWrkLocation] = useState<LocationSearchResult | null>(null);
  const [wrkRate, setWrkRate] = useState('500');
  const [wrkTravel, setWrkTravel] = useState('100');
  const [wrkAddr, setWrkAddr] = useState('');
  const [wrkPassword, setWrkPassword] = useState('');
  const [wrkExtraPhones, setWrkExtraPhones] = useState<string[]>(['', '', '', '']);
  const [wrkImage, setWrkImage] = useState('');
  const [wrkPostOffice, setWrkPostOffice] = useState<LocationSearchResult | null>(null);
  const [wrkVillage, setWrkVillage] = useState<LocationSearchResult | null>(null);
  const [wrkVillageText, setWrkVillageText] = useState('');
  const [wrkStation, setWrkStation] = useState('');
  const [wrkGps, setWrkGps] = useState<{lat:number;lng:number} | null>(null);
  const [wrkGpsStatus, setWrkGpsStatus] = useState('');
  const [wrkHours, setWrkHours] = useState('সকাল ৯:০০ – রাত ৯:০০');
  const [wrkSkills, setWrkSkills] = useState('');
  const [wrkBio, setWrkBio] = useState('');

  // New Location Form
  const [locType, setLocType] = useState('police_station');
  const [locNameBn, setLocNameBn] = useState('');
  const [locNameEn, setLocNameEn] = useState('');
  const [locParentId, setLocParentId] = useState('dist-ctg');
  const [locAliases, setLocAliases] = useState('');

  // Password Reset temp pw
  const [tempPwMap, setTempPwMap] = useState<Record<string, string>>({});

  // Create Admin/Creator Form (super_admin)
  const [admName, setAdmName] = useState('');
  const [admPhone, setAdmPhone] = useState('');
  const [admMobileNumbers, setAdmMobileNumbers] = useState<string[]>(['', '', '', '']);
  const [admEmail, setAdmEmail] = useState('');
  const [admPassword, setAdmPassword] = useState('');
  const [admConfirmPassword, setAdmConfirmPassword] = useState('');
  const [admAddress, setAdmAddress] = useState<LocationSearchResult | null>(null);
  const [admAcceptedTerms, setAdmAcceptedTerms] = useState(true);
  const [admRole, setAdmRole] = useState<'admin' | 'super_admin'>('admin');
  const [newUserName,setNewUserName]=useState('');const [newUserPhone,setNewUserPhone]=useState('');const [newUserPassword,setNewUserPassword]=useState('');const [newUserRole,setNewUserRole]=useState<'customer'|'provider'|'shop_owner'>('customer');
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

  async function loadAdminData() {
    try {
      const [ov, usr, locs, cmp, aud, ntc, rev, candidates] = await Promise.all([
        api.adminOverview(),
        api.adminUsers(),
        api.getLocationsHierarchy(),
        api.getComplaints(),
        api.adminAuditLogs(),
        api.getNotices(true),
        api.adminReviews(),
        api.adminProviderCandidates(),
      ]);
      setStats(ov.stats);
      setSysConfig(ov.systemConfig);
      setUsers(usr.items);
      setResetReqs(usr.passwordResetRequests);
      setLocations(locs.items);
      setComplaints(cmp.items);
      setAuditLogs(aud.items);
      setNoticesList(ntc.items);
      setReviewsList(rev.items);
      setProviderCandidates(candidates.items);
      setCandidateSummary(candidates.summary || { total: candidates.items.length, pending: candidates.items.filter((x) => x.status === 'pending_review').length, approved: candidates.items.filter((x) => x.status === 'approved').length, rejected: candidates.items.filter((x) => x.status === 'rejected').length, matchedExistingProfiles: 0 });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'অ্যাডমিন ডেটা লোড হয়নি।');
    }
  }

  useEffect(() => {
    if (currentUser && (currentUser.role === 'admin' || currentUser.role === 'super_admin')) {
      loadAdminData();
    }
  }, [currentUser]);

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

  async function handleEditCategory(cat: ServiceCategory) {
    const nameBn = window.prompt('বাংলা নাম', cat.nameBn); if(nameBn===null)return;
    const nameEn = window.prompt('English নাম', cat.nameEn); if(nameEn===null)return;
    const descriptionBn = window.prompt('বিস্তারিত বিবরণ', cat.descriptionBn||''); if(descriptionBn===null)return;
    const markerColor = window.prompt('ম্যাপ মার্কারের রং (Hex)', cat.markerColor||'#C2410C'); if(markerColor===null)return;
    const allowed = window.prompt('Allowed modes: home,shop,both (কমা দিয়ে)', (Array.isArray(cat.allowedServiceModes) ? cat.allowedServiceModes : ['home', 'shop', 'both']).join(',')); if(allowed===null)return;
    const mandatory = window.prompt('Mandatory mode: home/shop অথবা খালি', cat.mandatoryServiceMode||''); if(mandatory===null)return;
    const sortOrder = window.prompt('ক্রম (Sort order)', String(cat.sortOrder||0)); if(sortOrder===null)return;
    const slug=window.prompt('Slug',cat.slug);if(slug===null)return;
    const icon=window.prompt('Icon নাম',cat.icon);if(icon===null)return;
    const parentId=window.prompt('Parent Category ID (none/খালি)',cat.parentId||'');if(parentId===null)return;
    const fieldsText=window.prompt('Custom fields JSON (ফাঁকা = অপরিবর্তিত)',JSON.stringify(cat.customFields||[]));if(fieldsText===null)return;
    let fields=cat.customFields||[];try{if(fieldsText.trim())fields=JSON.parse(fieldsText);}catch{setError('Custom fields JSON সঠিক নয়।');return;}
    const status = window.prompt('Status: active/inactive/archived',cat.status); if(status===null)return;
    const imageUrl = window.prompt('ছবির URL (ছবি upload করতে সারির ছবি বদল বাটন ব্যবহার করুন)',cat.imageUrl||''); if(imageUrl===null)return;
    const modes=allowed.split(',').map(x=>x.trim()).filter(x=>['home','shop','both'].includes(x)) as ServiceLocationType[];
    if(!nameBn.trim()||!nameEn.trim()||!modes.length){setError('নাম এবং কমপক্ষে একটি সার্ভিস মোড দিতে হবে।');return;}
    setError('');
    try {
      await api.adminUpdateCategory(cat.id,{nameBn:nameBn.trim(),nameEn:nameEn.trim(),descriptionBn,markerColor,imageUrl:imageUrl.trim()||undefined,allowedServiceModes:modes,mandatoryServiceMode:(mandatory||null) as ServiceLocationType|null,sortOrder:Number(sortOrder)||0,slug,icon,parentId:parentId||null,customFields:fields,status:status as ServiceCategory['status']});
      setNotice('ক্যাটাগরির সব তথ্য সংশোধন হয়েছে।');onRefreshCatalog();loadAdminData();
    } catch(err:unknown){setError(err instanceof Error?err.message:'ক্যাটাগরি সংশোধন ব্যর্থ।');}
  }
  async function handleCategoryImageUpload(cat:ServiceCategory,file:File){
    if(!file.type.startsWith('image/')){setError('শুধু ছবি ফাইল নির্বাচন করুন।');return;}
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

  function handleEditProvider(p: ProviderProfile) {
    setProfileToView({ user: null, provider: p });
  }

  async function handleCreateWorker(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!wrkLocation) {
      setError('বিভাগ থেকে অন্তত একটি নির্দিষ্ট ঠিকানা নির্বাচন করুন।');
      return;
    }
    try {
      const addressBn = [wrkStation.trim() ? `স্টেশন: ${wrkStation.trim()}` : '', wrkPostOffice ? `পোস্ট অফিস: ${wrkPostOffice.location.nameBn}` : '', wrkVillage ? `গ্রাম: ${wrkVillage.location.nameBn}` : '', wrkVillageText.trim() ? `গ্রাম/মহল্লা: ${wrkVillageText.trim()}` : '', wrkAddr.trim()].filter(Boolean).join(', ');
      const res = await api.adminCreateWorkerOrShop({
        entityKind: wrkKind,
        displayName: wrkName,
        phone: wrkPhone,
        initialPassword: wrkPassword,
        additionalPhones: wrkExtraPhones.map((v) => v.trim()).filter(Boolean),
        profileImageUrl: wrkImage || undefined,
        categoryIds: [wrkCatId],
        serviceMode: wrkMode,
        locationId: wrkLocation.location.id,
        addressBn: addressBn || wrkLocation.displayBn,
        ...(wrkGps ? { lat: wrkGps.lat, lng: wrkGps.lng } : {}),
        baseRate: Number(wrkRate) || 400,
        travelFeeBase: wrkMode === 'shop' ? 0 : Number(wrkTravel) || 100,
        openingHours: wrkHours,
        skills: wrkSkills.split(',').map((v) => v.trim()).filter(Boolean),
        bioBn: wrkBio,
      });
      setWrkName('');
      setWrkPhone('');
      setWrkPassword('');
      setWrkExtraPhones(['', '', '', '']);
      setWrkImage('');
      setWrkAddr('');
      setWrkLocation(null);
      setWrkPostOffice(null); setWrkVillage(null); setWrkVillageText(''); setWrkStation(''); setWrkGps(null); setWrkGpsStatus(''); setWrkHours('সকাল ৯:০০ – রাত ৯:০০'); setWrkSkills(''); setWrkBio('');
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

  async function handleEditLocation(item:LocationSearchResult){
    const nameBn=window.prompt('বাংলা নাম',item.location.nameBn);if(nameBn===null)return;
    const nameEn=window.prompt('English নাম',item.location.nameEn);if(nameEn===null)return;
    const aliases=window.prompt('Alias (কমা)',item.location.aliases.join(','));if(aliases===null)return;
    const parentId=window.prompt('Parent Location ID',item.location.parentId||'');if(parentId===null)return;
    const status=window.prompt('Status active/inactive',item.location.status);if(status===null)return;
    try{await api.adminUpdateLocation(item.location.id,{nameBn,nameEn,aliases,parentId:parentId||null,status:status as 'active'|'inactive'});setNotice('লোকেশন আপডেট হয়েছে।');loadAdminData();onRefreshCatalog();}catch(err:unknown){setError(err instanceof Error?err.message:'লোকেশন আপডেট ব্যর্থ।');}
  }
  async function handleAddLocation(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.adminCreateLocation({
        type: locType,
        nameBn: locNameBn,
        nameEn: locNameEn,
        parentId: locParentId,
        aliases: locAliases,
      });
      setLocNameBn('');
      setLocNameEn('');
      setLocAliases('');
      setNotice('নতুন লোকেশন সফলভাবে যুক্ত হয়েছে।');
      loadAdminData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'লোকেশন যোগ করা যায়নি।');
    }
  }

  const inputClass =
    'w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:border-emerald-400';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1A4234] pb-4">
        <div>
          <h2 className="text-xl font-bold text-[#F1F7F4]">Creator Control Panel</h2>
          <p className="text-xs text-[#9CC0B1]">
            Role: <span className="text-[#6EE7B7] font-semibold">{currentUser.role}</span> · সার্ভার-সাইড RBAC ও অডিট লগ সক্রিয়
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-[#0D261D] border border-[#1E4A3A] p-1 rounded-xl text-xs font-semibold">
          {(
            [
              ['overview', 'ওভারভিউ ও সেটিংস'],
              ['analytics', 'অ্যানালিটিক্স'],
              ['notices', 'নোটিশ বোর্ড'],
              ['categories', 'ক্যাটাগরি বিল্ডার'],
              ['providers', `কর্মী ও দোকান · যাচাই অপেক্ষমাণ ${providers.filter((p) => p.verificationStatus === 'pending_review' || p.verificationStatus === 'unverified').length}`],
              ['provider-candidates', 'নতুন প্রতিষ্ঠান/সেবাদাতা যাচাই'],
              ['reviews', 'রিভিউ মডারেশন'],
              ['locations', 'লোকেশন (থানা/ইউনিয়ন)'],
              ['users', 'ইউজার ও অ্যাডমিন'],
              ...(currentUser.role === 'super_admin' ? [['password-recovery', `পাসওয়ার্ড রিকভারি ইনবক্স (${resetReqs.filter((r) => r.status === 'pending').length})`] as const] : []),
              ['complaints', 'অভিযোগ'],
              ['audit', 'অডিট লগ'],
              ['publish', 'ফ্রি পাবলিশ'],
              ...(currentUser.role === 'super_admin' ? [['private-notes', 'আমার ব্যক্তিগত নোট'] as const] : []),
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                section === id ? 'bg-[#9A3D12] text-white' : 'text-[#9CC0B1] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'মোট ব্যবহারকারী', value: stats.totalUsers ?? 0 },
              { label: 'কর্মী ও দোকান', value: (stats.totalProviders ?? 0) + (stats.totalShops ?? 0) },
              { label: 'যাচাই অপেক্ষমাণ', value: stats.pendingApprovals ?? 0 },
              { label: 'সক্রিয় বুকিং', value: stats.activeBookings ?? 0 },
              { label: 'হোম বুকিং', value: stats.homeBookings ?? 0 },
              { label: 'দোকান বুকিং', value: stats.shopBookings ?? 0 },
              { label: 'সক্রিয় ক্যাটাগরি', value: stats.activeCategories ?? 0 },
              { label: 'খোলা অভিযোগ', value: stats.openComplaints ?? 0 },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4">
                <div className="text-xs text-[#9CC0B1]">{kpi.label}</div>
                <div className="text-2xl font-extrabold text-[#F1F7F4] mt-1 font-mono-tabular">
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>

          {sysConfig && (
            <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4">
              <h3 className="text-base font-bold text-[#F1F7F4]">সিস্টেম কনফিগারেশন ও AI নিয়ন্ত্রণ</h3>
              <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-semibold text-[#E6F2EC]">Gemini AI সহকারী চালু/বন্ধ</div>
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
                      ? 'bg-[#7DE0C1] text-[#05241B]'
                      : 'bg-[#081D16] border border-[#235643] text-[#9CC0B1]'
                  }`}
                >
                  {sysConfig.aiEnabled ? 'AI সক্রিয় (বন্ধ করতে ক্লিক)' : 'AI বন্ধ (চালু করতে ক্লিক)'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {(currentUser.role === 'admin' || currentUser.role === 'super_admin') && <RecoveryCodeManager />}\n\n      {section === 'analytics' && <AdminAnalyticsSection />}

      {section === 'private-notes' && currentUser.role === 'super_admin' && <PrivateNotesWorkspace />}

      {section === 'categories' && (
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
            <div>
              <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">ক্যাটাগরির ছবির URL (ঐচ্ছিক)</label>
              <input type="url" value={catImageUrl} onChange={(e) => setCatImageUrl(e.target.value)} placeholder="https://..." className={inputClass} />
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
            <div className="pt-2 border-t border-[#1A4234] space-y-2">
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

          <div className="lg:col-span-2 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1A4234] text-[#9CC0B1]">
                <tr>
                  <th className="px-4 py-3 font-semibold">ক্যাটাগরি/ছবি</th>
                  <th className="px-4 py-3 font-semibold">অনুমোদিত মোড</th>
                  <th className="px-4 py-3 font-semibold">অবস্থা</th>
                  <th className="px-4 py-3 font-semibold text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A4234]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2"><img src={cat.imageUrl||""} alt={cat.nameBn} className="w-12 h-12 object-cover rounded-md bg-[#183F30]"/><div><div className="font-semibold text-[#F1F7F4]">{cat.nameBn}</div>
                      <div className="text-[#8BB3A3]">{cat.nameEn}</div></div></div>
                    </td>
                    <td className="px-4 py-3 text-[#C7DFD4]">
                      {(Array.isArray(cat.allowedServiceModes) ? cat.allowedServiceModes : []).join(', ')}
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
                      <label className="inline-flex px-2.5 py-1 text-[11px] font-semibold bg-[#081D16] text-amber-300 border border-[#235643] rounded-md cursor-pointer mr-1">ছবি বদল<input type="file" accept="image/*" className="hidden" onChange={(e)=>{const file=e.target.files?.[0];if(file)handleCategoryImageUpload(cat,file);e.currentTarget.value="";}}/></label>
                      <button
                        type="button"
                        onClick={() => handleEditCategory(cat)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-[#081D16] text-[#6EE7B7] border border-[#235643] rounded-md hover:border-emerald-400 inline-flex items-center gap-1 mr-1"
                      >
                        <Edit3 className="w-3 h-3" /> সম্পাদনা
                      </button>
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
        </div>
      )}

      {section === 'providers' && (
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
                    ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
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
                    ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
                    : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                }`}
              >
                দোকান / ওয়ার্কশপ
              </button>
            </div>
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
            <input
              type="tel"
              required
              value={wrkPhone}
              onChange={(e) => setWrkPhone(e.target.value)}
              placeholder="মোবাইল 01XXXXXXXXX *"
              className={`${inputClass} font-mono-tabular`}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2"><p className="sm:col-span-2 text-xs font-semibold text-[#C7DFD4]">বিকল্প মোবাইল (মূল নম্বরসহ সর্বোচ্চ ৫টি)</p>{wrkExtraPhones.map((v,i)=><input key={i} type="tel" value={v} onChange={e=>setWrkExtraPhones(old=>old.map((x,j)=>j===i?e.target.value:x))} placeholder={`বিকল্প নম্বর ${i+1}`} className={inputClass}/>)}</div>
            <input type="password" minLength={6} value={wrkPassword} onChange={e=>setWrkPassword(e.target.value)} placeholder="নতুন অ্যাকাউন্টের প্রাথমিক পাসওয়ার্ড (৬+ অক্ষর) *" className={inputClass}/>
            <ProfileImagePicker value={wrkImage} onChange={setWrkImage} label="প্রতিষ্ঠান / কর্মীর ছবি" />
            <select
              value={wrkCatId}
              onChange={(e) => setWrkCatId(e.target.value)}
              className={inputClass}
            >
              {categories.filter((c) => c.status === 'active').map((c) => (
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
                        <div className="space-y-2 rounded-xl border border-[#235643] p-3">
              <div className="text-xs font-bold text-[#D6EAE1]">ঠিকানা নির্বাচন (প্রতিটি ধাপ আলাদা)</div>
              <AddressHierarchySelect selectedLocation={wrkLocation} onSelectLocation={setWrkLocation} />
            </div>
            <LocationSearchInput selectedLocation={wrkPostOffice} onSelectLocation={setWrkPostOffice} locationType="post_office" parentLocation={wrkLocation} placeholder="পোস্ট অফিস খুঁজুন (ঐচ্ছিক)" />
            <LocationSearchInput selectedLocation={wrkVillage} onSelectLocation={setWrkVillage} locationType="village" parentLocation={wrkLocation} placeholder="গ্রাম / মহল্লা নির্বাচন (ঐচ্ছিক)" />
            <input type="text" value={wrkVillageText} onChange={e=>setWrkVillageText(e.target.value)} placeholder="তালিকায় না থাকলে গ্রাম / মহল্লা লিখুন" className={inputClass}/>
            <input type="text" value={wrkStation} onChange={e=>setWrkStation(e.target.value)} placeholder="স্টেশন / বাজার / পরিচিত স্থান" className={inputClass}/>
            <div className="rounded-xl border border-[#26785F] bg-[#081D16] p-3 space-y-2"><div className="text-xs font-semibold text-[#C7DFD4]">দোকান / কর্মস্থলের GPS অবস্থান</div><button type="button" onClick={()=>{if(!navigator.geolocation){setWrkGpsStatus('এই ব্রাউজারে GPS পাওয়া যাচ্ছে না।');return;}setWrkGpsStatus('GPS নেওয়া হচ্ছে…');navigator.geolocation.getCurrentPosition(pos=>{setWrkGps({lat:pos.coords.latitude,lng:pos.coords.longitude});setWrkGpsStatus('GPS পিন নেওয়া হয়েছে।');},()=>setWrkGpsStatus('GPS পাওয়া যায়নি; অনুমতি ও অবস্থান পরীক্ষা করুন।'),{enableHighAccuracy:true,timeout:20000,maximumAge:0});}} className="w-full min-h-10 rounded-lg bg-[#14533D] border border-[#2B8A67] text-xs font-semibold text-white">বর্তমান জায়গার GPS পিন নিন</button>{wrkGpsStatus&&<p className="text-xs text-emerald-200">{wrkGpsStatus}</p>}{wrkGps&&<p className="text-xs text-[#BBD6CB]">Lat: {wrkGps.lat.toFixed(6)} · Lng: {wrkGps.lng.toFixed(6)}</p>}</div>
            <input
              type="text"
              value={wrkAddr}
              onChange={(e) => setWrkAddr(e.target.value)}
              placeholder="বিস্তারিত ঠিকানা *"
              className={inputClass}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={wrkRate}
                onChange={(e) => setWrkRate(e.target.value)}
                placeholder="বেস রেট ৳"
                className={`${inputClass} font-mono-tabular`}
              />
              <input
                type="number"
                value={wrkTravel}
                onChange={(e) => setWrkTravel(e.target.value)}
                placeholder="যাতায়াত ফি ৳"
                className={`${inputClass} font-mono-tabular`}
              />
            </div>
            <input type="text" value={wrkHours} onChange={e=>setWrkHours(e.target.value)} placeholder="কাজের সময়সূচি" className={inputClass}/>
            <input type="text" value={wrkSkills} onChange={e=>setWrkSkills(e.target.value)} placeholder="দক্ষতা / সেবা (কমা দিয়ে লিখুন)" className={inputClass}/>
            <textarea rows={2} value={wrkBio} onChange={e=>setWrkBio(e.target.value)} placeholder="সংক্ষিপ্ত পরিচিতি ও অভিজ্ঞতা" className={inputClass}/>
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl"
            >
              সংরক্ষণ ও যাচাই করুন
            </button>
          </form>

          <div className="sm:hidden lg:col-span-2 space-y-3">
            {providers.map((p) => <article key={p.id} className="rounded-xl border border-[#1E4A3A] bg-[#0D261D] p-3 space-y-2">
              <div className="font-semibold text-[#F1F7F4]">{p.displayName}</div><div className="text-xs text-[#8BB3A3]">{p.phoneNormalized} · {p.serviceMode}</div><div className="text-xs text-[#C7DFD4]">অবস্থা: {p.verificationStatus}</div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { const linkedUser = users.find((u) => u.id === p.userId || u.phoneNormalized === p.phoneNormalized) || null; setProfileToView({ user: linkedUser, provider: p }); }} className="min-h-10 px-3 py-2 bg-[#164B37] text-[#B8F3DC] border border-emerald-600/40 rounded-lg text-xs font-semibold">প্রোফাইল</button>
                <button type="button" onClick={() => handleEditProvider(p)} className="min-h-10 px-3 py-2 bg-[#081D16] text-emerald-200 border border-emerald-600/40 rounded-lg text-xs font-semibold">Edit</button>
                <button type="button" onClick={async () => { await api.adminVerifyProvider(p.id, 'verified'); onRefreshCatalog(); }} className="min-h-10 px-3 py-2 bg-[#7DE0C1] text-[#05241B] rounded-lg text-xs font-bold">Verify</button>
                <button type="button" onClick={async () => { await api.adminVerifyProvider(p.id, 'suspended'); onRefreshCatalog(); }} className="min-h-10 px-3 py-2 bg-amber-950/60 text-amber-200 border border-amber-500/40 rounded-lg text-xs font-semibold">Suspend</button>
              </div></article>)}
          </div>
          <div className="hidden sm:block lg:col-span-2 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1A4234] text-[#9CC0B1]">
                <tr>
                  <th className="px-4 py-3 font-semibold">নাম ও ধরন</th>
                  <th className="px-4 py-3 font-semibold">সার্ভিস মোড</th>
                  <th className="px-4 py-3 font-semibold">অবস্থা</th>
                  <th className="px-4 py-3 font-semibold text-right">যাচাই</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A4234]">
                {providers.map((p) => (
                  <tr key={p.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#F1F7F4]">{p.displayName}</div>
                      <div className="text-[#8BB3A3] font-mono-tabular">{p.phoneNormalized}</div>
                    </td>
                    <td className="px-4 py-3 text-[#C7DFD4]">{p.serviceMode}</td>
                    <td className="px-4 py-3 font-semibold">
                      <span
                        className={
                          p.verificationStatus === 'verified' ? 'text-[#6EE7B7]' : 'text-amber-300'
                        }
                      >
                        {p.verificationStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5">
                      <button type="button" onClick={() => { const linkedUser = users.find((u) => u.id === p.userId || u.phoneNormalized === p.phoneNormalized) || null; setProfileToView({ user: linkedUser, provider: p }); }} className="px-2.5 py-1 bg-[#164B37] text-[#B8F3DC] border border-emerald-600/40 rounded-md text-[11px] font-semibold">প্রোফাইল</button>
                      <button type="button" onClick={()=>handleEditProvider(p)} className="px-2.5 py-1 bg-[#081D16] text-emerald-200 border border-emerald-600/40 rounded-md text-[11px] font-semibold">Edit</button>

                      <button
                        type="button"
                        onClick={async () => {
                          await api.adminVerifyProvider(p.id, 'verified');
                          onRefreshCatalog();
                        }}
                        className="px-2.5 py-1 bg-[#7DE0C1] text-[#05241B] rounded-md text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Verify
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
            </table></div>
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
              <MapPin className="w-4 h-4 text-amber-400" /> নতুন লোকেশন যোগ করুন
            </h3>
            <p className="text-[11px] text-[#9CC0B1]">
              থানা (Police Station) ও উপজেলা আলাদা entity হিসেবে সংরক্ষিত হয়।
            </p>
            <select
              value={locType}
              onChange={(e) => setLocType(e.target.value)}
              className={inputClass}
            >
              <option value="police_station">থানা / পুলিশ স্টেশন (Police Station)</option>
              <option value="upazila">উপজেলা (Upazila)</option>
              <option value="union">ইউনিয়ন (Union)</option>
              <option value="municipality">পৌরসভা (Municipality)</option>
              <option value="ward">ওয়ার্ড (Ward)</option>
              <option value="village">গ্রাম / এলাকা (Village)</option>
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
            <select
              value={locParentId}
              onChange={(e) => setLocParentId(e.target.value)}
              className={inputClass}
            >
              {locations.map((l) => (
                <option key={l.location.id} value={l.location.id}>
                  Parent: {l.displayBn}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={locAliases}
              onChange={(e) => setLocAliases(e.target.value)}
              placeholder="বিকল্প বানান / Aliases (কমা দিয়ে)"
              className={inputClass}
            />
            <button
              type="submit"
              className="w-full py-2.5 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl"
            >
              লোকেশন যোগ করুন
            </button>
          </form>

          <div className="lg:col-span-2 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden max-h-[460px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1A4234] text-[#9CC0B1] sticky top-0">
                <tr>
                  <th className="px-4 py-3 font-semibold">নাম ও প্যারেন্ট</th>
                  <th className="px-4 py-3 font-semibold">ধরন (Entity)</th>
                  <th className="px-4 py-3 font-semibold">কোড</th><th className="px-4 py-3 font-semibold">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A4234]">
                {locations.map((item) => (
                  <tr key={item.location.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-[#F1F7F4]">{item.displayBn}</div>
                      <div className="text-[#8BB3A3]">{item.displayEn}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[#6EE7B7]">{item.location.type}</td>
                    <td className="px-4 py-2.5 font-mono-tabular text-[#8BB3A3]">{item.location.code}</td><td className="px-4 py-2.5 space-x-1"><button type="button" onClick={()=>handleEditLocation(item)} className="px-2 py-1 rounded border border-emerald-500/40 text-emerald-200">Edit</button><button type="button" onClick={async()=>{try{await api.adminUpdateLocation(item.location.id,{status:item.location.status==="inactive"?"active":"inactive"});loadAdminData();onRefreshCatalog();}catch(e){setError(e instanceof Error?e.message:"Status update failed");}}} className="px-2 py-1 rounded border border-amber-500/40 text-amber-200">{item.location.status==="inactive"?"সক্রিয়":"নিষ্ক্রিয়"}</button></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
      )}

      {section === 'password-recovery' && currentUser.role === 'super_admin' && (
        <section className="rounded-2xl border border-emerald-700/50 bg-[#0D261D] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">পাসওয়ার্ড রিকভারি ইনবক্স</h3>
              <p className="mt-1 text-xs text-[#BBD6CB]">কাস্টমারের OTP-বিহীন সহায়তার অনুরোধ এখানে দেখুন। এই ইনবক্স থেকে পাসওয়ার্ড বা Recovery Code দেখা যায় না।</p>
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
              {[...resetReqs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((r) => (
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
          <p className="text-[11px] text-amber-200">নিরাপত্তা: এই তালিকা শুধু অনুরোধ দেখায়। পরিচয় যাচাই ও অনুমোদনের পূর্ণ workflow এখনো আলাদা বাস্তবায়ন প্রয়োজন; এখানে কোনো অস্থায়ী পাসওয়ার্ড বা OTP তৈরি/শেয়ার করবেন না।</p>
        </section>
      )}

      {section === 'users' && (
        <div className="space-y-6">
          <form onSubmit={async e=>{e.preventDefault();try{await api.adminCreateUser({fullName:newUserName,phone:newUserPhone,password:newUserPassword,role:newUserRole});setNewUserName('');setNewUserPhone('');setNewUserPassword('');setNotice('নতুন ইউজার তৈরি হয়েছে।');loadAdminData();}catch(err:unknown){setError(err instanceof Error?err.message:'ইউজার তৈরি ব্যর্থ।');}}} className="bg-[#0D261D] border border-emerald-700/40 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">নতুন ইউজার তৈরি করুন</h3>
            <div className="grid sm:grid-cols-4 gap-2">
              <input required value={newUserName} onChange={e=>setNewUserName(e.target.value)} placeholder="পূর্ণ নাম" className={inputClass}/>
              <input required type="tel" value={newUserPhone} onChange={e=>setNewUserPhone(e.target.value)} placeholder="মোবাইল 01XXXXXXXXX" className={inputClass}/>
              <input required minLength={6} type="password" value={newUserPassword} onChange={e=>setNewUserPassword(e.target.value)} placeholder="প্রাথমিক পাসওয়ার্ড" className={inputClass}/>
              <div className="flex gap-2"><select value={newUserRole} onChange={e=>setNewUserRole(e.target.value as typeof newUserRole)} className={inputClass}><option value="customer">Customer</option><option value="provider">Provider</option><option value="shop_owner">Shop Owner</option></select><button className="min-h-11 px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold">তৈরি</button></div>
            </div><p className="text-[11px] text-[#9CC0B1]">নতুন account-এ OTP ছাড়াই password login; ফোন নম্বর unverified হিসেবে থাকবে। Elevated Admin role শুধুমাত্র Super Admin তৈরি করতে পারবেন।</p>
          </form>

          {resetReqs.length > 0 && (
            <div className="bg-[#9A3D12]/20 border border-[#C25A27]/50 rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-bold text-[#F1F7F4]">পাসওয়ার্ড রিকভারি সহায়তার অনুরোধ</h3>
              <p className="text-xs text-[#F5C9B8]">নিরাপত্তার কারণে এই প্যানেল থেকে অস্থায়ী পাসওয়ার্ড তৈরি বা ব্যবহারকারীর কাছে শেয়ার করা যাবে না। Recovery Code ব্যবহার করুন; কোড না থাকলে Creator-এর তত্ত্বাবধানে পরিচয় যাচাই করুন।</p>
              {resetReqs.map((r) => (
                <div key={r.id} className="bg-[#0D261D] border border-[#1E4A3A] rounded-xl p-3 text-xs space-y-1">
                  <div className="font-bold text-[#F1F7F4]">{r.fullName} ({r.phoneNormalized.slice(0, 4)}••••{r.phoneNormalized.slice(-2)}) — {r.status}</div>
                  <div className="text-[#9CC0B1]">{r.reason}</div>
                  <div className="text-[#9CC0B1]">Request: {r.id} · {new Date(r.createdAt).toLocaleString()}</div>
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
                  if (admPassword !== admConfirmPassword) { setError('পাসওয়ার্ড ও নিশ্চিতকরণ পাসওয়ার্ড মিলছে না।'); return; }
                  if (!admAcceptedTerms) { setError('শর্তাবলী ও প্রাইভেসি নীতিমালায় সম্মতি দিন।'); return; }
                  if (!admAddress) { setError('বিভাগ থেকে ঠিকানা নির্বাচন করুন।'); return; }
                  await api.adminCreateAdmin({
                    fullName: admName,
                    phone: admPhone,
                    mobileNumbers: admMobileNumbers.map((value) => value.trim()).filter(Boolean),
                    email: admEmail.trim() || undefined,
                    password: admPassword,
                    role: admRole,
                    locationId: admAddress.location.id,
                  });
                  setAdmName('');
                  setAdmPhone('');
                  setAdmMobileNumbers(['', '', '', '']);
                  setAdmEmail('');
                  setAdmPassword('');
                  setAdmConfirmPassword('');
                  setAdmAddress(null);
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <input type="text" required value={admName} onChange={(e) => setAdmName(e.target.value)} placeholder="পূর্ণ নাম *" className={inputClass}/>
                <input type="tel" required value={admPhone} onChange={(e) => setAdmPhone(e.target.value)} placeholder="মোবাইল 01XXXXXXXXX *" className={inputClass}/>
                <input type="email" value={admEmail} onChange={(e) => setAdmEmail(e.target.value)} placeholder="ইমেইল (ঐচ্ছিক)" className={inputClass}/>
                <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <p className="sm:col-span-2 text-xs font-semibold text-[#C7DFD4]">অতিরিক্ত মোবাইল নম্বর (ঐচ্ছিক, সর্বোচ্চ ৪টি; মূল নম্বরসহ ৫টি)</p>
                  {admMobileNumbers.map((value, index) => (
                    <input key={index} type="tel" inputMode="tel" value={value} maxLength={17}
                      onChange={(e) => setAdmMobileNumbers((old) => old.map((item, i) => i === index ? e.target.value : item))}
                      placeholder={`বিকল্প নম্বর ${index + 1} (ঐচ্ছিক)`} className={inputClass}/>
                  ))}
                </div>
                <input type="password" required minLength={6} value={admPassword} onChange={(e) => setAdmPassword(e.target.value)} placeholder="পাসওয়ার্ড (৬+ অক্ষর) *" className={inputClass}/>
                <input type="password" required minLength={6} value={admConfirmPassword} onChange={(e) => setAdmConfirmPassword(e.target.value)} placeholder="পাসওয়ার্ড নিশ্চিত করুন *" className={inputClass}/>
                <select value={admRole} onChange={(e) => setAdmRole(e.target.value as 'admin' | 'super_admin')} className={inputClass}><option value="admin">Admin</option><option value="super_admin">Super Admin</option></select>
                <div className="sm:col-span-2 lg:col-span-3 space-y-2"><label className="block text-xs font-semibold text-[#C7DFD4]">ঠিকানা (বিভাগ → জেলা → উপজেলা/থানা → ইউনিয়ন/ওয়ার্ড) *</label><AddressHierarchySelect selectedLocation={admAddress} onSelectLocation={setAdmAddress}/></div>
                <label className="sm:col-span-2 lg:col-span-3 flex items-start gap-2 text-xs text-[#9CC0B1]"><input type="checkbox" checked={admAcceptedTerms} onChange={(e) => setAdmAcceptedTerms(e.target.checked)} className="mt-0.5 accent-emerald-400"/><span>আমি সেবা বন্ধু (চারু)-এর শর্তাবলী ও প্রাইভেসি নীতিমালা মেনে নিচ্ছি।</span></label>
                <button type="submit" className="sm:col-span-2 lg:col-span-3 w-full px-3.5 py-2.5 text-sm font-semibold bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-lg">নতুন অ্যাডমিন / ক্রিয়েটর তৈরি করুন</button>
              </div>
            </form>
          )}

          <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1A4234] flex items-center gap-2 bg-[#081D16]">
              <Users className="w-4 h-4 text-[#6EE7B7]" />
              <span className="text-sm font-bold text-[#F1F7F4]">সকল ব্যবহারকারী ({users.length})</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#081D16] border-b border-[#1A4234] text-[#9CC0B1]">
                <tr>
                  <th className="px-4 py-3 font-semibold">নাম ও মোবাইল</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">ফোন স্ট্যাটাস</th>
                  <th className="px-4 py-3 font-semibold text-right">অ্যাকাউন্ট নিয়ন্ত্রণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A4234]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#113327]">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#F1F7F4]">{u.fullName}</div>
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
                    <td className="px-4 py-3 text-right space-y-1.5">
                      <button type="button" onClick={() => { const linkedProvider = providers.find((p) => p.userId === u.id || p.phoneNormalized === u.phoneNormalized) || null; setProfileToView({ user: u, provider: linkedProvider }); }} className="mr-2 px-3 py-1 rounded-md bg-[#164B37] text-[#B8F3DC] border border-emerald-600/40 text-[11px] font-semibold">প্রোফাইল</button>
                      {u.role !== 'super_admin' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const next = u.accountStatus === 'suspended' ? 'active' : 'suspended';
                            await api.adminSetUserStatus(u.id, next);
                            loadAdminData();
                          }}
                          className={`px-3 py-1 rounded-md text-[11px] font-semibold ${
                            u.accountStatus === 'suspended'
                              ? 'bg-[#7DE0C1] text-[#05241B]'
                              : 'bg-rose-950/60 text-rose-200 border border-rose-500/40'
                          }`}
                        >
                          {u.accountStatus === 'suspended' ? 'Reactivate' : 'Suspend'}
                        </button>
                      )}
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
          {complaints.map((t) => (
            <div key={t.id} className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tabular font-bold text-[#F1F7F4]">
                  {t.ticketNo} · {t.customerName} ({t.phoneNormalized})
                </span>
                <span className="font-semibold text-amber-300">{t.status}</span>
              </div>
              <div className="text-sm font-bold text-[#F1F7F4]">{t.subject}</div>
              <p className="text-xs text-[#BBD6CB]">{t.message}</p>
              {t.status !== 'resolved' && (
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await api.adminReplyComplaint(
                        t.id,
                        'অ্যাডমিন টিম বিষয়টি পর্যালোচনা করে সমাধান করেছে।',
                        'resolved'
                      );
                      loadAdminData();
                    }}
                    className="px-3 py-1.5 text-xs font-bold bg-[#7DE0C1] text-[#05241B] rounded-lg"
                  >
                    সমাধান (Resolve) চিহ্নিত করুন
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {section === 'provider-candidates' && (
        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#F1F7F4]">নতুন প্রতিষ্ঠান ও সেবাদাতা যাচাই</h3>
            <div className="flex flex-wrap gap-2 text-[11px]">
              <span className="px-2 py-1 rounded bg-amber-950/50 text-amber-200">অপেক্ষমাণ: {providerCandidates.filter((item) => item.status === "pending_review").length}</span>
              <span className="px-2 py-1 rounded bg-emerald-950/50 text-emerald-200">অনুমোদিত: {providerCandidates.filter((item) => item.status === "approved").length}</span>
              <span className="px-2 py-1 rounded bg-rose-950/50 text-rose-200">বাতিল: {providerCandidates.filter((item) => item.status === "rejected").length}</span>
              <span className="px-2 py-1 rounded bg-[#081D16] text-[#C7DFD4]">সর্বমোট: {candidateSummary.total}</span>
              <span className="px-2 py-1 rounded bg-violet-950/50 text-violet-200">বিদ্যমান প্রোফাইলে একই ফোন: {candidateSummary.matchedExistingProfiles}</span>
            </div>
            <button type="button" onClick={loadAdminData} className="px-3 py-1.5 text-xs rounded-lg border border-[#235643] text-[#C7DFD4]">রিফ্রেশ</button>
          </div>
          <p className="text-xs text-[#9CC0B1]">পাবলিক ডিরেক্টরি থেকে পাওয়া প্রার্থীদের তথ্য, ক্যাটাগরি ও সম্ভাব্য ডুপ্লিকেট এখানে পর্যালোচনা করুন। উৎস, ঠিকানা ও অবস্থান যাচাই না হওয়া পর্যন্ত প্রার্থী লাইভ তালিকা/ম্যাপে যাবে না। মালিকানা বা লাইসেন্স যাচাইকে বাধ্যতামূলক ধরা হচ্ছে না। অজানা GPS-কে বানানো স্থানাঙ্কে রূপান্তর করা হয় না।</p>
          {providerCandidates.length === 0 ? <p className="text-xs text-[#9CC0B1]">এখন কোনো নতুন প্রার্থী নেই।</p> : providerCandidates.map((item) => (
            <div key={item.id} className="rounded-xl border border-[#235643] bg-[#081D16] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-[#F1F7F4]">{item.displayName}</div>
                <span className={`text-[11px] font-semibold ${item.status === 'approved' ? 'text-emerald-300' : item.status === 'rejected' ? 'text-rose-300' : 'text-amber-300'}`}>{item.status === 'pending_review' ? 'তথ্য যাচাই অপেক্ষমাণ' : item.status === 'approved' ? 'প্রাথমিকভাবে অনুমোদিত · লাইভ নয়' : 'বাতিল'}</span>
              </div>
              <div className="text-xs text-[#C7DFD4]">ক্যাটাগরি: {(item.categoryIds || []).map((id) => categories.find((cat) => cat.id === id)?.nameBn || id).join(" · ") || item.categoryLabel} · ঠিকানা: {item.address}</div>{item.duplicateOfProviderId && <div className="text-xs text-amber-300">সম্ভাব্য ডুপ্লিকেট — বিদ্যমান প্রোফাইল: {item.duplicateOfProviderId}</div>}
              <div className="text-xs text-[#9CC0B1]">ফোন: {item.phone || 'যাচাই প্রয়োজন'} · GPS: {item.coordinateAccuracy === 'gps' ? 'নির্ভুল GPS' : item.coordinateAccuracy === 'area' ? 'এলাকাভিত্তিক' : 'এখনো নিশ্চিত নয়'}</div>
              <div className="text-xs text-[#9CC0B1]">তথ্যসূত্র: {item.source} · {item.notes}</div>
              <div className="text-xs text-[#9CC0B1]">দায়িত্বপ্রাপ্ত: {users.find((u) => u.id === item.assignedReviewerId)?.fullName || 'এখনো নির্ধারিত নয়'}</div>
              {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-emerald-300 underline break-all">তথ্যসূত্র খুলুন</a>}
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" onClick={async () => {
                  const reviewers=users.filter((u)=>['admin','super_admin'].includes(u.role)&&u.accountStatus==='active');
                  const options=reviewers.map((u)=>u.id+' — '+u.fullName).join('\n');
                  const chosen=window.prompt('রিভিউ দায়িত্বপ্রাপ্ত Admin-এর ID লিখুন (ফাঁকা রাখলে দায়িত্ব বাতিল হবে):\n'+options,item.assignedReviewerId||'');
                  if(chosen===null)return;
                  const id=chosen.trim().split(' — ')[0];
                  try{await api.adminReviewProviderCandidate(item.id,item.status,undefined,id);await loadAdminData();setNotice('রিভিউ দায়িত্ব সংরক্ষণ হয়েছে।');}
                  catch(err:unknown){setError(err instanceof Error?err.message:'দায়িত্ব দেওয়া যায়নি।');}
                }} className="px-3 py-1.5 text-xs rounded-lg border border-sky-500/40 text-sky-200">রিভিউ দায়িত্ব দিন</button>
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
                          : 'bg-[#7DE0C1] text-[#05241B]'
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
            <thead className="bg-[#081D16] border-b border-[#1A4234] text-[#9CC0B1]">
              <tr>
                <th className="px-4 py-3 font-semibold">সময়</th>
                <th className="px-4 py-3 font-semibold">অ্যাক্টর</th>
                <th className="px-4 py-3 font-semibold">অ্যাকশন</th>
                <th className="px-4 py-3 font-semibold">বিবরণ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A4234]">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[#113327]">
                  <td className="px-4 py-2.5 font-mono-tabular text-[#8BB3A3] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('bn-BD')}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#F1F7F4]">
                    {log.actorName} ({log.actorRole})
                  </td>
                  <td className="px-4 py-2.5 font-mono-tabular text-amber-300">{log.action}</td>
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
            <h3 className="text-base font-bold text-[#F1F7F4] border-b border-[#1A4234] pb-3">
              সকল নোটিশ ({noticesList.length})
            </h3>
            {noticesList.length === 0 ? (
              <p className="text-xs text-[#9CC0B1] py-8 text-center">কোনো নোটিশ তৈরি করা হয়নি।</p>
            ) : (
              <div className="divide-y divide-[#1A4234]">
                {noticesList.map((n) => (
                  <div key={n.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8BB3A3]">
                        <span
                          className={
                            n.priority === 'urgent'
                              ? 'text-rose-300 font-bold'
                              : n.priority === 'important'
                                ? 'text-amber-300 font-bold'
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
                            <span className="inline-flex items-center gap-0.5 text-amber-300 font-semibold">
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
                <div className="font-bold text-[#F1F7F4]">৩. Firebase + Google Cloud Run (ফ্রি কোটা)</div>
                <p className="text-[#9CC0B1] leading-relaxed">
                  প্রজেক্টে Firebase Firestore rules ডিপ্লয় করা আছে (<span className="font-mono-tabular text-[#6EE7B7]">ai-studio-applet-webapp-c5f30</span>)। GCP বিলিং অ্যাকাউন্ট লিংক করা থাকলে AI Studio-র Publish বাটন দিয়ে এক ক্লিকেই Cloud Run-এ পাবলিশ করা যায়।
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      {profileToView && (
        <AdminProfileModal
          user={profileToView.user}
          provider={profileToView.provider}
          categories={categories}
          onClose={() => setProfileToView(null)}
          onUserUpdated={(updatedUser) => {
            setUsers((current) => current.map((item) => item.id === updatedUser.id ? updatedUser : item));
            setProfileToView((current) => current ? { ...current, user: updatedUser } : current);
            setNotice('ব্যবহারকারীর প্রোফাইল সফলভাবে আপডেট হয়েছে।');
          }}
          onProviderUpdated={(updatedProvider) => {
            setProfileToView((current) => current ? { ...current, provider: updatedProvider } : current);
            onRefreshCatalog();
            loadAdminData();
            setNotice('প্রোফাইল সফলভাবে আপডেট হয়েছে।');
          }}
        />
      )}
    </div>
  );
}
