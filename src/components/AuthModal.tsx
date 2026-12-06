import { KeyRound, Shield, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, setAuthSessionTokens } from '../lib/api';
import type { LocationSearchResult, UserAccount, UserRole } from '../lib/types';
import { RegistrationLocationSelector, type RegistrationAddressParts } from './RegistrationLocationSelector';
import { PhonebookContactButton } from './PhonebookContactButton';
import { ProfileImagePicker } from './ProfileImagePicker';

export type AuthModalMode = 'login' | 'register' | 'creator' | 'recovery';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  onClose: () => void;
  onSuccess: (user: UserAccount) => void;
}

export function AuthModal({ open, initialMode = 'login', onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [phone, setPhone] = useState('');
  const [extraPhonesText, setExtraPhonesText] = useState('');
  const collectPhoneNumbers = () => [phone.trim(), ...extraPhonesText.split(/[,;\n]+/).map((value) => value.trim()).filter(Boolean)].slice(0, 5);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [shopName, setShopName] = useState('');
  const [profileImageUrl, setProfileImageUrl] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [location, setLocation] = useState<LocationSearchResult | null>(null);
  const [registrationGps, setRegistrationGps] = useState<{lat:number;lng:number}|null>(null);
  const [registrationGpsPrecision, setRegistrationGpsPrecision] = useState<'exact'|'area'>('area');
  const [addressParts, setAddressParts] = useState<RegistrationAddressParts>({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',municipalityId:'',cityCorporationId:'',unionOrAreaId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});
  const [detailedAddress, setDetailedAddress] = useState('');
  const [startingWage, setStartingWage] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [recoveryReason, setRecoveryReason] = useState('');
  const [creatorStatus, setCreatorStatus] = useState<{
    canClaimInitialCreator: boolean;
    requiresSetupCode: boolean;
    creatorSetupClaimed: boolean;
    demoMode?: boolean;
  } | null>(null);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
      setInfoMsg('');
      api
        .getCreatorSetupStatus()
        .then((res) => setCreatorStatus(res))
        .catch(() => {});
    }
  }, [open, initialMode]);

  if (!open) return null;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ phone, password });
      setAuthSessionTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        sessionId: res.sessionId,
      });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'লগইন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  }

  async function quickDemoLogin(demoPhone: string, demoPw: string) {
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ phone: demoPhone, password: demoPw });
      setAuthSessionTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        sessionId: res.sessionId,
      });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ডেমো লগইন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (role === 'shop_owner' && shopName.trim().length < 2) {
        setError('প্রতিষ্ঠান / দোকানের নাম কমপক্ষে ২ অক্ষরে লিখুন।');
        setLoading(false);
        return;
      }
      const res = await api.register({
        fullName,
        shopName: role === 'shop_owner' ? shopName.trim() : undefined,
        profileImageUrl: profileImageUrl || undefined,
        phone,
        phoneNumbers: collectPhoneNumbers(),
        password,
        confirmPassword,
        role,
        locationId: location?.location.id || null,
        mapLat: registrationGps?.lat ?? null,
        mapLng: registrationGps?.lng ?? null,
        mapLocationPrecision: registrationGps ? registrationGpsPrecision : undefined,
        divisionId: addressParts.divisionId || null,
        districtId: addressParts.districtId || null,
        upazilaId: addressParts.upazilaId || null,
        policeStationId: addressParts.policeStationId || null,
        policeStationName: addressParts.policeStationName,
        municipalityId: addressParts.municipalityId || null,
        cityCorporationId: addressParts.cityCorporationId || null,
        unionOrAreaId: addressParts.unionOrAreaId || null,
        wardId: addressParts.wardId || null,
        wardName: addressParts.wardName.trim(),
        localAreaName: addressParts.localAreaName.trim(),
        villageName: addressParts.villageName.trim(),
        stationName: addressParts.stationName.trim(),
        detailedAddress: detailedAddress.trim(),
        startingWage: startingWage.trim() === '' ? null : Number(startingWage),
        acceptedTerms,
      });
      setAuthSessionTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        sessionId: res.sessionId,
      });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'নিবন্ধন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateCreator(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.setupCreator({
        fullName,
        phone,
        phoneNumbers: collectPhoneNumbers(),
        email: email.trim() || undefined,
        password,
        confirmPassword,
        setupCode: setupCode.trim() || undefined,
      });
      setAuthSessionTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
        sessionId: res.sessionId,
      });
      onSuccess(res.user);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'অ্যাডমিন / ক্রিয়েটর অ্যাকাউন্ট তৈরি ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  }

  async function handleRecovery(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await api.requestPasswordReset({ phone, reason: recoveryReason });
      setInfoMsg(res.message);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'রিকভারি অনুরোধ ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  }

  const creatorFormOpen = Boolean(
    creatorStatus?.canClaimInitialCreator || creatorStatus?.requiresSetupCode
  );
  const showDemoHelpers = Boolean(creatorStatus?.demoMode && !import.meta.env.PROD);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="অ্যাকাউন্ট লগইন ও নিবন্ধন"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-[#081F17] border border-[#235643] rounded-2xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto text-[#F1F7F4] shadow-2xl">
        {/* Brand Top Header matching Screenshot 1 */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/Charu_Logo_bb9943f1.jpeg"
              alt="সেবা বন্ধু (চারু) লোগো"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover border border-amber-400/50 shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold text-[#6EE7B7]">
                {mode === 'login'
                  ? 'মোবাইল ও পাসওয়ার্ড দিয়ে লগইন'
                  : mode === 'register'
                    ? 'নতুন অ্যাকাউন্ট নিবন্ধন'
                    : mode === 'creator'
                      ? 'অ্যাডমিন / ক্রিয়েটর অ্যাকাউন্ট তৈরি'
                      : 'পাসওয়ার্ড রিকভারি সহায়তা'}
              </h2>
              <p className="text-xs text-[#9CC0B1] mt-0.5">
                কোনো OTP ছাড়াই নিরাপদ মোবাইল নম্বর + পাসওয়ার্ড অথেন্টিকেশন
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={onClose}
            className="p-1.5 text-[#8BB3A3] hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Mode Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#061812] border border-[#1B4636] rounded-xl text-[11px] sm:text-xs font-semibold">
          {(
            [
              ['login', 'লগইন'],
              ['register', 'নিবন্ধন'],
              ['creator', 'অ্যাডমিন'],
              ['recovery', 'রিকভারি'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setError('');
                setInfoMsg('');
              }}
              className={`py-2 rounded-lg transition-colors whitespace-nowrap ${
                mode === id
                  ? 'bg-[#9A3D12] text-white'
                  : 'text-[#9CC0B1] hover:text-[#F1F7F4]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg">
            {error}
          </div>
        )}
        {infoMsg && (
          <div className="p-3 text-xs font-medium text-emerald-200 bg-emerald-950/80 border border-emerald-500/40 rounded-lg">
            {infoMsg}
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-phone" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                মোবাইল নম্বর (01XXXXXXXXX বা +8801XXXXXXXXX)
              </label>
              <input
                id="login-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular focus:outline-none focus:border-emerald-400"
              />
            </div>
            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                পাসওয়ার্ড
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="আপনার পাসওয়ার্ড লিখুন"
                className="w-full px-3.5 py-2.5 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:border-emerald-400"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors disabled:opacity-60"
            >
              {loading ? 'যাচাই হচ্ছে...' : 'লগইন করুন'}
            </button>

            {showDemoHelpers && (
              <div className="pt-3 border-t border-[#1A4234] space-y-2">
                <div className="text-xs font-semibold text-[#8BB3A3]">
                  প্রিভিউ ও টেস্টিংয়ের জন্য দ্রুত ডেমো অ্যাকাউন্ট:
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => quickDemoLogin('01711000001', 'Charu@2026')}
                    className="px-3 py-2 text-xs font-medium bg-[#0D261D] hover:bg-[#133A2C] text-[#E6F2EC] border border-[#1E4A3A] rounded-xl text-left"
                  >
                    Customer (রাশেদুল)
                  </button>
                  <button
                    type="button"
                    onClick={() => quickDemoLogin('01711000002', 'Charu@2026')}
                    className="px-3 py-2 text-xs font-medium bg-[#0D261D] hover:bg-[#133A2C] text-[#E6F2EC] border border-[#1E4A3A] rounded-xl text-left"
                  >
                    Worker (কামাল ইলেকট্রিক)
                  </button>
                  <button
                    type="button"
                    onClick={() => quickDemoLogin('01711000003', 'Charu@2026')}
                    className="px-3 py-2 text-xs font-medium bg-[#0D261D] hover:bg-[#133A2C] text-[#E6F2EC] border border-[#1E4A3A] rounded-xl text-left"
                  >
                    Shop Owner (চারু প্রিন্ট)
                  </button>
                  <button
                    type="button"
                    onClick={() => quickDemoLogin('01711000099', 'Admin@Charu2026')}
                    className="px-3 py-2 text-xs font-semibold bg-[#9A3D12]/25 hover:bg-[#9A3D12]/40 text-amber-200 rounded-xl text-left border border-[#C25A27]/50"
                  >
                    Super Admin (নুসরাত)
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3.5">
            {(role === 'provider' || role === 'shop_owner') && (
              <PhonebookContactButton
                onSelectContact={({ name, phone: pickedPhone }) => {
                  if (name) setFullName(name);
                  if (pickedPhone) setPhone(pickedPhone);
                }}
              />
            )}
            <ProfileImagePicker value={profileImageUrl} onChange={setProfileImageUrl} label="প্রোফাইল ছবি (ঐচ্ছিক)" />
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                {role === 'shop_owner' ? 'মালিকের পূর্ণ নাম *' : 'পূর্ণ নাম'}
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={role === 'shop_owner' ? 'দোকান / প্রতিষ্ঠানের মালিকের নাম' : 'আপনার নাম'}
                className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>
            {role === 'shop_owner' && (
              <div>
                <label htmlFor="reg-shop-name" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  প্রতিষ্ঠান / দোকানের নাম *
                </label>
                <input
                  id="reg-shop-name"
                  type="text"
                  required
                  minLength={2}
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="যেমন: খাজা গরীবিয়া ইলেকট্রিক এন্ড ইলেকট্রনিক্স"
                  className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
                />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  মোবাইল নম্বর
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="reg-role" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  ব্যবহারকারীর ধরন
                </label>
                <select
                  id="reg-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]"
                >
                  <option value="customer">গ্রাহক (Customer)</option>
                  <option value="provider">কর্মী / মিস্ত্রি (Provider)</option>
                  <option value="shop_owner">দোকান মালিক (Shop Owner)</option>
                </select>
              </div>
            </div>
            <div><label htmlFor="reg-extra-phones" className="block text-xs font-semibold text-[#C7DFD4] mb-1">অতিরিক্ত মোবাইল নম্বর (প্রধান নম্বরসহ সর্বমোট ৫টি)</label><textarea id="reg-extra-phones" rows={2} value={extraPhonesText} onChange={(e)=>setExtraPhonesText(e.target.value)} placeholder="০১৮XXXXXXXX, ০১৯XXXXXXXX" className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"/><p className="text-[11px] text-[#8BB3A3]">কমা বা নতুন লাইনে আলাদা করুন।</p></div>
            <div className="space-y-3 rounded-xl border border-[#235643] bg-[#0A2119] p-3">
              <div className="text-sm font-bold text-[#6EE7B7]">ঠিকানা (প্রতিটি ধাপ আলাদা করে নির্বাচন করুন)</div>
              <RegistrationLocationSelector
                selected={location}
                onChange={(nextLocation) => setLocation(nextLocation)}
                onAddressChange={(parts) => setAddressParts(parts)}
                onCoordinatesChange={(point, precision)=>{setRegistrationGps(point);setRegistrationGpsPrecision(precision);}}
              />
              <div>
                <label htmlFor="reg-detailed-address" className="block text-xs font-semibold text-[#C7DFD4] mb-1">বিস্তারিত ঠিকানা</label>
                <textarea id="reg-detailed-address" rows={2} value={detailedAddress} onChange={(e) => setDetailedAddress(e.target.value)} placeholder="বাড়ি/রোড/ব্লক/ল্যান্ডমার্কসহ বিস্তারিত ঠিকানা লিখুন" className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]" />
              </div>
            </div>
            {(role === 'provider' || role === 'shop_owner') && (
              <div>
                <label htmlFor="reg-starting-wage" className="block text-xs font-semibold text-[#C7DFD4] mb-1">শুরুর মজুরি / সেবা মূল্য (৳)</label>
                <input id="reg-starting-wage" type="number" min="0" step="1" value={startingWage} onChange={(e) => setStartingWage(e.target.value)} placeholder="নিজে নির্ধারণ করে লিখুন" className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]" />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-pw" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
                </label>
                <input
                  id="reg-pw"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]"
                />
              </div>
              <div>
                <label htmlFor="reg-pw2" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  পাসওয়ার্ড নিশ্চিত করুন
                </label>
                <input
                  id="reg-pw2"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#9CC0B1] pt-1">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="rounded border-[#235643] accent-emerald-400"
              />
              <span>আমি সেবা বন্ধু (চারু)-এর শর্তাবলী ও প্রাইভেসি নীতিমালা মেনে নিচ্ছি।</span>
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              <span>{loading ? 'অ্যাকাউন্ট তৈরি হচ্ছে...' : 'অ্যাকাউন্ট তৈরি করুন'}</span>
            </button>
          </form>
        )}

        {mode === 'creator' && (
          <div className="space-y-4">
            <div className="p-3 bg-[#9A3D12]/20 border border-[#C25A27]/50 rounded-xl text-xs text-amber-200 flex items-start gap-2">
              <Shield className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                {creatorStatus?.requiresSetupCode
                  ? 'নতুন অ্যাডমিন / ক্রিয়েটর (Super Admin) অ্যাকাউন্ট তৈরি করতে আপনার তথ্য ও ADMIN_SETUP_CODE লিখুন।'
                  : creatorStatus?.canClaimInitialCreator
                    ? 'প্রথমবার ক্রিয়েটর / Super Admin অ্যাকাউন্ট তৈরি করুন — এই ফর্ম একবার ব্যবহারের পর স্বয়ংক্রিয়ভাবে লক হয়ে যাবে।'
                    : 'প্রাথমিক ক্রিয়েটর অ্যাকাউন্ট ইতোমধ্যে তৈরি হয়েছে। নিচ থেকে Super Admin লগইন করুন অথবা অ্যাডমিন প্যানেল থেকে নতুন অ্যাডমিন যুক্ত করুন।'}
              </span>
            </div>

            {creatorFormOpen ? (
              <form onSubmit={handleCreateCreator} className="space-y-3">
                <div>
                  <label htmlFor="cr-name" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                    ক্রিয়েটর / অ্যাডমিনের নাম *
                  </label>
                  <input
                    id="cr-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="আপনার পূর্ণ নাম"
                    className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cr-phone" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      মোবাইল নম্বর *
                    </label>
                    <input
                      id="cr-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label htmlFor="cr-email" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      ইমেইল (ঐচ্ছিক)
                    </label>
                    <input
                      id="cr-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@example.com"
                      className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
                    />
                  </div>
                </div>
                <div><label htmlFor="cr-extra-phones" className="block text-xs font-semibold text-[#C7DFD4] mb-1">অতিরিক্ত যোগাযোগ নম্বর (প্রধান নম্বরসহ সর্বমোট ৫টি)</label><textarea id="cr-extra-phones" rows={2} value={extraPhonesText} onChange={(e)=>setExtraPhonesText(e.target.value)} placeholder="০১৮XXXXXXXX, ০১৯XXXXXXXX" className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]"/></div>
                {creatorStatus?.requiresSetupCode && (
                  <div>
                    <label htmlFor="cr-code" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      ADMIN_SETUP_CODE *
                    </label>
                    <input
                      id="cr-code"
                      type="password"
                      required
                      value={setupCode}
                      onChange={(e) => setSetupCode(e.target.value)}
                      placeholder="Secrets থেকে সেট করা কোড দিন"
                      className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
                    />
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="cr-pw" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *
                    </label>
                    <input
                      id="cr-pw"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cr-pw2" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      পাসওয়ার্ড নিশ্চিত করুন *
                    </label>
                    <input
                      id="cr-pw2"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors flex items-center justify-center gap-2"
                >
                  <Shield className="w-4 h-4" />
                  <span>{loading ? 'তৈরি হচ্ছে...' : 'আমার অ্যাডমিন / ক্রিয়েটর অ্যাকাউন্ট তৈরি করুন'}</span>
                </button>
              </form>
            ) : showDemoHelpers ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => quickDemoLogin('01711000099', 'Admin@Charu2026')}
                  className="w-full py-2.5 px-4 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors"
                >
                  ডিফল্ট Super Admin অ্যাকাউন্টে প্রবেশ করুন
                </button>
              </div>
            ) : (
              <div className="p-3 bg-[#0D261D] border border-[#1E4A3A] rounded-xl text-xs text-[#BBD6CB] leading-relaxed">
                প্রাথমিক ক্রিয়েটর অ্যাকাউন্ট ইতোমধ্যে তৈরি করা হয়েছে। অনুগ্রহ করে{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="text-[#6EE7B7] font-bold underline underline-offset-2"
                >
                  লগইন ট্যাব
                </button>{' '}
                থেকে আপনার মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন।
              </div>
            )}
          </div>
        )}

        {mode === 'recovery' && (
          <form onSubmit={handleRecovery} className="space-y-4">
            <div className="p-3 bg-[#0D261D] border border-[#1E4A3A] rounded-xl text-xs text-[#BBD6CB] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#6EE7B7] shrink-0 mt-0.5" />
              <span>
                নিরাপত্তার জন্য আমরা কোনো SMS/Email OTP ব্যবহার করি না। পাসওয়ার্ড রিসেটের জন্য নিচে মোবাইল নম্বর ও কারণ জমা দিন — অ্যাডমিন যাচাই করে অস্থায়ী পাসওয়ার্ড প্রদান করবেন।
              </span>
            </div>
            <div>
              <label htmlFor="rec-phone" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                নিবন্ধিত মোবাইল নম্বর
              </label>
              <input
                id="rec-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="rec-reason" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                পরিচয় যাচাই তথ্য / মন্তব্য
              </label>
              <textarea
                id="rec-reason"
                rows={3}
                value={recoveryReason}
                onChange={(e) => setRecoveryReason(e.target.value)}
                placeholder="আপনার নাম ও সর্বশেষ বুকিং বা এলাকার তথ্য লিখুন"
                className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" />
              <span>অ্যাডমিন রিকভারি অনুরোধ পাঠান</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
