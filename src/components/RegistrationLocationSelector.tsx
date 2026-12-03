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
  onCoordinatesChange?: (point: { lat: number; lng: number }) => void;
}
const empty: RegistrationAddressParts = {
  divisionId: '', districtId: '', upazilaId: '', policeStationId: '', policeStationName: '',
  cityCorporationId: '', unionOrAreaId: '', municipalityId: '', wardId: '',
  wardName: '', localAreaName: '', villageName: '', stationName: '', postOfficeId: '', postOfficeName: '', postOfficeCode: '',
};

export function RegistrationLocationSelector({ selected, onChange, onAddressChange, initialParts, onCoordinatesChange }: Props) {
  const [showMapPicker, setShowMapPicker] = useState(false);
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
      api.getLocationChildren(parts.districtId, ['police_station']),
      api.getLocationChildren(parts.districtId, ['city_corporation']),
    ]).then(([u, p, c]) => {
      if (!cancelled) { setUpazilas(u.items); setStations(p.items); setCities(c.items); }
    }).catch(() => {
      if (!cancelled) { setUpazilas([]); setStations([]); setCities([]); }
    }).finally(() => { if (!cancelled) setLoading(v => v.filter(x => x !== 'district')); });
    return () => { cancelled = true; };
  }, [parts.districtId]);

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
        {items.map(x => <option key={x.location.id} value={x.location.id}>{x.displayBn || x.location.nameBn} — {x.displayEn || x.location.nameEn}</option>)}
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
      {showMapPicker && <MapPinPicker onSelect={(point) => { onCoordinatesChange?.(point); setShowMapPicker(false); }} />}
    </div>
    {field('বিভাগ', parts.divisionId, divisions, false, 'বিভাগ নির্বাচন করুন', x => commit({ ...empty, divisionId: x?.location.id || '' }, x))}
    {field('জেলা', parts.districtId, districts, !parts.divisionId, 'আগে বিভাগ নির্বাচন করুন', x => commit({ ...parts, districtId: x?.location.id || '', upazilaId: '', policeStationId: '', policeStationName: '', cityCorporationId: '', unionOrAreaId: '', municipalityId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('উপজেলা', parts.upazilaId, upazilas, !parts.districtId, 'সংশ্লিষ্ট উপজেলা নির্বাচন করুন', x => commit({ ...parts, upazilaId: x?.location.id || '', cityCorporationId: '', unionOrAreaId: '', municipalityId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('পুলিশ থানা', parts.policeStationId, stations, !parts.districtId, 'সংশ্লিষ্ট পুলিশ থানা নির্বাচন করুন', x => commit({ ...parts, policeStationId: x?.location.id || '', policeStationName: x?.location.nameBn || '' }, x))}
    {field('ইউনিয়ন', parts.unionOrAreaId, unions, !parts.upazilaId, 'সংশ্লিষ্ট ইউনিয়ন নির্বাচন করুন', x => commit({ ...parts, unionOrAreaId: x?.location.id || '', municipalityId: '', cityCorporationId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('পৌরসভা', parts.municipalityId, municipalities, !parts.upazilaId, 'প্রযোজ্য পৌরসভা নির্বাচন করুন', x => commit({ ...parts, municipalityId: x?.location.id || '', unionOrAreaId: '', cityCorporationId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('সিটি কর্পোরেশন', parts.cityCorporationId, cities, !parts.districtId, 'প্রযোজ্য সিটি কর্পোরেশন নির্বাচন করুন', x => commit({ ...parts, cityCorporationId: x?.location.id || '', upazilaId: '', unionOrAreaId: '', municipalityId: '', wardId: '', wardName: '', localAreaName: '', villageName: '', stationName: '' }, x))}
    {field('ওয়ার্ড', parts.wardId, wards, !parts.unionOrAreaId && !parts.municipalityId && !parts.cityCorporationId, 'সংশ্লিষ্ট ওয়ার্ড নির্বাচন করুন', x => commit({ ...parts, wardId: x?.location.id || '', wardName: x?.location.nameBn || '', localAreaName: '', villageName: '', stationName: '' }, x))}
    <div className="block min-w-0 space-y-1">
      <span className="block text-xs font-semibold text-[#C7DFD4]">গ্রাম / এলাকা</span>
      <select className={cls} value={villages.some(x => x.location.nameBn === parts.villageName) ? villages.find(x => x.location.nameBn === parts.villageName)?.location.id || '' : ''} disabled={!parts.unionOrAreaId && !parts.municipalityId && !parts.cityCorporationId && !parts.upazilaId} onChange={e => {
        const item = villages.find(x => x.location.id === e.target.value);
        const name = item?.location.nameBn || '';
        commit({ ...parts, villageName: name, stationName: name === 'দক্ষিণ হুলাইন' ? 'নয়াহাট (Noyahat)' : (parts.stationName === 'নয়াহাট (Noyahat)' ? '' : parts.stationName) }, item || null);
      }}>
        <option value="">তালিকা থেকে গ্রাম/এলাকা নির্বাচন করুন (ঐচ্ছিক)</option>
        {villages.map(x => <option key={x.location.id} value={x.location.id}>{x.displayBn || x.location.nameBn} — {x.displayEn || x.location.nameEn}</option>)}
      </select>
      <input className={cls} value={parts.villageName} onChange={e => commit({ ...parts, villageName: e.target.value, stationName: e.target.value === 'দক্ষিণ হুলাইন' ? 'নয়াহাট (Noyahat)' : (parts.stationName === 'নয়াহাট (Noyahat)' ? '' : parts.stationName) })} placeholder="তালিকায় না থাকলে গ্রামের/এলাকার নাম লিখুন" />
    </div>
    {textField('ওয়ার্ড নম্বর (তালিকায় না থাকলে লিখুন)', parts.wardName, value => commit({ ...parts, wardId: '', wardName: value, localAreaName: '', villageName: '', stationName: '' }), 'যেমন: ১ নং ওয়ার্ড')}
    {textField('এলাকা / পাড়া / মৌজা', parts.localAreaName, value => commit({ ...parts, localAreaName: value }), 'যেমন: আয়াকুবদণ্ডী')}
    {textField('স্টেশন / বাজার / পরিচিত স্থান', parts.stationName, value => commit({ ...parts, stationName: value }), 'যেমন: নয়াহাট')}
    {selected && <button type="button" onClick={() => { const next = { ...empty }; setParts(next); onAddressChange?.(next); onChange(null); }} className="text-xs text-emerald-300 underline underline-offset-2 justify-self-start">ঠিকানা নির্বাচন মুছুন</button>}
  </div>;
}
