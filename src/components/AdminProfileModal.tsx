import { BadgeCheck, MapPin, Phone, Save, Store, UserRound, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { ProviderProfile, UserAccount, ServiceCategory, LocationSearchResult } from '../lib/types';
import { AddressHierarchySelect } from './AddressHierarchySelect';
import { LocationSearchInput } from './LocationSearchInput';
import { ProfileImagePicker } from './ProfileImagePicker';

interface AdminProfileModalProps {
  user: UserAccount | null;
  provider: ProviderProfile | null;
  categories: ServiceCategory[];
  onClose: () => void;
  onUserUpdated: (user: UserAccount) => void;
  onProviderUpdated: (provider: ProviderProfile) => void;
}

const valueOrDash = (value?: string | number | null) =>
  value === undefined || value === null || value === '' ? 'তথ্য দেওয়া হয়নি' : String(value);

export function AdminProfileModal({ user, provider, categories, onClose, onUserUpdated, onProviderUpdated }: AdminProfileModalProps) {
  const [editingUser, setEditingUser] = useState(false);
  const [editName, setEditName] = useState(user?.fullName || '');
  const [editPhone, setEditPhone] = useState(user?.phoneNormalized || '');
  const [editMobileNumbers, setEditMobileNumbers] = useState<string[]>([...(user?.mobileNumbers || []), '', '', '', ''].slice(0, 4));
  const [editEmail, setEditEmail] = useState(user?.email || '');
  const [editLocationId, setEditLocationId] = useState(user?.locationId || '');
  const [editLocation, setEditLocation] = useState<LocationSearchResult | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [editingProvider, setEditingProvider] = useState(false);
  const [providerDraft, setProviderDraft] = useState<ProviderProfile | null>(provider ? { ...provider } : null);
  const [providerLocationId, setProviderLocationId] = useState(provider?.serviceAreaIds?.[0] || '');
  const [providerLocation, setProviderLocation] = useState<LocationSearchResult | null>(null);
  const [providerPostOffice, setProviderPostOffice] = useState<LocationSearchResult | null>(null);
  const [providerVillage, setProviderVillage] = useState<LocationSearchResult | null>(null);
  const [providerVillageText, setProviderVillageText] = useState('');
  const [providerStation, setProviderStation] = useState('');
  const [providerGpsStatus, setProviderGpsStatus] = useState('');
  const [savingProvider, setSavingProvider] = useState(false);
  const [providerError, setProviderError] = useState('');
  const [providerNotice, setProviderNotice] = useState('');

  async function saveProviderProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!provider || !providerDraft) return;
    setSavingProvider(true);
    setProviderError('');
    setProviderNotice('');
    try {
      const payload = {
        ...providerDraft,
        displayName: providerDraft.displayName.trim(),
        phone: providerDraft.phoneNormalized.trim(),
        phoneNormalized: providerDraft.phoneNormalized.trim(),
        locationId: providerLocation?.location.id || providerLocationId.trim() || undefined,
        profileImageUrl: providerDraft.profileImageUrl || undefined,
        lat: Number.isFinite(providerDraft.lat) && Number.isFinite(providerDraft.lng) && !(providerDraft.lat === 0 && providerDraft.lng === 0) ? providerDraft.lat : undefined,
        lng: Number.isFinite(providerDraft.lat) && Number.isFinite(providerDraft.lng) && !(providerDraft.lat === 0 && providerDraft.lng === 0) ? providerDraft.lng : undefined,
        additionalPhones: (providerDraft.additionalPhones || []).map((v) => v.trim()).filter(Boolean).slice(0, 4),
        categoryIds: providerDraft.categoryIds,
        skills: providerDraft.skills,
        addressBn: [providerStation.trim() ? `স্টেশন: ${providerStation.trim()}` : '', providerPostOffice ? `পোস্ট অফিস: ${providerPostOffice.location.nameBn}` : '', providerVillage ? `গ্রাম: ${providerVillage.location.nameBn}` : '', providerVillageText.trim() ? `গ্রাম/মহল্লা: ${providerVillageText.trim()}` : '', providerDraft.addressBn.trim()].filter(Boolean).join(', '),
      };
      const result = await api.adminUpdateProvider(provider.id, payload);
      setProviderDraft(result.provider);
      onProviderUpdated(result.provider);
      setEditingProvider(false);
      setProviderNotice('প্রোফাইলের পরিবর্তন সংরক্ষিত হয়েছে।');
    } catch (error) {
      setProviderError(error instanceof Error ? error.message : 'প্রোফাইল আপডেট করা যায়নি।');
    } finally {
      setSavingProvider(false);
    }
  }

  function updateProviderDraft<K extends keyof ProviderProfile>(key: K, value: ProviderProfile[K]) {
    setProviderDraft((current) => current ? { ...current, [key]: value } : current);
  }

  useEffect(() => {
    setEditName(user?.fullName || '');
    setEditPhone(user?.phoneNormalized || '');
    setEditMobileNumbers([...(user?.mobileNumbers || []), '', '', '', ''].slice(0, 4));
    setEditEmail(user?.email || '');
    setEditLocationId(user?.locationId || '');
    setEditLocation(null);
    if (user?.locationId) void api.getLocationsHierarchy().then(({ items }) => setEditLocation(items.find((item) => item.location.id === user.locationId) || null)).catch(() => setEditLocation(null));
    setEditingUser(false);
    setSaveError('');
    setSaveNotice('');
    setProviderDraft(provider ? { ...provider, additionalPhones: [...(provider.additionalPhones || [])] } : null);
    setProviderLocationId(provider?.serviceAreaIds?.[0] || '');
    setProviderLocation(null); setProviderPostOffice(null); setProviderVillage(null); setProviderVillageText(''); setProviderStation(''); setProviderGpsStatus('');
    if (provider) { void api.getLocationsHierarchy().then(({ items }) => { const id = provider.serviceAreaIds?.[0] || provider.unionOrAreaId || provider.policeStationId || provider.upazilaId || provider.districtId || provider.divisionId; setProviderLocation(items.find((item) => item.location.id === id) || null); }).catch(() => setProviderLocation(null)); }
    setEditingProvider(false);
    setProviderError('');
    setProviderNotice('');
  }, [user, provider]);

  async function saveUserProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    setSavingUser(true);
    setSaveError('');
    setSaveNotice('');
    try {
      const result = await api.adminUpdateUser(user.id, {
        fullName: editName.trim(),
        phone: editPhone.trim(),
        mobileNumbers: editMobileNumbers.map((value) => value.trim()).filter(Boolean),
        email: editEmail.trim() || undefined,
        locationId: editLocation?.location.id || editLocationId.trim() || null,
      });
      onUserUpdated(result.user);
      setEditingUser(false);
      setSaveNotice('ব্যবহারকারীর প্রোফাইল আপডেট হয়েছে।');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'প্রোফাইল আপডেট করা যায়নি।');
    } finally {
      setSavingUser(false);
    }
  }

  if (!user && !provider) return null;
  const categoryNames = provider?.categoryIds
    .map((id) => categories.find((category) => category.id === id)?.nameBn)
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5" role="dialog" aria-modal="true" aria-label="ব্যবহারকারীর প্রোফাইল">
      <section className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#235643] bg-[#0D261D] text-[#F1F7F4] shadow-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#235643] bg-[#081D16] px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-bold text-base">পূর্ণাঙ্গ প্রোফাইল</h2>
            <p className="text-[11px] text-[#9CC0B1]">শুধু অনুমোদিত Admin / Creator দেখতে পারবেন</p>
          </div>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="rounded-lg p-2 text-[#BBD6CB] hover:bg-[#173C2E]"><X className="h-5 w-5" /></button>
        </header>

        <div className="space-y-4 p-4 sm:p-5">
          {user && (
            <section className="rounded-xl border border-[#235643] bg-[#081D16] p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-full bg-[#164B37]"><UserRound className="h-5 w-5 text-[#7DE0C1]" /></div>
                <div className="min-w-0">
                  <h3 className="font-bold">{user.fullName}</h3>
                  <p className="text-xs text-[#9CC0B1]">{user.role} · {user.accountStatus}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div><p className="text-[11px] text-[#8BB3A3]">প্রধান মোবাইল</p><p className="flex items-center gap-2 break-all"><Phone className="h-3.5 w-3.5" />{valueOrDash(user.phoneNormalized)}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">ইমেইল</p><p className="break-all">{valueOrDash(user.email)}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">ফোন যাচাই অবস্থা</p><p>{valueOrDash(user.phoneVerificationStatus)}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">অ্যাকাউন্ট তৈরি</p><p>{user.createdAt ? new Date(user.createdAt).toLocaleString('bn-BD') : 'তথ্য নেই'}</p></div>
                <div className="sm:col-span-2"><p className="text-[11px] text-[#8BB3A3]">User ID</p><p className="break-all font-mono text-xs">{user.id}</p></div>
              </div>
              {editingUser && (
                <form onSubmit={saveUserProfile} className="grid gap-3 border-t border-[#235643] pt-3">
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">পূর্ণ নাম
                    <input required minLength={2} value={editName} onChange={(event) => setEditName(event.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">মোবাইল নম্বর
                    <input required type="tel" value={editPhone} onChange={(event) => setEditPhone(event.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <p className="sm:col-span-2 text-xs font-semibold text-[#BBD6CB]">অতিরিক্ত মোবাইল নম্বর (ঐচ্ছিক, মূল নম্বরসহ সর্বোচ্চ ৫টি)</p>
                    {editMobileNumbers.map((value, index) => (
                      <input key={index} type="tel" inputMode="tel" value={value} maxLength={17}
                        onChange={(event) => setEditMobileNumbers((old) => old.map((item, i) => i === index ? event.target.value : item))}
                        placeholder={`বিকল্প নম্বর ${index + 1}`}
                        className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                    ))}
                  </div>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">ইমেইল (ঐচ্ছিক)
                    <input type="email" value={editEmail} onChange={(event) => setEditEmail(event.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <div className="grid gap-1 text-xs text-[#BBD6CB]"><span>ঠিকানা (বিভাগ → জেলা → উপজেলা/থানা → ইউনিয়ন/ওয়ার্ড)</span><AddressHierarchySelect selectedLocation={editLocation} onSelectLocation={(location) => { setEditLocation(location); setEditLocationId(location?.location.id || ''); }} showVillage={false} /></div>
                  {saveError && <p role="alert" className="text-xs text-rose-300">{saveError}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button disabled={savingUser} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#7DE0C1] px-4 text-xs font-bold text-[#05241B] disabled:opacity-60"><Save className="h-4 w-4" />{savingUser ? 'সংরক্ষণ হচ্ছে…' : 'পরিবর্তন সংরক্ষণ'}</button>
                    <button type="button" onClick={() => { setEditingUser(false); setSaveError(''); }} className="min-h-10 rounded-lg border border-[#426C5A] px-4 text-xs text-[#D6EAE1]">বাতিল</button>
                  </div>
                </form>
              )}
              {saveNotice && <p role="status" className="text-xs text-emerald-300">{saveNotice}</p>}
              {!editingUser && <button type="button" onClick={() => { setEditingUser(true); setSaveNotice(''); }} className="min-h-10 rounded-lg border border-emerald-600/50 bg-[#164B37] px-4 text-xs font-bold text-[#B8F3DC]">ব্যবহারকারীর তথ্য সম্পাদনা</button>}
            </section>
          )}

          {provider && (
            <section className="rounded-xl border border-[#235643] bg-[#081D16] p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Store className="h-5 w-5 text-[#7DE0C1]" />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold">{provider.displayName}</h3>
                  <p className="text-xs text-[#9CC0B1]">{provider.entityKind === 'shop' ? 'প্রতিষ্ঠান / দোকান' : 'সেবা প্রদানকারী কর্মী / ব্যক্তি'}</p>
                </div>
                {provider.verificationStatus === 'verified' && <BadgeCheck className="h-5 w-5 text-emerald-400" />}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div><p className="text-[11px] text-[#8BB3A3]">মোবাইল</p><p>{valueOrDash(provider.phoneNormalized)}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">বিকল্প মোবাইল</p><p>{valueOrDash(provider.altPhone)}</p></div>
                <div className="sm:col-span-2"><p className="text-[11px] text-[#8BB3A3]">ঠিকানা</p><p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />{valueOrDash(provider.addressBn)}</p></div>
                <div className="sm:col-span-2"><p className="text-[11px] text-[#8BB3A3]">ক্যাটাগরি</p><p>{categoryNames || 'ক্যাটাগরি নির্ধারিত নয়'}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">সার্ভিস মোড</p><p>{valueOrDash(provider.serviceMode)}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">যাচাই অবস্থা</p><p>{valueOrDash(provider.verificationStatus)}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">অভিজ্ঞতা</p><p>{provider.experienceYears || 0} বছর</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">রেটিং / রিভিউ</p><p>{provider.ratingAvg || 0} / ৫ · {provider.reviewCount || 0}টি</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">মূল্য শুরু</p><p>৳{provider.baseRate || 0}</p></div>
                <div><p className="text-[11px] text-[#8BB3A3]">কাজের সময়</p><p>{valueOrDash(provider.openingHours)}</p></div>
                <div className="sm:col-span-2"><p className="text-[11px] text-[#8BB3A3]">পরিচিতি</p><p className="whitespace-pre-wrap">{valueOrDash(provider.bioBn)}</p></div>
                <div className="sm:col-span-2"><p className="text-[11px] text-[#8BB3A3]">Provider ID</p><p className="break-all font-mono text-xs">{provider.id}</p></div>
                <div className="sm:col-span-2"><p className="text-[11px] text-[#8BB3A3]">User ID</p><p className="break-all font-mono text-xs">{provider.userId}</p></div>
              </div>
              {editingProvider && providerDraft && (
                <form onSubmit={saveProviderProfile} className="grid gap-3 border-t border-[#235643] pt-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs text-[#BBD6CB] sm:col-span-2">নাম
                    <input required value={providerDraft.displayName} onChange={(e) => updateProviderDraft('displayName', e.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <div className="sm:col-span-2"><ProfileImagePicker value={providerDraft.profileImageUrl || ''} onChange={(value) => updateProviderDraft('profileImageUrl', value)} label="প্রতিষ্ঠান / কর্মীর ছবি" /></div>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">প্রধান মোবাইল
                    <input required type="tel" value={providerDraft.phoneNormalized} onChange={(e) => updateProviderDraft('phoneNormalized', e.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">বিকল্প মোবাইল
                    <input value={(providerDraft.additionalPhones || []).join(', ')} onChange={(e) => updateProviderDraft('additionalPhones', e.target.value.split(',').map((v) => v.trim()).filter(Boolean).slice(0, 4))} placeholder="কমা দিয়ে সর্বোচ্চ ৪টি" className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB] sm:col-span-2">ঠিকানা
                    <textarea required value={providerDraft.addressBn} onChange={(e) => updateProviderDraft('addressBn', e.target.value)} className="min-h-20 rounded-lg border border-[#235643] bg-[#102C21] px-3 py-2 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">সার্ভিস মোড
                    <select value={providerDraft.serviceMode} onChange={(e) => updateProviderDraft('serviceMode', e.target.value as ProviderProfile['serviceMode'])} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white">
                      <option value="home">Home</option><option value="shop">Shop</option><option value="both">Both</option>
                    </select>
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">অভিজ্ঞতা (বছর)
                    <input type="number" min="0" value={providerDraft.experienceYears} onChange={(e) => updateProviderDraft('experienceYears', Number(e.target.value))} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">সেবা মূল্য
                    <input type="number" min="0" value={providerDraft.baseRate} onChange={(e) => updateProviderDraft('baseRate', Number(e.target.value))} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">যাতায়াত ফি
                    <input type="number" min="0" value={providerDraft.travelFeeBase} onChange={(e) => updateProviderDraft('travelFeeBase', Number(e.target.value))} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">সর্বোচ্চ সেবা দূরত্ব (KM)
                    <input type="number" min="0" value={providerDraft.maxTravelRadiusKm} onChange={(e) => updateProviderDraft('maxTravelRadiusKm', Number(e.target.value))} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <div className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-[#BBD6CB]">ঠিকানা (বিভাগ → জেলা → উপজেলা/থানা → ইউনিয়ন/ওয়ার্ড)</span><AddressHierarchySelect selectedLocation={providerLocation} onSelectLocation={(location) => { setProviderLocation(location); setProviderLocationId(location?.location.id || ''); }} showVillage={false} /></div>
                  <div className="sm:col-span-2"><LocationSearchInput selectedLocation={providerPostOffice} onSelectLocation={setProviderPostOffice} locationType="post_office" parentLocation={providerLocation} placeholder="পোস্ট অফিস নির্বাচন (ঐচ্ছিক)" /></div>
                  <div className="sm:col-span-2"><LocationSearchInput selectedLocation={providerVillage} onSelectLocation={setProviderVillage} locationType="village" parentLocation={providerLocation} placeholder="গ্রাম / মহল্লা নির্বাচন (ঐচ্ছিক)" /></div>
                  <label className="grid gap-1 text-xs text-[#BBD6CB] sm:col-span-2">তালিকায় না থাকলে গ্রাম / মহল্লা<input value={providerVillageText} onChange={(e) => setProviderVillageText(e.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" /></label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB] sm:col-span-2">স্টেশন / বাজার / পরিচিত স্থান<input value={providerStation} onChange={(e) => setProviderStation(e.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" /></label>
                  <div className="sm:col-span-2 rounded-xl border border-[#26785F] bg-[#081D16] p-3 space-y-2"><div className="text-xs font-semibold text-[#BBD6CB]">দোকান / কর্মস্থলের GPS</div><button type="button" onClick={() => { if (!navigator.geolocation) { setProviderGpsStatus('এই ব্রাউজারে GPS পাওয়া যাচ্ছে না।'); return; } setProviderGpsStatus('GPS নেওয়া হচ্ছে…'); navigator.geolocation.getCurrentPosition((pos) => { updateProviderDraft('lat', pos.coords.latitude); updateProviderDraft('lng', pos.coords.longitude); updateProviderDraft('coordinateAccuracy', 'gps'); setProviderGpsStatus('GPS পিন নেওয়া হয়েছে।'); }, () => setProviderGpsStatus('GPS পাওয়া যায়নি; অনুমতি ও অবস্থান পরীক্ষা করুন।'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }); }} className="min-h-10 rounded-lg bg-[#14533D] px-3 text-xs font-semibold text-white">বর্তমান জায়গার GPS পিন নিন</button>{providerGpsStatus && <p className="text-xs text-emerald-200">{providerGpsStatus}</p>}<div className="grid grid-cols-2 gap-2"><label className="grid gap-1 text-[11px]">Latitude<input type="number" step="any" value={Number.isFinite(providerDraft.lat) ? providerDraft.lat : ''} onChange={(e) => updateProviderDraft('lat', e.target.value === '' ? Number.NaN : Number(e.target.value))} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" /></label><label className="grid gap-1 text-[11px]">Longitude<input type="number" step="any" value={Number.isFinite(providerDraft.lng) ? providerDraft.lng : ''} onChange={(e) => updateProviderDraft('lng', e.target.value === '' ? Number.NaN : Number(e.target.value))} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" /></label></div></div>
                  <label className="grid gap-1 text-xs text-[#BBD6CB] sm:col-span-2">দক্ষতা (কমা দিয়ে)
                    <input value={providerDraft.skills.join(', ')} onChange={(e) => updateProviderDraft('skills', e.target.value.split(',').map((v) => v.trim()).filter(Boolean))} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB] sm:col-span-2">পরিচিতি
                    <textarea value={providerDraft.bioBn} onChange={(e) => updateProviderDraft('bioBn', e.target.value)} className="min-h-20 rounded-lg border border-[#235643] bg-[#102C21] px-3 py-2 text-sm text-white" />
                  </label>
                  <label className="grid gap-1 text-xs text-[#BBD6CB]">কাজের সময়
                    <input value={providerDraft.openingHours} onChange={(e) => updateProviderDraft('openingHours', e.target.value)} className="min-h-10 rounded-lg border border-[#235643] bg-[#102C21] px-3 text-sm text-white" />
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#BBD6CB]"><input type="checkbox" checked={providerDraft.availableNow} onChange={(e) => updateProviderDraft('availableNow', e.target.checked)} /> এখন সেবা উপলব্ধ</label>
                  <div className="sm:col-span-2"><p className="mb-2 text-xs font-semibold text-[#BBD6CB]">সেবা ক্যাটাগরি</p><div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {categories.map((category) => <label key={category.id} className="flex items-center gap-2 text-xs text-[#D6EAE1]"><input type="checkbox" checked={providerDraft.categoryIds.includes(category.id)} onChange={(e) => updateProviderDraft('categoryIds', e.target.checked ? [...providerDraft.categoryIds, category.id] : providerDraft.categoryIds.filter((id) => id !== category.id))} />{category.nameBn}</label>)}
                  </div></div>
                  {providerError && <p role="alert" className="sm:col-span-2 text-xs text-rose-300">{providerError}</p>}
                  <div className="sm:col-span-2 flex flex-wrap gap-2">
                    <button disabled={savingProvider} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#7DE0C1] px-4 text-xs font-bold text-[#05241B] disabled:opacity-60"><Save className="h-4 w-4" />{savingProvider ? 'সংরক্ষণ হচ্ছে…' : 'পরিবর্তন সংরক্ষণ'}</button>
                    <button type="button" onClick={() => { setProviderDraft({ ...provider, additionalPhones: [...(provider.additionalPhones || [])] }); setProviderLocationId(provider.serviceAreaIds?.[0] || ''); setProviderLocation(null); setProviderPostOffice(null); setProviderVillage(null); setProviderVillageText(''); setProviderStation(''); setProviderGpsStatus(''); setEditingProvider(false); setProviderError(''); }} className="min-h-10 rounded-lg border border-[#426C5A] px-4 text-xs text-[#D6EAE1]">বাতিল</button>
                  </div>
                </form>
              )}
              {providerNotice && <p role="status" className="text-xs text-emerald-300">{providerNotice}</p>}
              {!editingProvider && <button type="button" onClick={() => { setProviderDraft({ ...provider, additionalPhones: [...(provider.additionalPhones || [])] }); setProviderLocationId(provider.serviceAreaIds?.[0] || ''); setProviderLocation(null); void api.getLocationsHierarchy().then(({ items }) => { const id = provider.serviceAreaIds?.[0] || provider.unionOrAreaId || provider.policeStationId || provider.upazilaId || provider.districtId || provider.divisionId; setProviderLocation(items.find((item) => item.location.id === id) || null); }); setEditingProvider(true); setProviderNotice(''); }} className="min-h-10 rounded-lg border border-emerald-600/50 bg-[#164B37] px-4 text-xs font-bold text-[#B8F3DC]">প্রোফাইল সম্পাদনা করুন</button>}
              {provider.branches && provider.branches.length > 0 && (
                <div className="border-t border-[#235643] pt-3"><h4 className="mb-2 text-xs font-bold">শাখাসমূহ</h4>{provider.branches.map((branch) => <div key={branch.id} className="mb-2 rounded-lg bg-[#102C21] p-2 text-xs"><p className="font-semibold">{branch.name}</p><p className="text-[#BBD6CB]">{branch.address}</p><p className="text-[#8BB3A3]">{branch.openingHours}</p></div>)}</div>
              )}
            </section>
          )}
          <p className="text-[11px] leading-relaxed text-[#8BB3A3]">যে তথ্য সংরক্ষিত নেই, সেটি এখানে “তথ্য দেওয়া হয়নি” হিসেবে দেখানো হবে। এই স্ক্রিনে কোনো গোপন পাসওয়ার্ড বা ব্যক্তিগত নিরাপত্তা তথ্য দেখানো হয় না।</p>
        </div>
      </section>
    </div>
  );
}
