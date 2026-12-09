import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import type { LocationSearchResult } from '../lib/types';
import { MapPinPicker } from './MapPinPicker';

export interface RegistrationAddressParts {
  divisionId: string;
  districtId: string;
  upazilaId: string;
  policeStationId: string;
  policeStationName: string;
  cityCorporationId: string;
  unionOrAreaId: string;
  municipalityId: string;
  wardId: string;
  wardName: string;
  localAreaName: string;
  villageName: string;
  stationName: string;
  postOfficeId?: string;
  postOfficeName?: string;
  postOfficeCode?: string;
}
interface Props {
  selected: LocationSearchResult | null;
  onChange: (location: LocationSearchResult | null) => void;
  onAddressChange?: (parts: RegistrationAddressParts) => void;
  initialParts?: RegistrationAddressParts;
  onCoordinatesChange?: (point: { lat: number; lng: number }, precision: 'exact' | 'area') => void;
  initialCoordinates?: { lat: number; lng: number } | null;
}
const empty: RegistrationAddressParts = {
  divisionId: '', districtId: '', upazilaId: '', policeStationId: '', policeStationName: '',
  cityCorporationId: '', unionOrAreaId: '', municipalityId: '', wardId: '',
  wardName: '', localAreaName: '', villageName: '', stationName: '', postOfficeId: '', postOfficeName: '', postOfficeCode: '',
};

export function RegistrationLocationSelector({ selected, onChange, onAddressChange, initialParts, onCoordinatesChange, initialCoordinates }: Props) {
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [gpsPoint, setGpsPoint] = useState<{lat:number;lng:number}|null>(initialCoordinates || null);
  const [deviceGpsLoading, setDeviceGpsLoading] = useState(false);
  const [gpsQuery, setGpsQuery] = useState('');
  const [gpsCandidates, setGpsCandidates] = useState<Array<{lat:number;lng:number;displayName:string}>>([]);
  const [gpsSearching, setGpsSearching] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [parts, setParts] = useState<RegistrationAddressParts>({ ...empty, ...initialParts });
  const [divisions, setDivisions] = useState<LocationSearchResult[]>([]);
  const [districts, setDistricts] = useState<LocationSearchResult[]>([]);
  const [upazilas, setUpazilas] = useState<LocationSearchResult[]>([]);
  const [stations, setStations] = useState<LocationSearchResult[]>([]);
  const [unions, setUnions] = useState<LocationSearchResult[]>([]);
  const [municipalities, setMunicipalities] = useState<LocationSearchResult[]>([]);
  const [cities, setCities] = useState<LocationSearchResult[]>([]);
  const [wards, setWards] = useState<LocationSearchResult[]>([]);
  const [villages, setVillages] = useState<LocationSearchResult[]>([]);
  const [loading, setLoading] = useState<string[]>([]);

  const cls = 'w-full min-w-0 px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] focus:outline-none focus:border-emerald-400 disabled:opacity-50';
  const allItems = useMemo(() => [...wards, ...unions, ...municipalities, ...cities, ...villages, ...stations, ...upazilas, ...districts, ...divisions], [wards, unions, municipalities, cities, villages, stations, upazilas, districts, divisions]);

  useEffect(() => {
    let cancelled = false;
    setLoading(v => [...v, 'division']);
    api.getLocationChildren(null, ['division']).then(r => { if (!cancelled) setDivisions(r.items); })
      .catch(() => { if (!cancelled) setDivisions([]); })
      .finally(() => { if (!cancelled) setLoading(v => v.filter(x => x !== 'division')); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (initialParts) setParts({ ...empty, ...initialParts });
  }, [initialParts]);

  useEffect(() => {
    setGpsPoint(initialCoordinates || null);
  }, [initialCoordinates?.lat, initialCoordinates?.lng]);

  function captureDeviceGps() {
    if (!navigator.geolocation) { setGpsError('এই ডিভাইসে GPS সুবিধা পাওয়া যাচ্ছে না।'); return; }
    setDeviceGpsLoading(true); setGpsError('');
    navigator.geolocation.getCurrentPosition(
      position => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng) || point.lat < 20.5 || point.lat > 26.8 || point.lng < 88 || point.lng > 93) {
          setGpsError('বর্তমান GPS অবস্থান বাংলাদেশের সীমার বাইরে। ঠিকানা বা ম্যাপ পিন দিয়ে অবস্থান নির্বাচন করুন.');
        } else { setGpsPoint(point); onCoordinatesChange?.(point, 'exact'); setGpsError('ডিভাইসের GPS অবস্থান নেওয়া হয়েছে। সংরক্ষণ করলে এটি ব্যবহার হবে।'); }
        setDeviceGpsLoading(false);
      },
      error => { setGpsError(error.code === error.PERMISSION_DENIED ? 'GPS ব্যবহারের অনুমতি দিন, অথবা ঠিকানা থেকে আনুমানিক অবস্থান খুঁজুন।' : 'GPS অবস্থান পাওয়া যায়নি। আবার চেষ্টা করুন।'); setDeviceGpsLoading(false); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  useEffect(() => {
    if (!selected) return;
    const loc = selected.location;
    const next: RegistrationAddressParts = {
      ...parts,
      divisionId: loc.divisionId || parts.divisionId,
      districtId: loc.districtId || parts.districtId,
      upazilaId: loc.type === 'upazila' ? loc.id : (loc.upazilaId || parts.upazilaId),
      policeStationId: loc.type === 'police_station' ? loc.id : parts.policeStationId,
      policeStationName: loc.type === 'police_station' ? loc.nameBn : parts.policeStationName,
      cityCorporationId: loc.type === 'city_corporation' ? loc.id : parts.cityCorporationId,
      unionOrAreaId: loc.type === 'union' ? loc.id : parts.unionOrAreaId,
      municipalityId: loc.type === 'municipality' ? loc.id : parts.municipalityId,
      wardId: loc.type === 'ward' ? loc.id : parts.wardId,
      wardName: loc.type === 'ward' ? loc.nameBn : parts.wardName,
      villageName: loc.type === 'village' ? loc.nameBn : parts.villageName,
      stationName: loc.type === 'village'
        ? ((loc.nameBn === 'দক্ষিণ হুলাইন' || loc.nameEn === 'South Hulaine') ? 'নয়াহাট (Noyahat)' : (parts.stationName === 'নয়াহাট (Noyahat)' ? '' : parts.stationName))
        : parts.stationName,
    };
    setParts(next);
    onAddressChange?.(next);
  }, [selected]);

  useEffect(() => {
    if (!parts.divisionId) { setDistricts([]); return; }
    let cancelled = false;
    api.getLocationChildren(parts.divisionId, ['district']).then(r => { if (!cancelled) setDistricts(r.items); }).catch(() => { if (!cancelled) setDistricts([]); });
    return () => { cancelled = true; };
  }, [parts.divisionId]);

  useEffect(() => {
    if (!parts.districtId) { setUpazilas([]); setStations([]); setCities([]); return; }
    let cancelled = false;
    setLoading(v => [...v, 'district']);
    Promise.all([
      api.getLocationChildren(parts.districtId, ['upazila']),
      api.getLocationChildren(parts.districtId, ['city_corporation']),
    ]).then(([u, c]) => {
      if (!cancelled) { setUpazilas(u.items); setCities(c.items); }
    }).catch(() => {
      if (!cancelled) { setUpazilas([]); setCities([]); }
    }).finally(() => { if (!cancelled) setLoading(v => v.filter(x => x !== 'district')); });
    return () => { cancelled = true; };
  }, [parts.districtId]);

  useEffect(() => {
    if (!parts.districtId || (!parts.upazilaId && !parts.cityCorporationId)) { setStations([]); return; }
    let cancelled = false;
    const parentId = parts.upazilaId || parts.districtId;
    api.getLocationChildren(parentId, ['police_station'])
      .then(r => { if (!cancelled) setStations(r.items); })
      .catch(() => { if (!cancelled) setStations([]); });
    return () => { cancelled = true; };
  }, [parts.districtId, parts.upazilaId, parts.cityCorporationId]);

  useEffect(() => {
    if (!parts.upazilaId) { setUnions([]); setMunicipalities([]); return; }
    let cancelled = false;
    Promise.all([
      api.getLocationChildren(parts.upazilaId, ['union']),
      api.getLocationChildren(parts.upazilaId, ['municipality']),
    ]).then(([u, m]) => {
      if (!cancelled) { setUnions(u.items); setMunicipalities(m.items); }
    }).catch(() => { if (!cancelled) { setUnions([]); setMunicipalities([]); } });
    return () => { cancelled = true; };
  }, [parts.upazilaId]);

  useEffect(() => {
    const parent = parts.cityCorporationId || parts.municipalityId || parts.unionOrAreaId;
    if (!parent) { setWards([]); return; }
    let cancelled = false;
    api.getLocationChildren(parent, ['ward']).then(r => { if (!cancelled) setWards(r.items); }).catch(() => { if (!cancelled) setWards([]); });
    return () => { cancelled = true; };
  }, [parts.cityCorporationId, parts.municipalityId, parts.unionOrAreaId]);

  useEffect(() => {
    const parentIds = [parts.wardId, parts.unionOrAreaId, parts.municipalityId, parts.cityCorporationId, parts.upazilaId, parts.policeStationId].filter(Boolean) as string[];
    if (!parentIds.length) { setVillages([]); return; }
    let cancelled = false;
    Promise.all(parentIds.map(id => api.getLocationChildren(id, ['village']).catch(() => ({ items: [] as LocationSearchResult[] }))))
      .then(results => {
        if (!cancelled) setVillages(Array.from(new Map(results.flatMap(r => r.items).map(x => [x.location.id, x])).values()));
      });
    return () => { cancelled = true; };
  }, [parts.wardId, parts.unionOrAreaId, parts.municipalityId, parts.cityCorporationId, parts.upazilaId, parts.policeStationId]);

  async function findPossibleGps() {
    const query = [gpsQuery, parts.villageName, parts.localAreaName, parts.wardName, parts.stationName,
      parts.policeStationName, parts.unionOrAreaId ? unions.find(x=>x.location.id===parts.unionOrAreaId)?.displayBn : '',
      parts.upazilaId ? upazilas.find(x=>x.location.id===parts.upazilaId)?.displayBn : '',
      parts.districtId ? districts.find(x=>x.location.id===parts.districtId)?.displayBn : '',
      parts.divisionId ? divisions.find(x=>x.location.id===parts.divisionId)?.displayBn : '', 'Bangladesh'].filter(Boolean).join(', ');
    if (!query.trim() || query === 'Bangladesh') { setGpsError('আগে ঠিকানার প্রশাসনিক অংশ নির্বাচন বা লিখুন।'); return; }
    setGpsSearching(true); setGpsError(''); setGpsCandidates([]);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=bd&q=${encodeURIComponent(query)}`, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('GPS অনুসন্ধান করা যায়নি।');
      const data = await response.json();
      const candidates = (Array.isArray(data) ? data : []).map((item:any)=>({lat:Number(item.lat),lng:Number(item.lon),displayName:String(item.display_name||'')}))
        .filter((item:{lat:number;lng:number})=>Number.isFinite(item.lat)&&Number.isFinite(item.lng)&&item.lat>=20.5&&item.lat<=26.8&&item.lng>=88&&item.lng<=93);
      setGpsCandidates(candidates);
      if (!candidates.length) setGpsError('সম্ভাব্য GPS পাওয়া যায়নি। ঠিকানা বাড়িয়ে লিখুন অথবা ম্যাপে পিন বসান।');
    } catch (error) { setGpsError(error instanceof Error ? error.message : 'GPS অনুসন্ধান ব্যর্থ।'); }
    finally { setGpsSearching(false); }
  }

  function commit(next: RegistrationAddressParts, item?: LocationSearchResult | null) {
    setParts(next);
    onAddressChange?.(next);
    onChange(item === undefined ? selected : item);
  }

  function field(label: string, value: string, items: LocationSearchResult[], disabled: boolean, placeholder: string, pick: (item: LocationSearchResult | null) => void) {
    return <label key={label} className="block min-w-0 space-y-1">
      <span className="block text-xs font-semibold text-[#C7DFD4]">{label}</span>
      <select className={cls} value={value} disabled={disabled || loading.length > 0} onChange={e => pick(items.find(x => x.location.id === e.target.value) || null)}>
        <option value="">{loading.length ? 'লোড হচ্ছে...' : placeholder}</option>
        {items.map(x => <option key={x.location.id} value={x.location.id}>{x.location.nameBn}</option>)}
      </select>
    </label>;
  }

  function textField(label: string, value: string, onChange: (value: string) => void, placeholder: string) {
    return <label className="block min-w-0 space-y-1">
      <span className="block text-xs font-semibold text-[#C7DFD4]">{label}</span>
      <input className={cls} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
    </label>;
  }

  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <div className="sm:col-span-2 space-y-2 rounded-xl border border-emerald-500/30 bg-[#0A241B] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold text-emerald-200">সঠিক GPS লোকেশন নির্বাচন</p><p className="text-[11px] text-[#A9C9BC]">ঠিকানার এলাকার আনুমানিক পিন নয়—ম্যাপে বাড়ি/দোকানের জায়গা নিজে ঠিক করুন।</p></div><button type="button" onClick={() => setShowMapPicker(v => !v)} className="rounded-lg border border-emerald-500/50 px-3 py-2 text-xs font-semibold text-emerald-200">{showMapPicker ? 'ম্যাপ বন্ধ করুন' : 'ম্যাপ খুলে লোকেশন বাছুন'}</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button type="button" onClick={captureDeviceGps} disabled={deviceGpsLoading} className="sm:col-span-2 w-full rounded-lg border border-emerald-500/50 bg-emerald-950/40 px-3 py-2.5 text-xs font-semibold text-emerald-200 disabled:opacity-50">{deviceGpsLoading ? 'GPS লোকেশন নেওয়া হচ্ছে...' : 'এই জায়গার সঠিক GPS লোকেশন নিন'}</button>
        <p className="sm:col-span-2 text-[11px] text-[#A9C9BC]">GPS না নিলে ঠিকানার প্রশাসনিক অংশ ও এলাকা দিয়ে আনুমানিক অবস্থান খুঁজুন; অনিশ্চিত হলে কোনো ভুল অবস্থান সংরক্ষণ হবে না।</p>
        <label className="block text-xs text-[#C7DFD4] sm:col-span-2">ঠিকানার প্রশাসনিক অংশ / অতিরিক্ত ঠিকানা
          <input className={cls} value={gpsQuery} onChange={e=>setGpsQuery(e.target.value)} placeholder="গ্রাম, পাড়া, বাজার বা বাড়ির ঠিকানা লিখুন" />
        </label>
        <button type="button" disabled={gpsSearching} onClick={()=>void findPossibleGps()} className="rounded-lg bg-cyan-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{gpsSearching?'GPS খোঁজা হচ্ছে…':'ঠিকানা থেকে সম্ভাব্য GPS খুঁজুন'}</button>
        <span className="self-center text-[11px] text-[#A9C9BC]">অনুসন্ধান: ঠিকানার প্রশাসনিক অংশ</span>
      </div>
      {gpsError && <p className="text-xs text-amber-200">{gpsError}</p>}
      {gpsCandidates.map((candidate,index)=><button key={index} type="button" onClick={()=>{setGpsPoint({lat:candidate.lat,lng:candidate.lng});onCoordinatesChange?.({lat:candidate.lat,lng:candidate.lng}, 'area');}} className="w-full rounded-lg border border-cyan-500/30 p-2 text-left text-xs text-white">সম্ভাব্য অবস্থান {index+1}: {candidate.displayName}<span className="block text-[10px] text-emerald-200">Lat {candidate.lat.toFixed(6)} · Lng {candidate.lng.toFixed(6)} — ম্যাপে যাচাই করুন</span></button>)}
      {gpsPoint && <div className="grid grid-cols-2 gap-2 text-xs text-emerald-200"><div>Latitude: {gpsPoint.lat.toFixed(7)}</div><div>Longitude: {gpsPoint.lng.toFixed(7)}</div></div>}
      {showMapPicker && <MapPinPicker initialPoint={gpsPoint} onSelect={(point) => { setGpsPoint(point); onCoordinatesChange?.(point, 'exact'); setShowMapPicker(false); }} />}
    </div>
    {field('বিভাগ', parts.divisionId, divisions, false, 'বিভাগ নির্বাচন করুন', x => commit({ ...empty, divisionId: x?.location.id || '' }, x))}
    {field('জেলা', parts.districtId, districts, !parts.divisionId, 'আগে বিভাগ নির্বাচন করুন', x => commit({ ...parts, districtId: x?.location.id || '', upazilaId: '', policeStationId: '', policeStationName: '', cityCorporationId: '', unionOrAreaId: '', municipalityId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('উপজেলা', parts.upazilaId, upazilas, !parts.districtId, 'সংশ্লিষ্ট উপজেলা নির্বাচন করুন', x => commit({ ...parts, upazilaId: x?.location.id || '', policeStationId: '', policeStationName: '', cityCorporationId: '', unionOrAreaId: '', municipalityId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('পুলিশ থানা', parts.policeStationId, stations, !parts.upazilaId && !parts.cityCorporationId, 'আগে উপজেলা বা সিটি কর্পোরেশন নির্বাচন করুন', x => commit({ ...parts, policeStationId: x?.location.id || '', policeStationName: x?.location.nameBn || '' }, x))}
    {field('ইউনিয়ন', parts.unionOrAreaId, unions, !parts.upazilaId, 'সংশ্লিষ্ট ইউনিয়ন নির্বাচন করুন', x => commit({ ...parts, unionOrAreaId: x?.location.id || '', municipalityId: '', cityCorporationId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('পৌরসভা', parts.municipalityId, municipalities, !parts.upazilaId, 'প্রযোজ্য পৌরসভা নির্বাচন করুন', x => commit({ ...parts, municipalityId: x?.location.id || '', unionOrAreaId: '', cityCorporationId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('সিটি কর্পোরেশন', parts.cityCorporationId, cities, !parts.districtId, 'প্রযোজ্য সিটি কর্পোরেশন নির্বাচন করুন', x => commit({ ...parts, cityCorporationId: x?.location.id || '', upazilaId: '', policeStationId: '', policeStationName: '', unionOrAreaId: '', municipalityId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('ওয়ার্ড', parts.wardId, wards, !parts.unionOrAreaId && !parts.municipalityId && !parts.cityCorporationId, 'সংশ্লিষ্ট ওয়ার্ড নির্বাচন করুন', x => commit({ ...parts, wardId: x?.location.id || '', wardName: x?.location.nameBn || '', localAreaName: '', villageName: '', stationName: '' }, x))}
    <div className="block min-w-0 space-y-1">
      <span className="block text-xs font-semibold text-[#C7DFD4]">গ্রাম / এলাকা</span>
      <select className={cls} value={villages.some(x => x.location.nameBn === parts.villageName) ? villages.find(x => x.location.nameBn === parts.villageName)?.location.id || '' : ''} disabled={!parts.unionOrAreaId && !parts.municipalityId && !parts.cityCorporationId && !parts.upazilaId} onChange={e => {
        const item = villages.find(x => x.location.id === e.target.value);
        const name = item?.location.nameBn || '';
        commit({ ...parts, villageName: name, stationName: name === 'দক্ষিণ হুলাইন' ? 'নয়াহাট (Noyahat)' : (parts.stationName === 'নয়াহাট (Noyahat)' ? '' : parts.stationName) }, item || null);
      }}>
        <option value="">তালিকা থেকে গ্রাম/এলাকা নির্বাচন করুন (ঐচ্ছিক)</option>
        {villages.map(x => <option key={x.location.id} value={x.location.id}>{x.location.nameBn}</option>)}
      </select>
      <input className={cls} value={parts.villageName} onChange={e => commit({ ...parts, villageName: e.target.value, stationName: e.target.value === 'দক্ষিণ হুলাইন' ? 'নয়াহাট (Noyahat)' : (parts.stationName === 'নয়াহাট (Noyahat)' ? '' : parts.stationName) })} placeholder="তালিকায় না থাকলে গ্রামের/এলাকার নাম লিখুন" />
    </div>
    {textField('ওয়ার্ড নম্বর (তালিকায় না থাকলে লিখুন)', parts.wardName, value => commit({ ...parts, wardId: '', wardName: value, localAreaName: '', villageName: '', stationName: '' }), 'যেমন: ১ নং ওয়ার্ড')}
    {textField('এলাকা / পাড়া / মৌজা', parts.localAreaName, value => commit({ ...parts, localAreaName: value }), 'যেমন: আয়াকুবদণ্ডী')}
    {textField('স্টেশন / বাজার / পরিচিত স্থান', parts.stationName, value => commit({ ...parts, stationName: value }), 'যেমন: নয়াহাট')}
    {selected && <button type="button" onClick={() => { const next = { ...empty }; setParts(next); onAddressChange?.(next); onChange(null); }} className="text-xs text-emerald-300 underline underline-offset-2 justify-self-start">ঠিকানা নির্বাচন মুছুন</button>}
  </div>;
}
