import { MapPin, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../lib/api';
import type { LocationSearchResult, LocationType } from '../lib/types';

interface LocationSearchInputProps {
  selectedLocation: LocationSearchResult | null;
  onSelectLocation: (loc: LocationSearchResult | null) => void;
  placeholder?: string;
  locationType?: LocationType;
  allowedTypes?: LocationType[];
  parentLocation?: LocationSearchResult | null;
}

export function LocationSearchInput({
  selectedLocation,
  onSelectLocation,
  placeholder = 'বিভাগ, জেলা, উপজেলা, থানা বা ইউনিয়ন খুঁজুন...',
  locationType,
  allowedTypes,
  parentLocation,
}: LocationSearchInputProps) {
  const inputId = useId();
  const [query, setQuery] = useState(selectedLocation ? selectedLocation.location.nameBn : '');
  const [results, setResults] = useState<LocationSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof window.setTimeout> | null>(null);
  const searchRequestRef = useRef(0);

  useEffect(() => {
    if (selectedLocation) {
      setQuery(selectedLocation.displayBn);
    }
  }, [selectedLocation]);

  useEffect(() => () => {
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    searchRequestRef.current += 1;
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function runSearch(text: string) {
    if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
    const requestId = ++searchRequestRef.current;
    setLoading(true);

    // Debounce rapid typing and ignore stale responses so mobile users do not
    // queue a separate location search for every keystroke.
    searchTimerRef.current = window.setTimeout(() => {
      void api.searchLocations(text, locationType, {
        types: allowedTypes,
        districtId: parentLocation?.location.districtId || undefined,
        upazilaId: parentLocation?.location.upazilaId || (parentLocation?.location.type === 'upazila' ? parentLocation.location.id : undefined),
      }).then((res) => {
        if (requestId === searchRequestRef.current) setResults(res.results);
      }).catch(() => {
        if (requestId === searchRequestRef.current) setResults([]);
      }).finally(() => {
        if (requestId === searchRequestRef.current) setLoading(false);
      });
    }, 250);
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <label htmlFor={inputId} className="sr-only">
        বাংলাদেশ লোকেশন খুঁজুন
      </label>
      <div className="relative flex items-center">
        <MapPin className="w-4 h-4 text-[#6EE7B7] absolute left-3 pointer-events-none" />
        <input
          id={inputId}
          type="text"
          value={query}
          onFocus={() => {
            setOpen(true);
            runSearch(selectedLocation ? '' : query);
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (selectedLocation) onSelectLocation(null);
            setOpen(true);
            runSearch(val);
          }}
          placeholder={placeholder}
          className="w-full pl-9 pr-9 py-2.5 text-sm bg-[#081D16] border border-[#1E4A3A] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
        />
        {(query || selectedLocation) && (
          <button
            type="button"
            aria-label="লোকেশন মুছুন"
            onClick={() => {
              setQuery('');
              onSelectLocation(null);
              runSearch('');
            }}
            className="absolute right-2.5 p-1 text-[#8BB3A3] hover:text-white rounded"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute z-30 left-0 right-0 mt-1.5 bg-[#0D261D] border border-[#235643] rounded-xl shadow-2xl max-h-72 overflow-y-auto divide-y divide-[#194233]"
        >
          {loading ? (
            <div className="px-4 py-3 text-xs text-[#9CC0B1]">লোকেশন খোঁজা হচ্ছে...</div>
          ) : results.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[#9CC0B1]">
              কোনো থানা, উপজেলা বা ইউনিয়ন পাওয়া যায়নি। বাংলা বা ইংরেজিতে আবার চেষ্টা করুন।
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.location.id}
                type="button"
                role="option"
                aria-selected={selectedLocation?.location.id === item.location.id}
                onClick={() => {
                  onSelectLocation(item);
                  setQuery(item.displayBn);
                  setOpen(false);
                }}
                className="w-full text-left px-4 py-2.5 hover:bg-[#133A2C] transition-colors flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold text-[#F1F7F4]">{item.displayBn}</div>
                  <div className="text-xs text-[#8BB3A3]">{item.displayEn}</div>
                </div>
                <span className="text-[11px] font-mono-tabular text-[#6EE7B7] shrink-0 pt-0.5">
                  {item.location.code}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
