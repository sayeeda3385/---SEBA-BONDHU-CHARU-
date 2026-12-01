import { useMemo } from 'react';
import type { LocationSearchResult, LocationType } from '../lib/types';

interface BangladeshLocationSelectorProps {
  locations: LocationSearchResult[];
  selectedId: string | null;
  onChange: (locationId: string | null) => void;
  className?: string;
}

const labels: Record<string, string> = {
  division: 'বিভাগ',
  district: 'জেলা',
  subdistrict: 'উপজেলা / থানা / সিটি কর্পোরেশন',
  local: 'ইউনিয়ন / পৌরসভা / ওয়ার্ড',
  village: 'গ্রাম',
};

const subdistrictTypes: LocationType[] = ['upazila', 'police_station', 'city_corporation'];
const localTypes: LocationType[] = ['union', 'municipality', 'ward'];

export function BangladeshLocationSelector({ locations, selectedId, onChange, className = '' }: BangladeshLocationSelectorProps) {
  const byId = useMemo(() => new Map(locations.map((item) => [item.location.id, item])), [locations]);
  const path = useMemo(() => {
    const chain: LocationSearchResult[] = [];
    let current = selectedId ? byId.get(selectedId) : undefined;
    while (current && chain.length < 8) {
      chain.unshift(current);
      current = current.location.parentId ? byId.get(current.location.parentId) : undefined;
    }
    return chain;
  }, [selectedId, byId]);

  const idFor = (type: LocationType) => path.find((item) => item.location.type === type)?.location.id ?? '';
  const divisionId = idFor('division');
  const districtId = idFor('district');
  const subdistrictId = path.find((item) => subdistrictTypes.includes(item.location.type))?.location.id ?? '';
  const localId = path.find((item) => localTypes.includes(item.location.type))?.location.id ?? '';
  const villageId = idFor('village');

  const optionsFor = (parentId: string, types: LocationType[]) =>
    locations.filter((item) => item.location.parentId === parentId && types.includes(item.location.type) && item.location.status === 'active')
      .sort((a, b) => a.displayBn.localeCompare(b.displayBn, 'bn'));

  const selectClass = 'w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:border-emerald-400';

  function SelectField({ label, value, options, disabled, types, onSelect }: {
    label: string; value: string; options: LocationSearchResult[]; disabled?: boolean; types?: LocationType[];
    onSelect: (id: string) => void;
  }) {
    return <label className="block space-y-1">
      <span className="block text-xs font-semibold text-[#C7DFD4]">{label}</span>
      <select className={selectClass} value={value} disabled={disabled} onChange={(e) => onSelect(e.target.value)}>
        <option value="">-- {label} নির্বাচন করুন --</option>
        {options.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}{item.location.nameEn ? ` — ${item.location.nameEn}` : ''}</option>)}
      </select>
    </label>;
  }

  const divisions = locations.filter((item) => item.location.type === 'division' && item.location.status === 'active');
  const districts = optionsFor(divisionId, ['district']);
  const subdistricts = optionsFor(districtId, subdistrictTypes);
  const locals = optionsFor(subdistrictId || districtId, localTypes);
  const villages = optionsFor(localId || subdistrictId || districtId, ['village']);

  return <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${className}`}>
    <SelectField label={labels.division} value={divisionId} options={divisions} onSelect={onChange} />
    <SelectField label={labels.district} value={districtId} options={districts} disabled={!divisionId} onSelect={onChange} />
    <SelectField label={labels.subdistrict} value={subdistrictId} options={subdistricts} disabled={!districtId} onSelect={onChange} />
    <SelectField label={labels.local} value={localId} options={locals} disabled={!subdistrictId && !districtId} onSelect={onChange} />
    <SelectField label={labels.village} value={villageId} options={villages} disabled={!localId && !subdistrictId && !districtId} onSelect={onChange} />
    {selectedId && <button type="button" onClick={() => onChange(null)} className="text-xs text-emerald-300 underline underline-offset-2 justify-self-start">ঠিকানা নির্বাচন মুছুন</button>}
  </div>;
}
