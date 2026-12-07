import { Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { ProviderProfile, ServiceCategory, ServiceLocationType, UserAccount } from '../lib/types';
import { RegistrationLocationSelector, type RegistrationAddressParts } from './RegistrationLocationSelector';

interface ProviderWorkspaceProps {
  currentUser: UserAccount | null;
  providerProfile: ProviderProfile | null;
  categories: ServiceCategory[];
  onUpdated: () => void;
  onOpenAuth: () => void;
}

export function ProviderWorkspace({
  currentUser,
  providerProfile,
  categories,
  onUpdated,
  onOpenAuth,
}: ProviderWorkspaceProps) {
  const [displayName, setDisplayName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [bioBn, setBioBn] = useState('');
  const [phoneNumbersText, setPhoneNumbersText] = useState('');
  const [serviceMode, setServiceMode] = useState<ServiceLocationType>('both');
  const [baseRate, setBaseRate] = useState('');
  const [travelFeeBase, setTravelFeeBase] = useState('100');
  const [maxTravelRadiusKm, setMaxTravelRadiusKm] = useState('10');
  const [openingHours, setOpeningHours] = useState('');
  const [availableNow, setAvailableNow] = useState(true);
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [providerLocationId, setProviderLocationId] = useState('');
  const [providerGps, setProviderGps] = useState<{lat:number;lng:number}|null>(null);
  const [providerGpsPrecision, setProviderGpsPrecision] = useState<'exact'|'area'>('area');
  const [providerAddressParts, setProviderAddressParts] = useState<RegistrationAddressParts>({divisionId:'',districtId:'',upazilaId:'',policeStationId:'',policeStationName:'',cityCorporationId:'',unionOrAreaId:'',municipalityId:'',wardId:'',wardName:'',localAreaName:'',villageName:'',stationName:''});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!providerProfile) return;
    setDisplayName(providerProfile.displayName);
    setOwnerName(providerProfile.ownerName || '');
    setBioBn(providerProfile.bioBn);
    setPhoneNumbersText((providerProfile.phoneNumbers || [providerProfile.phoneNormalized]).slice(1).join('\n'));
    setServiceMode(providerProfile.serviceMode);
    setBaseRate(providerProfile.baseRate ? String(providerProfile.baseRate) : '');
    setTravelFeeBase(String(providerProfile.travelFeeBase));
    setMaxTravelRadiusKm(String(providerProfile.maxTravelRadiusKm));
    setOpeningHours(providerProfile.openingHours);
    setAvailableNow(providerProfile.availableNow);
    setSelectedCats(providerProfile.categoryIds);
    setProviderLocationId(providerProfile.serviceAreaIds?.[0] || providerProfile.wardId || providerProfile.unionOrAreaId || providerProfile.cityCorporationId || providerProfile.policeStationId || providerProfile.upazilaId || providerProfile.districtId || '');
    setProviderGps(providerProfile.lat != null && providerProfile.lng != null ? {lat:providerProfile.lat,lng:providerProfile.lng} : null);
    setProviderGpsPrecision(providerProfile.mapLocationPrecision || 'area');
    setProviderAddressParts({divisionId:providerProfile.divisionId||'',districtId:providerProfile.districtId||'',upazilaId:providerProfile.upazilaId||'',policeStationId:providerProfile.policeStationId||'',policeStationName:providerProfile.policeStationName||'',cityCorporationId:providerProfile.cityCorporationId||'',unionOrAreaId:providerProfile.unionOrAreaId||'',municipalityId:providerProfile.municipalityId||'',wardId:providerProfile.wardId||'',wardName:providerProfile.wardName||'',localAreaName:providerProfile.localAreaName||'',villageName:providerProfile.villageName||'',stationName:providerProfile.stationName||''});
  }, [providerProfile]);

  if (!currentUser) {
    return (
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-10 text-center space-y-3">
        <h2 className="text-lg font-bold text-[#F1F7F4]">কর্মী ও দোকান প্রোফাইল প্যানেল</h2>
        <p className="text-sm text-[#A7C4B8] max-w-md mx-auto">
          আপনার সার্ভিস প্রোফাইল, হোম বনাম দোকান সেবার ধরন, মূল্য ও সময়সূচি পরিচালনা করতে কর্মী বা দোকান মালিক অ্যাকাউন্টে লগইন করুন।
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl"
        >
          লগইন / নিবন্ধন
        </button>
      </div>
    );
  }

  if (!providerProfile) {
    return (
      <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-8 text-center space-y-2">
        <h2 className="text-lg font-bold text-[#F1F7F4]">গ্রাহক অ্যাকাউন্ট সক্রিয় আছে</h2>
        <p className="text-sm text-[#A7C4B8]">
          কর্মী বা দোকান প্রোফাইল পরিচালনা করতে Provider বা Shop Owner অ্যাকাউন্ট দিয়ে লগইন করুন।
        </p>
      </div>
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!providerProfile) return;
    if (baseRate.trim() && (!Number.isFinite(Number(baseRate)) || Number(baseRate) < 0)) {
      setMsg('শুরুর মজুরি / রেট সঠিকভাবে লিখুন অথবা খালি রাখুন।');
      return;
    }
    setSaving(true);
    setMsg('');
    try {
      await api.updateProvider(providerProfile.id, {
        displayName,
        ownerName: providerProfile.entityKind === 'shop' ? ownerName.trim() : '',
        phoneNumbers: [providerProfile.phoneNormalized, ...phoneNumbersText.split(/[,;\n]+/).map((value) => value.trim()).filter(Boolean)].slice(0, 5),
        bioBn,
        serviceMode,
        baseRate: baseRate.trim() ? Number(baseRate) : 0,
        travelFeeBase: serviceMode === 'shop' ? 0 : Number(travelFeeBase) || 0,
        maxTravelRadiusKm: serviceMode === 'shop' ? 0 : Number(maxTravelRadiusKm) || 0,
        openingHours,
        availableNow,
        categoryIds: selectedCats.length > 0 ? selectedCats : providerProfile.categoryIds,
        locationId: providerLocationId || undefined,
        ...providerAddressParts,
        mapLat: providerGps?.lat ?? null,
        mapLng: providerGps?.lng ?? null,
        mapLocationPrecision: providerGps ? providerGpsPrecision : undefined,
      });
      setMsg('প্রোফাইল ও সেবার ধরন সফলভাবে সংরক্ষিত হয়েছে।');
      onUpdated();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'সংরক্ষণ ব্যর্থ হয়েছে।');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A4234] pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#F1F7F4]">প্রোভাইডার / দোকান প্রোফাইল সেটিংস</h2>
          <p className="text-xs text-[#9CC0B1] mt-0.5">
            যাচাই অবস্থা:{' '}
            <strong className="text-[#6EE7B7]">
              {providerProfile.verificationStatus === 'verified' ? 'যাচাইকৃত' : 'অ্যাডমিন পর্যালোচনাধীন'}
            </strong>
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#F1F7F4] bg-[#081D16] border border-[#1E4A3A] px-3 py-2 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={availableNow}
            onChange={(e) => setAvailableNow(e.target.checked)}
            className="rounded border-[#235643] accent-emerald-400"
          />
          <span>এখনই কাজের জন্য প্রস্তুত</span>
        </label>
      </div>

      {msg && (
        <div className="p-3 text-xs font-medium bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 rounded-lg">
          {msg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">প্রদর্শিত নাম / দোকানের নাম</label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
          />
        </div>

        {providerProfile.entityKind === 'shop' && <div>
          <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">প্রতিষ্ঠান / দোকান মালিকের নাম</label>
          <input type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="মালিকের পূর্ণ নাম" className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]" />
        </div>}
        <div className="rounded-xl border border-[#235643] bg-[#081D16] p-3 space-y-2">
          <h3 className="text-sm font-semibold text-emerald-200">প্রোফাইলের ঠিকানা ও GPS অবস্থান</h3>
          <RegistrationLocationSelector selected={null} onChange={(item)=>{if(item?.location?.id)setProviderLocationId(item.location.id)}} initialParts={providerAddressParts} onAddressChange={setProviderAddressParts} initialCoordinates={providerGps} onCoordinatesChange={(point, precision)=>{setProviderGps(point);setProviderGpsPrecision(precision);}} />
          <p className="text-[11px] text-[#9CC0B1]">{providerGps ? `সংরক্ষণের জন্য GPS: ${providerGps.lat.toFixed(6)}, ${providerGps.lng.toFixed(6)}` : 'GPS না নিলে ঠিকানা থেকে আনুমানিক অবস্থান খুঁজুন।'}</p>
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#C7DFD4]">প্রধান নম্বর (লগইন / প্রোফাইল নম্বর)</label>
          <input type="tel" readOnly value={providerProfile.phoneNormalized} className="w-full px-3.5 py-2 text-sm bg-[#102D22] border border-[#235643] rounded-xl text-[#8BB3A3]" />
          <label htmlFor="provider-extra-phones" className="block text-xs font-semibold text-[#C7DFD4] pt-2">অতিরিক্ত যোগাযোগ নম্বর (প্রধান নম্বরসহ সর্বোচ্চ ৫টি)</label>
          <textarea id="provider-extra-phones" rows={3} value={phoneNumbersText} onChange={(e) => setPhoneNumbersText(e.target.value)} placeholder="০১৮XXXXXXXX&#10;০১৯XXXXXXXX" className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]" />
          <p className="text-[11px] text-[#8BB3A3]">প্রতি লাইনে একটি নম্বর লিখুন অথবা কমা দিয়ে আলাদা করুন। একই নম্বর পুনরায় দেওয়া যাবে না।</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">সেবা প্রদানের ধরন (Service Location Type)</label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'home', label: 'শুধু হোম সার্ভিস' },
                { id: 'shop', label: 'শুধু দোকানে সেবা' },
                { id: 'both', label: 'বাসা ও দোকান উভয়ই' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setServiceMode(opt.id)}
                className={`py-2 px-3 text-xs font-semibold rounded-xl border transition-colors ${
                  serviceMode === opt.id
                    ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
                    : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {serviceMode !== 'shop' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#081D16] p-3.5 rounded-xl border border-[#1B4636]">
            <div>
              <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                সর্বোচ্চ যাতায়াত দূরত্ব (কিমি)
              </label>
              <input
                type="number"
                value={maxTravelRadiusKm}
                onChange={(e) => setMaxTravelRadiusKm(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                প্রাথমিক যাতায়াত ফি (৳)
              </label>
              <input
                type="number"
                value={travelFeeBase}
                onChange={(e) => setTravelFeeBase(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">শুরুর মজুরি / রেট (৳)</label>
            <input
              type="number"
              value={baseRate}
              onChange={(e) => setBaseRate(e.target.value)}
              placeholder="নিজে পূরণ করুন"
              min="0"
              className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] font-mono-tabular"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">কাজের সময়সূচি</label>
            <input
              type="text"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
            />
          </div>
        </div>

        <div>
          <span className="block text-xs font-semibold text-[#C7DFD4] mb-1.5">সেবার ক্যাটাগরি</span>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => {
              const active = selectedCats.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setSelectedCats((prev) =>
                      prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                    )
                  }
                  className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#9A3D12] text-white border-[#C25A27]'
                      : 'bg-[#081D16] text-[#C7DFD4] border-[#235643]'
                  }`}
                >
                  {c.nameBn}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#C7DFD4] mb-1">পরিচিতি ও কাজের বিবরণ</label>
          <textarea
            rows={3}
            value={bioBn}
            onChange={(e) => setBioBn(e.target.value)}
            className="w-full px-3.5 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl flex items-center gap-2 transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'প্রোফাইল সংরক্ষণ করুন'}</span>
        </button>
      </form>
    </div>
  );
}
