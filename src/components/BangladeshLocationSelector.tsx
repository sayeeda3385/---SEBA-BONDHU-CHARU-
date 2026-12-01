import { useMemo } from 'react';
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

  const inputClass = 'w-full px-3 py-2 text-sm bg-[#081D16] border border-[#235643] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:border-emerald-400';

  function SearchField({ label, value, options, disabled, listId, placeholder, onSelect }: {
    label: string; value: string; options: LocationSearchResult[]; disabled?: boolean; listId: string; placeholder: string;
    onSelect: (id: string) => void;
  }) {
    const selected = options.find((item) => item.location.id === value);
    return <label className="block space-y-1">
      <span className="block text-xs font-semibold text-[#C7DFD4]">{label}</span>
      <input
        className={inputClass}
        list={listId}
        disabled={disabled}
        value={selected?.location.nameBn || ''}
        placeholder={placeholder}
        onChange={(event) => {
          const match = options.find((item) => item.location.nameBn === event.target.value || item.location.nameEn.toLowerCase() === event.target.value.toLowerCase());
          onSelect(match?.location.id || '');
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
    <SearchField label="বিভাগ" value={divisionId} options={divisions} listId="bd-reg-divisions" placeholder="বিভাগ খুঁজুন..." onSelect={onChange} />
    <SearchField label="জেলা" value={districtId} options={districts} disabled={!divisionId} listId="bd-reg-districts" placeholder="জেলা খুঁজুন..." onSelect={onChange} />
    <SearchField label="উপজেলা / থানা / সিটি কর্পোরেশন" value={subdistrictId} options={subdistricts} disabled={!districtId} listId="bd-reg-subdistricts" placeholder="উপজেলা বা থানা খুঁজুন..." onSelect={onChange} />
    <SearchField label="ইউনিয়ন / পৌরসভা / ওয়ার্ড" value={localId} options={locals} disabled={!subdistrictId && !districtId} listId="bd-reg-local-areas" placeholder="ইউনিয়ন / পৌরসভা / ওয়ার্ড খুঁজুন..." onSelect={onChange} />
    <SearchField label="গ্রাম (তালিকায় থাকলে নির্বাচন করুন)" value={villageId} options={villages} disabled={!localId && !subdistrictId && !districtId} listId="bd-reg-villages" placeholder="গ্রাম খুঁজুন..." onSelect={onChange} />
    {selectedId && <button type="button" onClick={() => onChange(null)} className="text-xs text-emerald-300 underline underline-offset-2 justify-self-start self-end">ঠিকানা নির্বাচন মুছুন</button>}
  </div>;
}
