import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { LocationSearchResult, LocationType } from '../lib/types';

interface RegistrationLocationSelectorProps {
  selected: LocationSearchResult | null;
  onChange: (location: LocationSearchResult | null) => void;
}

const subdistrictTypes: LocationType[] = ['upazila', 'police_station', 'city_corporation'];
const localTypes: LocationType[] = ['union', 'municipality', 'ward'];

export function RegistrationLocationSelector({ selected, onChange }: RegistrationLocationSelectorProps) {
  const [divisions, setDivisions] = useState<LocationSearchResult[]>([]);
  const [districts, setDistricts] = useState<LocationSearchResult[]>([]);
  const [subdistricts, setSubdistricts] = useState<LocationSearchResult[]>([]);
  const [locals, setLocals] = useState<LocationSearchResult[]>([]);
  const [villages, setVillages] = useState<LocationSearchResult[]>([]);
  const [divisionId, setDivisionId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [subdistrictId, setSubdistrictId] = useState('');
  const [localId, setLocalId] = useState('');
  const [villageId, setVillageId] = useState('');
  const [loading, setLoading] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading('division');
    api.getLocationChildren(null, ['division'])
      .then((res) => { if (!cancelled) setDivisions(res.items); })
      .catch(() => { if (!cancelled) setDivisions([]); })
      .finally(() => { if (!cancelled) setLoading(''); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!selected) {
      setDivisionId('');
      setDistrictId('');
      setSubdistrictId('');
      setLocalId('');
      setVillageId('');
    }
  }, [selected]);

  useEffect(() => {
    if (!divisionId) { setDistricts([]); return; }
    let cancelled = false;
    setLoading('district');
    api.getLocationChildren(divisionId, ['district'])
      .then((res) => { if (!cancelled) setDistricts(res.items); })
      .catch(() => { if (!cancelled) setDistricts([]); })
      .finally(() => { if (!cancelled) setLoading(''); });
    return () => { cancelled = true; };
  }, [divisionId]);

  useEffect(() => {
    if (!districtId) { setSubdistricts([]); return; }
    let cancelled = false;
    setLoading('subdistrict');
    api.getLocationChildren(districtId, subdistrictTypes)
      .then((res) => { if (!cancelled) setSubdistricts(res.items); })
      .catch(() => { if (!cancelled) setSubdistricts([]); })
      .finally(() => { if (!cancelled) setLoading(''); });
    return () => { cancelled = true; };
  }, [districtId]);

  useEffect(() => {
    const parentId = subdistrictId || districtId;
    if (!parentId) { setLocals([]); return; }
    let cancelled = false;
    setLoading('local');
    api.getLocationChildren(parentId, localTypes)
      .then((res) => { if (!cancelled) setLocals(res.items); })
      .catch(() => { if (!cancelled) setLocals([]); })
      .finally(() => { if (!cancelled) setLoading(''); });
    return () => { cancelled = true; };
  }, [districtId, subdistrictId]);

  useEffect(() => {
    const parentId = localId || subdistrictId || districtId;
    if (!parentId) { setVillages([]); return; }
    let cancelled = false;
    setLoading('village');
    api.getLocationChildren(parentId, ['village'])
      .then((res) => { if (!cancelled) setVillages(res.items); })
      .catch(() => { if (!cancelled) setVillages([]); })
      .finally(() => { if (!cancelled) setLoading(''); });
    return () => { cancelled = true; };
  }, [districtId, subdistrictId, localId]);

  const inputClass = 'w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] focus:outline-none focus:border-emerald-400';

  function chooseDivision(item: LocationSearchResult | null) {
    setDivisionId(item?.location.id || '');
    setDistrictId(''); setSubdistrictId(''); setLocalId(''); setVillageId('');
    setDistricts([]); setSubdistricts([]); setLocals([]); setVillages([]);
    onChange(item);
  }

  function chooseDistrict(item: LocationSearchResult | null) {
    setDistrictId(item?.location.id || '');
    setSubdistrictId(''); setLocalId(''); setVillageId('');
    setSubdistricts([]); setLocals([]); setVillages([]);
    onChange(item);
  }

  function chooseSubdistrict(item: LocationSearchResult | null) {
    setSubdistrictId(item?.location.id || '');
    setLocalId(''); setVillageId(''); setLocals([]); setVillages([]);
    onChange(item);
  }

  function chooseLocal(item: LocationSearchResult | null) {
    setLocalId(item?.location.id || '');
    setVillageId(''); setVillages([]);
    onChange(item);
  }

  function chooseVillage(item: LocationSearchResult | null) {
    setVillageId(item?.location.id || '');
    onChange(item);
  }

  function field(
    key: string,
    label: string,
    value: string,
    options: LocationSearchResult[],
    disabled: boolean,
    placeholder: string,
    handleChange: (item: LocationSearchResult | null) => void,
  ) {
    return (
      <label className="block space-y-1" key={key}>
        <span className="block text-xs font-semibold text-[#C7DFD4]">{label}</span>
        <select
          className={inputClass}
          value={value}
          disabled={disabled || loading === key}
          onChange={(event) => handleChange(options.find((item) => item.location.id === event.target.value) || null)}
        >
          <option value="">{loading === key ? 'লোড হচ্ছে...' : placeholder}</option>
          {options.map((item) => (
            <option key={item.location.id} value={item.location.id}>
              {item.location.nameBn}{item.typeLabelBn && key === 'subdistrict' ? ` — ${item.typeLabelBn}` : ''}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {field('division', 'বিভাগ', divisionId, divisions, false, 'বিভাগ নির্বাচন করুন', chooseDivision)}
      {field('district', 'জেলা', districtId, districts, !divisionId, 'জেলা নির্বাচন করুন', chooseDistrict)}
      {field('subdistrict', 'উপজেলা / থানা / সিটি কর্পোরেশন', subdistrictId, subdistricts, !districtId, 'উপজেলা / থানা নির্বাচন করুন', chooseSubdistrict)}
      {field('local', 'ইউনিয়ন / পৌরসভা / ওয়ার্ড', localId, locals, !subdistrictId && !districtId, 'ইউনিয়ন / পৌরসভা / ওয়ার্ড নির্বাচন করুন', chooseLocal)}
      {field('village', 'গ্রাম (তালিকা থেকে নির্বাচন করুন)', villageId, villages, !localId && !subdistrictId && !districtId, 'গ্রাম নির্বাচন করুন', chooseVillage)}
      {selected && <button type="button" onClick={() => onChange(null)} className="text-xs text-emerald-300 underline underline-offset-2 justify-self-start self-end">ঠিকানা নির্বাচন মুছুন</button>}
    </div>
  );
}
