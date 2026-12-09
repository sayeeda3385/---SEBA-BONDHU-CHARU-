import {
  Bookmark,
  Building2,
  Edit3,
  KeyRound,
  Plus,
  Save,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type {
  LocationSearchResult,
  ProviderProfile,
  ServiceCategory,
  ServiceLocationType,
  UserAccount,
} from '../lib/types';
import { LocationSearchInput } from './LocationSearchInput';
import { AddressHierarchySelect } from './AddressHierarchySelect';
import { PhonebookContactButton } from './PhonebookContactButton';
import { ProviderWorkspace } from './ProviderWorkspace';
import { ProfileImagePicker } from './ProfileImagePicker';

interface UserPanelProps {
  currentUser: UserAccount | null;
  myProviderProfile: ProviderProfile | null;
  allProviders: ProviderProfile[];
  categories: ServiceCategory[];
  lang?: 'bn' | 'en';
  onUserUpdated: (user: UserAccount) => void;
  onCatalogUpdated: () => void;
  onSelectProvider: (provider: ProviderProfile) => void;
  onOpenAuth: (initialMode?: 'login' | 'register' | 'creator' | 'recovery') => void;
  initialSubTab?: 'contributions' | 'profile' | 'saved' | 'provider_settings';
}

type UserPanelTab = 'contributions' | 'profile' | 'saved' | 'provider_settings';

export function UserPanel({
  currentUser,
  myProviderProfile,
  allProviders,
  categories,
  lang = 'bn',
  onUserUpdated,
  onCatalogUpdated,
  onSelectProvider,
  onOpenAuth,
  initialSubTab = 'contributions',
}: UserPanelProps) {
  const [subTab, setSubTab] = useState<UserPanelTab>(initialSubTab);
  const [myContributions, setMyContributions] = useState<ProviderProfile[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Add / Edit Provider/Institution Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [entityKind, setEntityKind] = useState<'worker' | 'shop'>('shop');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [providerAdditionalPhones, setProviderAdditionalPhones] = useState<string[]>(['', '', '', '']);
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>([categories[0]?.id || 'cat-electric']);
  const [serviceMode, setServiceMode] = useState<ServiceLocationType>('both');
  const [selectedLocation, setSelectedLocation] = useState<LocationSearchResult | null>(null);
  const [selectedPostOffice, setSelectedPostOffice] = useState<LocationSearchResult | null>(null);
  const [selectedVillage, setSelectedVillage] = useState<LocationSearchResult | null>(null);
  const [villageText, setVillageText] = useState('');
  const [addressBn, setAddressBn] = useState('');
  const [stationName, setStationName] = useState('');
  const [baseRate, setBaseRate] = useState('400');
  const [travelFeeBase, setTravelFeeBase] = useState('100');
  const [openingHours, setOpeningHours] = useState('সকাল ৯:০০ – রাত ৯:০০');
  const [skillsText, setSkillsText] = useState('');
  const [bioBn, setBioBn] = useState('');
  const [providerProfileImageUrl, setProviderProfileImageUrl] = useState('');
  const [providerCoords, setProviderCoords] = useState<{lat:number;lng:number} | null>(null);
  const [providerGpsStatus, setProviderGpsStatus] = useState('');
  const [submittingProvider, setSubmittingProvider] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // User Profile Edit State
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');
  const [profileMobileNumbers, setProfileMobileNumbers] = useState<string[]>([]);
  const [profileLocation, setProfileLocation] = useState<LocationSearchResult | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Update State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (!currentUser) {
      setMyContributions([]);
      return;
    }
    setProfileName(currentUser.fullName);
    setProfileEmail(currentUser.email || '');
    setProfileMobileNumbers([...(currentUser.mobileNumbers || []), '', '', '', ''].slice(0, 4));
    loadMyContributions();
  }, [currentUser]);

  async function loadMyContributions() {
    setLoadingList(true);
    try {
      const res = await api.getMyProviders();
      setMyContributions(res.items);
    } catch (err: unknown) {
      // Keep the last successful list visible and show the actual loading error.
      // Silently replacing it with [] made saved contributions look deleted.
      setError(err instanceof Error ? err.message : 'আপনার যুক্ত করা তথ্য লোড করা যায়নি। আবার চেষ্টা করুন।');
    } finally {
      setLoadingList(false);
    }
  }

  function resetContributionForm() {
    setEditingId(null);
    setEntityKind('shop');
    setDisplayName('');
    setPhone('');
    setProviderAdditionalPhones(['', '', '', '']);
    setSelectedCatIds([categories[0]?.id || 'cat-electric']);
    setServiceMode('both');
    setSelectedLocation(null);
    setSelectedPostOffice(null);
    setSelectedVillage(null);
    setVillageText('');
    setAddressBn('');
    setStationName('');
    setBaseRate('400');
    setTravelFeeBase('100');
    setOpeningHours('সকাল ৯:০০ – রাত ৯:০০');
    setSkillsText('');
    setBioBn('');
    setProviderProfileImageUrl('');
    setProviderCoords(null);
    setProviderGpsStatus('');
  }

  function captureProviderGps() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setProviderGpsStatus('সঠিক GPS নিতে HTTPS-সমর্থিত ব্রাউজার প্রয়োজন।');
      return;
    }
    setProviderGpsStatus('দোকান/কর্মস্থলের বর্তমান GPS নেওয়া হচ্ছে...');
    navigator.geolocation.getCurrentPosition((position) => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        setProviderGpsStatus('বৈধ GPS স্থানাঙ্ক পাওয়া যায়নি।');
        return;
      }
      setProviderCoords({lat,lng});
      setProviderGpsStatus('সঠিক GPS পিন সংরক্ষণের জন্য প্রস্তুত।');
    }, (error) => {
      setProviderGpsStatus(error.code === 1 ? 'GPS অনুমতি বন্ধ। Browser Site Settings থেকে Location Allow করুন।' : error.code === 2 ? 'এই স্থানে GPS পাওয়া যায়নি।' : 'GPS নিতে সময় শেষ। আবার চেষ্টা করুন।');
    }, {enableHighAccuracy:true,timeout:20000,maximumAge:0});
  }

  function startEditContribution(item: ProviderProfile) {
    setEditingId(item.id);
    setEntityKind(item.entityKind);
    setDisplayName(item.displayName);
    setPhone(item.phoneNormalized);
    setProviderAdditionalPhones([...(item.additionalPhones || []), '', '', '', ''].slice(0, 4));
    setSelectedCatIds(item.categoryIds.length > 0 ? item.categoryIds : [categories[0]?.id || 'cat-other']);
    setServiceMode(item.serviceMode);
    setAddressBn(item.addressBn);
    setStationName('');
    setBaseRate(String(item.baseRate));
    setTravelFeeBase(String(item.travelFeeBase));
    setOpeningHours(item.openingHours);
    setSkillsText(item.skills.join(', '));
    setBioBn(item.bioBn);
    setProviderProfileImageUrl(item.profileImageUrl || '');
    setProviderCoords(item.coordinateAccuracy === 'gps' ? {lat:item.lat,lng:item.lng} : null);
    setProviderGpsStatus(item.coordinateAccuracy === 'gps' ? 'আগে সংরক্ষিত GPS পিন লোড হয়েছে।' : 'সঠিক GPS পিন এখনো সংরক্ষিত নেই।');
    setError('');
    setNotice('');
  }

  async function handleSaveContribution(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSubmittingProvider(true);
    try {
      const fullAddressBn = [
        stationName.trim() ? `স্টেশন: ${stationName.trim()}` : '',
        selectedPostOffice?.location.nameBn ? `পোস্ট অফিস: ${selectedPostOffice.location.nameBn}` : '',
        selectedVillage?.location.nameBn ? `গ্রাম: ${selectedVillage.location.nameBn}` : '',
        villageText.trim() ? `গ্রাম/মহল্লা: ${villageText.trim()}` : '',
        addressBn.trim(),
      ]
        .filter(Boolean)
        .join(', ');
      const skillsArr = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingId) {
        await api.updateProvider(editingId, {
          entityKind,
          displayName,
          phone,
          additionalPhones: providerAdditionalPhones.map((value) => value.trim()).filter(Boolean),
          categoryIds: selectedCatIds,
          serviceMode,
          locationId: selectedLocation?.location.id,
          addressBn: fullAddressBn,
          ...(providerCoords ? {lat:providerCoords.lat,lng:providerCoords.lng} : {}),
          baseRate: Number(baseRate) || 0,
          travelFeeBase: serviceMode === 'shop' ? 0 : Number(travelFeeBase) || 0,
          openingHours,
          skills: skillsArr,
          bioBn,
          profileImageUrl: providerProfileImageUrl,
        });
        setNotice('প্রতিষ্ঠান / কর্মীর তথ্য সফলভাবে এডিট ও সংরক্ষণ হয়েছে।');
      } else {
        await api.createCommunityProvider({
          entityKind,
          displayName,
          phone,
          additionalPhones: providerAdditionalPhones.map((value) => value.trim()).filter(Boolean),
          categoryIds: selectedCatIds,
          serviceMode,
          locationId: selectedLocation?.location.id,
          addressBn: fullAddressBn || selectedLocation?.displayBn || 'বাংলাদেশ',
          ...(providerCoords ? {lat:providerCoords.lat,lng:providerCoords.lng} : {}),
          baseRate: Number(baseRate) || 350,
          travelFeeBase: serviceMode === 'shop' ? 0 : Number(travelFeeBase) || 100,
          openingHours,
          skills: skillsArr,
          bioBn,
          profileImageUrl: providerProfileImageUrl,
        });
        setNotice('নতুন তথ্য যুক্ত হয়েছে। প্রশাসনিক রিভিউ ও অনুমোদনের পর এটি পাবলিক সার্চে প্রদর্শিত হবে।');
      }
      resetContributionForm();
      await loadMyContributions();
      onCatalogUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'সংরক্ষণ ব্যর্থ হয়েছে।');
    } finally {
      setSubmittingProvider(false);
    }
  }

  async function handleDeleteContribution(id: string) {
    setError('');
    setNotice('');
    try {
      await api.deleteProvider(id);
      setConfirmDeleteId(null);
      if (editingId === id) resetContributionForm();
      setNotice('তথ্যটি সফলভাবে বিয়োজন (মুছে ফেলা) হয়েছে।');
      await loadMyContributions();
      onCatalogUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'মুছে ফেলা যায়নি।');
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSavingProfile(true);
    try {
      const res = await api.updateMe({
        fullName: profileName,
        email: profileEmail,
        locationId: profileLocation?.location.id ?? currentUser?.locationId ?? null,
        mobileNumbers: profileMobileNumbers.map((value) => value.trim()).filter(Boolean),
      });
      onUserUpdated(res.user);
      setNotice('আপনার ইউজার প্রোফাইল তথ্য হালনাগাদ হয়েছে।');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'প্রোফাইল সংরক্ষণ ব্যর্থ।');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSavingPassword(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setNotice('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'পাসওয়ার্ড পরিবর্তন ব্যর্থ।');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleRemoveFavorite(providerId: string) {
    try {
      const res = await api.toggleFavorite(providerId);
      onUserUpdated(res.user);
    } catch {
      // ignore
    }
  }

  if (!currentUser) {
    return (
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-8 sm:p-10 text-center space-y-4">
        <UserPlus className="w-9 h-9 text-[#6EE7B7] mx-auto" />
        <h2 className="text-xl font-bold text-[#F1F7F4]">ইউজার প্যানেল ও কমিউনিটি তথ্য সংযোজন</h2>
        <p className="text-sm text-[#A7C4B8] max-w-xl mx-auto leading-relaxed">
          গ্রাহক, কর্মী বা প্রতিষ্ঠান মালিক হিসেবে লগইন করুন। এখান থেকে আপনার প্রোফাইল এডিট করতে, নতুন সেবা প্রদানকারী প্রতিষ্ঠান বা ব্যক্তির তথ্য যুক্ত করতে এবং নিজের যুক্ত করা তথ্য এডিট বা বিয়োজন করতে পারবেন।
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-5 py-2.5 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors"
          >
            লগইন / গ্রাহক নিবন্ধন
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('creator')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors inline-flex items-center gap-2"
          >
            <Shield className="w-4 h-4" />
            <span>অ্যাডমিন / ক্রিয়েটর অ্যাকাউন্ট তৈরি</span>
          </button>
        </div>
      </div>
    );
  }

  const savedIds = currentUser.savedProviderIds || [];
  const savedProviders = allProviders.filter((p) => savedIds.includes(p.id));
  const isProviderAccount =
    currentUser.role === 'provider' || currentUser.role === 'shop_owner' || Boolean(myProviderProfile);

  return (
    <div className="space-y-6">
      {/* Header + Sub-Navigation */}
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1A4234] pb-4">
          <div>
            <h2 className="text-xl font-bold text-[#F1F7F4]">
              ইউজার প্যানেল · {currentUser.fullName}
            </h2>
            <p className="text-xs text-[#9CC0B1] mt-1 flex flex-wrap items-center gap-1.5">
              <span className="font-mono-tabular text-[#6EE7B7]">{currentUser.phoneNormalized}</span>
              <span aria-hidden="true">·</span>
              <span>অ্যাকাউন্ট ধরন: {currentUser.role}</span>
              {currentUser.email && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{currentUser.email}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-1 bg-[#081D16] border border-[#1B4636] p-1 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSubTab('contributions')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                subTab === 'contributions' ? 'bg-[#9A3D12] text-white' : 'text-[#9CC0B1] hover:text-white'
              }`}
            >
              প্রতিষ্ঠান / কর্মী যুক্ত ও এডিট
            </button>
            <button
              type="button"
              onClick={() => setSubTab('profile')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                subTab === 'profile' ? 'bg-[#9A3D12] text-white' : 'text-[#9CC0B1] hover:text-white'
              }`}
            >
              প্রোফাইল ও পাসওয়ার্ড
            </button>
            <button
              type="button"
              onClick={() => setSubTab('saved')}
              className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                subTab === 'saved' ? 'bg-[#9A3D12] text-white' : 'text-[#9CC0B1] hover:text-white'
              }`}
            >
              সংরক্ষিত ({savedProviders.length})
            </button>
            {isProviderAccount && (
              <button
                type="button"
                onClick={() => setSubTab('provider_settings')}
                className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                  subTab === 'provider_settings'
                    ? 'bg-[#9A3D12] text-white'
                    : 'text-[#9CC0B1] hover:text-white'
                }`}
              >
                আমার কর্মী/দোকান সেটিংস
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-3.5">
            <div className="text-xs text-[#8BB3A3]">আমার যুক্ত করা তথ্য</div>
            <div className="text-xl font-extrabold text-[#F1F7F4] mt-0.5 font-mono-tabular">
              {myContributions.length}
            </div>
          </div>
          <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-3.5">
            <div className="text-xs text-[#8BB3A3]">সংরক্ষিত তালিকা</div>
            <div className="text-xl font-extrabold text-[#F1F7F4] mt-0.5 font-mono-tabular">
              {savedProviders.length}
            </div>
          </div>
          <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-3.5">
            <div className="text-xs text-[#8BB3A3]">অবস্থা</div>
            <div className="text-sm font-bold text-[#6EE7B7] mt-1.5">
              {currentUser.accountStatus === 'active' ? 'সক্রিয় (Active)' : 'স্থগিত'}
            </div>
          </div>
          <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-3.5">
            <div className="text-xs text-[#8BB3A3]">অ্যাডমিন অনুমোদন</div>
            <div className="text-sm font-bold text-[#E6F2EC] mt-1.5">
              {currentUser.role === 'super_admin' || currentUser.role === 'admin'
                ? 'অ্যাডমিন সক্রিয়'
                : 'সাধারণ ব্যবহারকারী'}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-xl">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 text-xs font-medium text-emerald-200 bg-emerald-950/80 border border-emerald-500/40 rounded-xl">
          {notice}
        </div>
      )}

      {/* TAB 1: Add, Edit & Delete Service Providers / Institutions */}
      {subTab === 'contributions' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveContribution}
            className="lg:col-span-5 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
                {editingId ? (
                  <>
                    <Edit3 className="w-4 h-4 text-amber-400" />
                    <span>প্রতিষ্ঠান / কর্মীর তথ্য এডিট</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 text-[#6EE7B7]" />
                    <span>সেবা প্রদানকারী প্রতিষ্ঠান বা ব্যক্তি যুক্ত করুন</span>
                  </>
                )}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetContributionForm}
                  className="text-xs font-semibold text-[#9CC0B1] hover:text-white"
                >
                  নতুন ফর্ম
                </button>
              )}
            </div>

            <p className="text-xs text-[#9CC0B1] leading-relaxed">
              গ্রাহক বা যেকোনো ব্যবহারকারী আপনার এলাকার পরিচিত মিস্ত্রি, টেকনিশিয়ান বা সার্ভিস প্রতিষ্ঠানের তথ্য এখানে যুক্ত, এডিট ও প্রয়োজনে বিয়োজন করতে পারবেন।
            </p>

            <div>
              <label htmlFor="comm-station" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                স্টেশন (যেমন: নয়াহাট)
              </label>
              <input
                id="comm-station"
                type="text"
                value={stationName}
                onChange={(e) => setStationName(e.target.value)}
                placeholder="স্টেশনের নাম লিখুন"
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEntityKind('shop')}
                className={`py-2 px-3 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 ${
                  entityKind === 'shop'
                    ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
                    : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>প্রতিষ্ঠান / দোকান</span>
              </button>
              <button
                type="button"
                onClick={() => setEntityKind('worker')}
                className={`py-2 px-3 text-xs font-semibold rounded-xl border flex items-center justify-center gap-1.5 ${
                  entityKind === 'worker'
                    ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
                    : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>ব্যক্তি / মিস্ত্রি</span>
              </button>
            </div>

            <PhonebookContactButton
              lang={lang}
              onSelectContact={({ name, phone: pickedPhone }) => {
                if (name) setDisplayName(name);
                if (pickedPhone) setPhone(pickedPhone);
              }}
            />

            <div>
              <label htmlFor="comm-name" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                {entityKind === 'shop' ? 'প্রতিষ্ঠান / দোকানের নাম *' : 'কর্মী / ব্যক্তির নাম *'}
              </label>
              <input
                id="comm-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={entityKind === 'shop' ? 'যেমন: কর্ণফুলী এসি সার্ভিস সেন্টার' : 'যেমন: মোঃ জসিম ইলেকট্রিশিয়ান'}
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>

            <ProfileImagePicker value={providerProfileImageUrl} onChange={setProviderProfileImageUrl} label="প্রতিষ্ঠান / কর্মীর ছবি" />

            <div>
              <label htmlFor="comm-phone" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                যোগাযোগের মোবাইল নম্বর *
              </label>
              <input
                id="comm-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] font-mono-tabular"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#C7DFD4]">অতিরিক্ত যোগাযোগ নম্বর (ঐচ্ছিক; মূল নম্বরসহ সর্বোচ্চ ৫টি)</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {providerAdditionalPhones.map((value, index) => (
                  <input key={index} type="tel" inputMode="tel" maxLength={17} value={value}
                    onChange={(e) => setProviderAdditionalPhones((old) => old.map((item, i) => i === index ? e.target.value : item))}
                    placeholder={`বিকল্প নম্বর ${index + 1} (ঐচ্ছিক)`}
                    className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]" />
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">সেবার ধরন (ক্যাটাগরি) *</span>
              <select
                aria-label="সেবার ক্যাটাগরি"
                value={selectedCatIds[0] || ''}
                onChange={(e) => setSelectedCatIds([e.target.value])}
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
              >
                {categories
                  .filter((c) => c.status === 'active')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameBn}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">সেবা প্রদানের স্থান</span>
              <div className="grid grid-cols-3 gap-1.5 text-xs font-semibold">
                {(
                  [
                    { id: 'home', label: 'হোম সার্ভিস' },
                    { id: 'shop', label: 'দোকানে সেবা' },
                    { id: 'both', label: 'উভয়ই' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setServiceMode(m.id)}
                    className={`py-2 px-2 rounded-xl border ${
                      serviceMode === m.id
                        ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
                        : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                ঠিকানা (ধাপে ধাপে নির্বাচন) {editingId ? '(পরিবর্তন করতে চাইলে)' : '*'}
              </span>
              <AddressHierarchySelect
                selectedLocation={selectedLocation}
                onSelectLocation={(location) => {
                  setSelectedLocation(location);
                  setSelectedPostOffice(null);
                  setSelectedVillage(null);
                }}
                showVillage={false}
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">পোস্ট অফিস নির্বাচন</span>
              <LocationSearchInput
                selectedLocation={selectedPostOffice}
                onSelectLocation={setSelectedPostOffice}
                locationType="post_office"
                parentLocation={selectedLocation}
                placeholder="পোস্ট অফিসের নাম বা পোস্ট কোড খুঁজুন..."
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">গ্রাম / মহল্লা নির্বাচন</span>
              <LocationSearchInput
                selectedLocation={selectedVillage}
                onSelectLocation={setSelectedVillage}
                locationType="village"
                parentLocation={selectedLocation}
                placeholder="গ্রামের নাম খুঁজুন; না পেলে নিচে লিখুন..."
              />
            </div>

            <div>
              <label htmlFor="comm-village-text" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                তালিকায় না থাকলে গ্রাম / মহল্লার নাম লিখুন
              </label>
              <input
                id="comm-village-text"
                type="text"
                value={villageText}
                onChange={(e) => setVillageText(e.target.value)}
                placeholder="যেমন: দক্ষিণ হুলাইন"
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>

            <div className="rounded-xl border border-[#26785F] bg-[#081D16] p-3 space-y-2">
              <div className="text-xs font-semibold text-[#C7DFD4]">দোকান / কর্মস্থলের সঠিক GPS অবস্থান</div>
              <button type="button" onClick={captureProviderGps} className="w-full min-h-11 rounded-lg bg-[#14533D] border border-[#2B8A67] text-sm font-semibold text-white">বর্তমান জায়গার GPS পিন নিন</button>
              {providerGpsStatus && <p role="status" className="text-xs text-emerald-200">{providerGpsStatus}</p>}
              {providerCoords && <p className="text-xs text-[#BBD6CB]">Lat: {providerCoords.lat.toFixed(6)} · Lng: {providerCoords.lng.toFixed(6)}</p>}
              <p className="text-[11px] text-[#9CC0B1]">GPS নেওয়ার সময় দোকান/কর্মস্থলে উপস্থিত থাকুন। শুধু এলাকা নির্বাচন করলে মানচিত্রে আনুমানিক এলাকা দেখানো হবে, নির্দিষ্ট দোকানের অবস্থান নয়।</p>
            </div>

            <div>
              <label htmlFor="comm-addr" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                বিস্তারিত ঠিকানা *
              </label>
              <input
                id="comm-addr"
                type="text"
                required
                value={addressBn}
                onChange={(e) => setAddressBn(e.target.value)}
                placeholder="রোড, বাজার, বাসা বা মার্কেটের নাম"
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="comm-rate" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  শুরুর মজুরি (৳)
                </label>
                <input
                  id="comm-rate"
                  type="number"
                  value={baseRate}
                  onChange={(e) => setBaseRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="comm-hours" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  সময়সূচি
                </label>
                <input
                  id="comm-hours"
                  type="text"
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="comm-skills" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                দক্ষতা / সেবার বিবরণ (কমা দিয়ে)
              </label>
              <input
                id="comm-skills"
                type="text"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="যেমন: ওয়্যারিং, এসি গ্যাস রিফিল, মোটর মেরামত"
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>

            <div>
              <label htmlFor="comm-bio" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                সংক্ষিপ্ত পরিচিতি
              </label>
              <textarea
                id="comm-bio"
                rows={2}
                value={bioBn}
                onChange={(e) => setBioBn(e.target.value)}
                placeholder="কাজের অভিজ্ঞতা ও সেবার মান সম্পর্কে লিখুন"
                className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingProvider}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>
                {submittingProvider
                  ? 'সংরক্ষণ হচ্ছে...'
                  : editingId
                    ? 'পরিবর্তন সংরক্ষণ করুন'
                    : 'তথ্য সফটওয়্যারে যুক্ত করুন'}
              </span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1A4234] pb-3">
              <h3 className="text-base font-bold text-[#F1F7F4]">
                আমার যুক্ত করা প্রতিষ্ঠান ও কর্মী ({myContributions.length})
              </h3>
            </div>

            {loadingList ? (
              <p className="text-xs text-[#9CC0B1] py-6 text-center">তথ্য লোড হচ্ছে...</p>
            ) : myContributions.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <p className="text-sm font-semibold text-[#E6F2EC]">
                  আপনি এখনো কোনো প্রতিষ্ঠান বা কর্মীর তথ্য যুক্ত করেননি
                </p>
                <p className="text-xs text-[#9CC0B1]">
                  বাম পাশের ফর্ম ব্যবহার করে আপনার এলাকার পরিচিত সার্ভিস দোকান বা মিস্ত্রির তথ্য যোগ করুন।
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#1A4234]">
                {myContributions.map((item) => (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="font-bold text-[#F1F7F4] text-sm">{item.displayName}</div>
                      <div className="text-[10px] font-mono text-[#6EE7B7] break-all">প্রোফাইল ID: {item.id}</div>
                      <div className="text-xs text-[#9CC0B1] flex flex-wrap items-center gap-1.5">
                        <span>{item.entityKind === 'shop' ? 'প্রতিষ্ঠান / দোকান' : 'ব্যক্তি / কর্মী'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-[#6EE7B7]">{item.phoneNormalized}</span>
                        <span aria-hidden="true">·</span>
                        <span>৳{item.baseRate}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            item.verificationStatus === 'verified'
                              ? 'text-[#6EE7B7] font-semibold'
                              : 'text-amber-300 font-semibold'
                          }
                        >
                          {item.verificationStatus === 'verified' ? 'যাচাইকৃত' : 'যাচাই অপেক্ষমাণ'}
                        </span>
                      </div>
                      <div className="text-xs text-[#BBD6CB] truncate">{item.addressBn}</div>
                    </div>

                    <div className="flex w-full sm:w-auto flex-wrap items-center gap-2 sm:shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectProvider(item)}
                        className="min-h-10 flex-1 sm:flex-none justify-center px-3 py-2 text-xs font-semibold text-[#D6EAE1] bg-[#081D16] border border-[#235643] rounded-lg hover:border-emerald-400"
                      >
                        দেখুন
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditContribution(item)}
                        className="min-h-10 flex-1 sm:flex-none justify-center px-3 py-2 text-xs font-semibold text-amber-200 bg-[#9A3D12]/30 border border-[#C25A27]/50 rounded-lg hover:bg-[#9A3D12]/50 inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>এডিট</span>
                      </button>
                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteContribution(item.id)}
                            className="px-2.5 py-1.5 text-xs font-semibold text-white bg-rose-700 rounded-lg"
                          >
                            নিশ্চিত মুছুন
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 text-xs font-semibold text-[#C7DFD4] bg-[#081D16] rounded-lg"
                          >
                            বাতিল
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-lg hover:bg-rose-900/60 inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>বিয়োজন</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Profile Edit & Password Change */}
      {subTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-[#F1F7F4]">ব্যক্তিগত তথ্য এডিট</h3>
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                পূর্ণ নাম *
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                ইমেইল (ঐচ্ছিক)
              </label>
              <input
                id="prof-email"
                type="email"
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D]"
              />
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#C7DFD4]">অতিরিক্ত মোবাইল নম্বর (সর্বোচ্চ ৪টি; মূল নম্বরসহ ৫টি)</div>
              {profileMobileNumbers.map((value, index) => (
                <input key={index} type="tel" inputMode="tel" value={value} maxLength={17}
                  onChange={(e) => setProfileMobileNumbers((old) => old.map((v, i) => i === index ? e.target.value : v))}
                  placeholder={`বিকল্প মোবাইল নম্বর ${index + 1} (ঐচ্ছিক)`}
                  className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]" />
              ))}
              <p className="text-[11px] text-[#8BB3A3]">প্রথম নম্বরটি লগইন নম্বর হিসেবে অপরিবর্তিত থাকবে। একই নম্বর পুনরায় ব্যবহার করা যাবে না।</p>
            </div>
            <div>
              <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                ঠিকানা পরিবর্তন (ধাপে ধাপে নির্বাচন)
              </span>
              <AddressHierarchySelect selectedLocation={profileLocation} onSelectLocation={setProfileLocation} showVillage={false} />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl flex items-center gap-2 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{savingProfile ? 'সংরক্ষণ হচ্ছে...' : 'প্রোফাইল আপডেট করুন'}</span>
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <span>পাসওয়ার্ড পরিবর্তন</span>
            </h3>
            <div>
              <label htmlFor="pw-current" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                বর্তমান পাসওয়ার্ড *
              </label>
              <input
                id="pw-current"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
              />
            </div>
            <div>
              <label htmlFor="pw-new" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
              />
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors"
            >
              {savingPassword ? 'পরিবর্তন হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন করুন'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Saved Favorites */}
      {subTab === 'saved' && (
        <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-5 space-y-4">
          <h3 className="text-base font-bold text-[#F1F7F4] flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-amber-400" />
            <span>সংরক্ষিত প্রোভাইডার ও প্রতিষ্ঠান ({savedProviders.length})</span>
          </h3>
          {savedProviders.length === 0 ? (
            <p className="text-xs text-[#9CC0B1] py-6 text-center">
              এখনো কোনো প্রোভাইডার সংরক্ষণ করা হয়নি। সেবা খোঁজার তালিকায় সংরক্ষণ বোতামে ক্লিক করে যোগ করুন।
            </p>
          ) : (
            <div className="divide-y divide-[#1A4234]">
              {savedProviders.map((p) => (
                <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-[#F1F7F4]">{p.displayName}</div>
                    <div className="text-xs text-[#9CC0B1]">
                      {p.addressBn} · ৳{p.baseRate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectProvider(p)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-lg"
                    >
                      বুকিং করুন
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveFavorite(p.id)}
                      className="px-3 py-1.5 text-xs font-semibold text-rose-200 bg-rose-950/60 border border-rose-500/40 rounded-lg"
                    >
                      সরিয়ে দিন
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Provider Self Settings */}
      {subTab === 'provider_settings' && isProviderAccount && (
        <ProviderWorkspace
          currentUser={currentUser}
          providerProfile={myProviderProfile}
          categories={categories}
          onUpdated={onCatalogUpdated}
          onOpenAuth={() => onOpenAuth('login')}
        />
      )}
    </div>
  );
}
