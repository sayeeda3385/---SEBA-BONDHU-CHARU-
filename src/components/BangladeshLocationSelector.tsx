import { useEffect, useMemo, useState } from 'react';
import type { LocationSearchResult, LocationType } from '../lib/types';

interface BangladeshLocationSelectorProps {
  locations: LocationSearchResult[];
  selectedId: string | null;
  onChange: (locationId: string | null) => void;
  className?: string;
}

const subdistrictTypes: LocationType[] = ['upazila', 'police_station', 'city_corporation'];
const localTypes: LocationType[] = ['union', 'municipality', 'ward'];

export function BangladeshLocationSelector({ locations, selectedId, onChange, className = '' }: BangladeshLocationSelectorProps) {
  const [queries, setQueries] = useState<Record<string, string>>({});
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

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const [key, id] of Object.entries({ division: divisionId, district: districtId, subdistrict: subdistrictId, local: localId, village: villageId })) {
      next[key] = id ? byId.get(id)?.location.nameBn || '' : '';
    }
    setQueries(next);
  }, [selectedId, byId, divisionId, districtId, subdistrictId, localId, villageId]);

  const optionsFor = (parentId: string, types: LocationType[]) =>
    locations.filter((item) => item.location.parentId === parentId && types.includes(item.location.type) && item.location.status === 'active')
      .sort((a, b) => a.displayBn.localeCompare(b.displayBn, 'bn'));

  const inputClass = 'w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:border-emerald-400';

  function field(key: string, label: string, selected: string, options: LocationSearchResult[], disabled: boolean, placeholder: string) {
    const listId = `bd-reg-${key}`;
    return <label className="block space-y-1" key={key}>
      <span className="block text-xs font-semibold text-[#C7DFD4]">{label}</span>
      <input
        className={inputClass}
        list={listId}
        disabled={disabled}
        value={queries[key] ?? ''}
        placeholder={placeholder}
        onChange={(event) => {
          const value = event.target.value;
          setQueries((previous) => ({ ...previous, [key]: value }));
          const match = options.find((item) => item.location.nameBn === value || item.location.nameEn.toLowerCase() === value.toLowerCase());
          if (match) onChange(match.location.id);
        }}
        onBlur={() => {
          const value = (queries[key] || '').trim();
          if (value && !options.some((item) => item.location.nameBn === value || item.location.nameEn.toLowerCase() === value.toLowerCase())) {
            onChange(null);
          }
        }}
      />
      <datalist id={listId}>
        {options.map((item) => <option key={item.location.id} value={item.location.nameBn}>{item.location.nameEn}</option>)}
      </datalist>
    </label>;
  }

  const divisions = locations.filter((item) => item.location.type === 'division' && item.location.status === 'active');
  const districts = optionsFor(divisionId, ['district']);
  const subdistricts = optionsFor(districtId, subdistrictTypes);
  const locals = optionsFor(subdistrictId || districtId, localTypes);
  const villages = optionsFor(localId || subdistrictId || districtId, ['village']);

  return <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${className}`}>
    {field('division', 'বিভাগ', divisionId, divisions, false, 'বিভাগ খুঁজুন...')}
    {field('district', 'জেলা', districtId, districts, !divisionId, 'জেলা খুঁজুন...')}
    {field('subdistrict', 'উপজেলা / থানা / সিটি কর্পোরেশন', subdistrictId, subdistricts, !districtId, 'উপজেলা / থানা খুঁজুন...')}
    {field('local', 'ইউনিয়ন / পৌরসভা / ওয়ার্ড', localId, locals, !subdistrictId && !districtId, 'ইউনিয়ন / পৌরসভা / ওয়ার্ড খুঁজুন...')}
    {field('village', 'গ্রাম (তালিকায় থাকলে নির্বাচন করুন)', villageId, villages, !localId && !subdistrictId && !districtId, 'গ্রাম খুঁজুন...')}
    {selectedId && <button type="button" onClick={() => onChange(null)} className="text-xs text-emerald-300 underline underline-offset-2 justify-self-start self-end">ঠিকানা নির্বাচন মুছুন</button>}
  </div>;
}
