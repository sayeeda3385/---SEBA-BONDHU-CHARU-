import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { api } from '../lib/api';
import type { LocationSearchResult } from '../lib/types';

interface Props {
  area: LocationSearchResult | null;
  policeStation: LocationSearchResult | null;
  onAreaChange: (item: LocationSearchResult | null) => void;
  onPoliceStationChange: (item: LocationSearchResult | null) => void;
}

function SearchableLocationField({
  label, placeholder, value, types, onSelect, onClear,
}: {
  label: string;
  placeholder: string;
  value: LocationSearchResult | null;
  types: string[];
  onSelect: (item: LocationSearchResult) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || query.trim().length < 1) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      api.searchLocations(query.trim(), undefined, { types })
        .then((res) => { if (!cancelled) setResults(res.results.slice(0, 12)); })
        .catch(() => { if (!cancelled) setResults([]); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, open, types.join(',')]);

  return (
    <div className="min-w-0 space-y-1">
      <label className="block text-xs font-semibold text-[#C7DFD4]">{label}</label>
      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-[#6EE7B7] pointer-events-none" />
        <input
          value={value ? (value.displayBn || value.location.nameBn) : query}
          onChange={(e) => {
            if (value) onClear();
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => { if (!value) setOpen(true); }}
          onBlur={() => window.setTimeout(() => setOpen(false), 160)}
          placeholder={placeholder}
          className="w-full rounded-xl border border-[#235643] bg-[#081D16] py-2.5 pl-9 pr-9 text-sm text-[#F1F7F4] placeholder:text-[#789D8D] focus:border-emerald-400 focus:outline-none"
        />
        {(value || query) && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => { onClear(); setQuery(''); setResults([]); setOpen(false); }}
            className="absolute right-2 top-2 rounded-lg p-1 text-[#9CC0B1] hover:bg-[#173B2D]"
            aria-label="নির্বাচন মুছুন"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {open && !value && query.trim().length > 0 && (
          <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-[#28664D] bg-[#0B2119] shadow-xl">
            {loading && <div className="px-3 py-2 text-xs text-[#9CC0B1]">খোঁজা হচ্ছে...</div>}
            {!loading && results.length === 0 && <div className="px-3 py-2 text-xs text-[#9CC0B1]">কোনো মিল পাওয়া যায়নি</div>}
            {results.map((item) => (
              <button
                key={item.location.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onSelect(item); setQuery(''); setResults([]); setOpen(false); }}
                className="block w-full border-b border-[#173B2D] px-3 py-2 text-left text-sm text-[#F1F7F4] hover:bg-[#173B2D]"
              >
                <span className="block">{item.displayBn || item.location.nameBn}</span>
                <span className="block text-[11px] text-[#91B7A5]">{item.displayEn || item.location.nameEn}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ServiceSearchLocationFields({ area, policeStation, onAreaChange, onPoliceStationChange }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <SearchableLocationField
        label="এলাকা / গ্রাম"
        placeholder="গ্রাম বা এলাকার নাম লিখুন"
        value={area}
        types={['village', 'union', 'ward', 'municipality', 'city_corporation']}
        onSelect={onAreaChange}
        onClear={() => onAreaChange(null)}
      />
      <SearchableLocationField
        label="থানা"
        placeholder="থানার নাম লিখুন"
        value={policeStation}
        types={['police_station']}
        onSelect={onPoliceStationChange}
        onClear={() => onPoliceStationChange(null)}
      />
    </div>
  );
}
