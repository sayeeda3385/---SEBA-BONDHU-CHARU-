import { KeyRound, Shield, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, setAuthSessionTokens } from '../lib/api';
import type { LocationSearchResult, UserAccount, UserRole } from '../lib/types';
import { PhonebookContactButton } from './PhonebookContactButton';
import { AddressHierarchySelect } from './AddressHierarchySelect';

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
  const [mobileNumbers, setMobileNumbers] = useState<string[]>(['', '', '', '']);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [addressLocation, setAddressLocation] = useState<LocationSearchResult | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [recoveryReason, setRecoveryReason] = useState('');
  const [recoveryMethod, setRecoveryMethod] = useState<'code' | 'admin'>('code');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoveryNewPassword, setRecoveryNewPassword] = useState('');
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
    }
  }, [open, initialMode]);

  // Creator setup status is only needed in Creator mode. Do not make an
  // unnecessary database request whenever an ordinary customer opens Login.
  useEffect(() => {
    if (!open || mode !== 'creator') return;
    let active = true;
    api.getCreatorSetupStatus()
      .then((res) => { if (active) setCreatorStatus(res); })
      .catch(() => {});
    return () => { active = false; };
  }, [open, mode]);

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
      const res = await api.register({
        fullName,
        phone,
        mobileNumbers: mobileNumbers.map((value) => value.trim()).filter(Boolean),
        password,
        confirmPassword,
        role,
        locationId: addressLocation?.location.id || null,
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
        mobileNumbers: mobileNumbers.map((value) => value.trim()).filter(Boolean),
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

  async function handleRecoveryByCode(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfoMsg('');
    setLoading(true);
    try {
      const res = await api.resetPasswordWithRecoveryCode({
        phone, code: recoveryCode, newPassword: recoveryNewPassword,
      });
      setInfoMsg(res.message);
      setRecoveryCode('');
      setRecoveryNewPassword('');
      setMode('login');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Recovery Code দিয়ে পাসওয়ার্ড পরিবর্তন করা যায়নি।');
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
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                পূর্ণ নাম
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="আপনার নাম"
                className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>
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
              <div className="sm:col-span-2 space-y-2">
                <p className="text-xs font-semibold text-[#C7DFD4]">অতিরিক্ত মোবাইল নম্বর (ঐচ্ছিক, মূল নম্বরসহ সর্বোচ্চ ৫টি)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {mobileNumbers.map((value, index) => (
                    <input key={index} type="tel" inputMode="tel" value={value} maxLength={17}
                      onChange={(e) => setMobileNumbers((old) => old.map((item, i) => i === index ? e.target.value : item))}
                      placeholder={`বিকল্প নম্বর ${index + 1} (ঐচ্ছিক)`}
                      className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]" />
                  ))}
                </div>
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
            <div>
                <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">আপনার ঠিকানা (ধাপে ধাপে নির্বাচন)</span>
                <AddressHierarchySelect selectedLocation={addressLocation} onSelectLocation={setAddressLocation} />
              </div>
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
                  <div className="sm:col-span-2 space-y-2">
                    <p className="text-xs font-semibold text-[#C7DFD4]">অতিরিক্ত মোবাইল নম্বর (ঐচ্ছিক, মূল নম্বরসহ সর্বোচ্চ ৫টি)</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {mobileNumbers.map((value, index) => (
                        <input key={index} type="tel" inputMode="tel" value={value} maxLength={17}
                          onChange={(e) => setMobileNumbers((old) => old.map((item, i) => i === index ? e.target.value : item))}
                          placeholder={`বিকল্প নম্বর ${index + 1} (ঐচ্ছিক)`}
                          className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]" />
                      ))}
                    </div>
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
          <div className="space-y-4">
            <div className="p-3 bg-[#0D261D] border border-[#1E4A3A] rounded-xl text-xs text-[#BBD6CB]">
              নিরাপত্তার জন্য কোনো SMS/Email OTP ব্যবহার করা হয় না। আপনার Recovery Code অথবা Creator/Admin সহায়তা ব্যবহার করুন।
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setRecoveryMethod('code'); setError(''); setInfoMsg(''); }} className={`py-2 rounded-lg text-xs font-bold border ${recoveryMethod === 'code' ? 'bg-emerald-800 border-emerald-400 text-white' : 'border-[#235643] text-[#9CC0B1]'}`}>Recovery Code আছে</button>
              <button type="button" onClick={() => { setRecoveryMethod('admin'); setError(''); setInfoMsg(''); }} className={`py-2 rounded-lg text-xs font-bold border ${recoveryMethod === 'admin' ? 'bg-emerald-800 border-emerald-400 text-white' : 'border-[#235643] text-[#9CC0B1]'}`}>সহায়তা প্রয়োজন</button>
            </div>
            {recoveryMethod === 'code' ? (
              <form onSubmit={handleRecoveryByCode} className="space-y-3">
                <label className="block text-xs font-semibold text-[#C7DFD4]">নিবন্ধিত মোবাইল নম্বর</label>
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017XXXXXXXX" className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]" />
                <label className="block text-xs font-semibold text-[#C7DFD4]">Recovery Code</label>
                <input required autoComplete="off" value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-..." className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] font-mono" />
                <label className="block text-xs font-semibold text-[#C7DFD4]">নতুন পাসওয়ার্ড (কমপক্ষে ১০ অক্ষর)</label>
                <input type="password" required minLength={10} autoComplete="new-password" value={recoveryNewPassword} onChange={(e) => setRecoveryNewPassword(e.target.value)} className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]" />
                <button type="submit" disabled={loading} className="w-full py-2.5 text-sm font-bold text-[#05241B] bg-[#7DE0C1] rounded-xl">{loading ? 'যাচাই হচ্ছে…' : 'Recovery Code দিয়ে পাসওয়ার্ড পরিবর্তন'}</button>
              </form>
            ) : (
              <form onSubmit={handleRecovery} className="space-y-3">
                <label htmlFor="rec-phone" className="block text-xs font-semibold text-[#C7DFD4]">নিবন্ধিত মোবাইল নম্বর</label>
                <input id="rec-phone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="017XXXXXXXX" className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]" />
                <label htmlFor="rec-reason" className="block text-xs font-semibold text-[#C7DFD4]">সহায়তার কারণ (গোপন তথ্য লিখবেন না)</label>
                <textarea id="rec-reason" rows={3} value={recoveryReason} onChange={(e) => setRecoveryReason(e.target.value)} placeholder="আপনার পরিচয় যাচাইয়ের জন্য সহায়ক সাধারণ তথ্য লিখুন" className="w-full px-3.5 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4]" />
                <button type="submit" disabled={loading} className="w-full py-2.5 text-sm font-bold text-[#05241B] bg-[#7DE0C1] rounded-xl">Creator/Admin সহায়তার অনুরোধ পাঠান</button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
