import { RegistrationLocationSelector, type RegistrationAddressParts } from './RegistrationLocationSelector';
import type { LocationSearchResult } from '../lib/types';

interface AccountLocationFieldsProps {
  selected: LocationSearchResult | null;
  onSelectedChange: (value: LocationSearchResult | null) => void;
  addressParts: RegistrationAddressParts;
  onAddressPartsChange: (value: RegistrationAddressParts) => void;
  coordinates: {lat:number;lng:number} | null;
  onCoordinatesChange: (value: {lat:number;lng:number} | null, precision?: 'exact'|'area') => void;
  detailedAddress: string;
  onDetailedAddressChange: (value:string) => void;
  inputClassName?: string;
  title?: string;
}

export function AccountLocationFields({
  selected,onSelectedChange,addressParts,onAddressPartsChange,coordinates,onCoordinatesChange,
  detailedAddress,onDetailedAddressChange,inputClassName='w-full rounded-lg border border-[#235643] bg-[#081D16] px-3 py-2 text-sm text-white',
  title='ঠিকানা ও GPS অবস্থান'
}:AccountLocationFieldsProps) {
  return <section className="rounded-xl border border-[#235643] p-3 space-y-3">
    <h4 className="text-xs font-bold text-emerald-200">{title}</h4>
    <RegistrationLocationSelector selected={selected} onChange={onSelectedChange} initialParts={addressParts} onAddressChange={onAddressPartsChange} initialCoordinates={coordinates} onCoordinatesChange={onCoordinatesChange}/>
    <label className="block text-xs font-semibold text-[#C7DFD4]">বিস্তারিত ঠিকানা<textarea rows={2} value={detailedAddress} onChange={e=>onDetailedAddressChange(e.target.value)} className={inputClassName}/></label>
    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9CC0B1]">
      <span>Latitude: {coordinates?.lat.toFixed(7)||'নির্বাচিত নয়'}</span>
      <span>Longitude: {coordinates?.lng.toFixed(7)||'নির্বাচিত নয়'}</span>
      <button type="button" onClick={()=>onCoordinatesChange(null)} className="text-rose-200 underline">GPS মুছুন</button>
    </div>
  </section>;
}
