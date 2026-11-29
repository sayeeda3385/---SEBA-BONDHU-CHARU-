import { Compass, MapPin } from 'lucide-react';
import { useState } from 'react';
import type { ProviderProfile, ServiceCategory } from '../lib/types';

interface ServiceMapViewProps {
  providers: (ProviderProfile & { distanceKm?: number | null })[];
  categories: ServiceCategory[];
  radiusKm: number | null;
  onSelectProvider: (p: ProviderProfile) => void;
  onRequestGps: () => void;
  gpsStatus: string;
}

const MIN_LAT = 22.25;
const MAX_LAT = 24.05;
const MIN_LNG = 90.15;
const MAX_LNG = 91.95;

function projectToPercent(lat: number, lng: number) {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 84 + 8;
  const y = (1 - (lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 80 + 10;
  return {
    x: Math.min(94, Math.max(6, x)),
    y: Math.min(92, Math.max(8, y)),
  };
}

export function ServiceMapView({
  providers,
  categories,
  radiusKm,
  onSelectProvider,
  onRequestGps,
  gpsStatus,
}: ServiceMapViewProps) {
  const [focused, setFocused] = useState<(ProviderProfile & { distanceKm?: number | null }) | null>(
    providers[0] || null
  );

  return (
    <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-[#1A4234] flex flex-wrap items-center justify-between gap-3 bg-[#091D16]">
        <div className="text-xs text-[#A7C4B8] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-amber-400" />
          <span>
            ম্যাপে প্রদর্শিত: <strong className="text-[#F1F7F4] tabular-nums">{providers.length}</strong>টি কর্মী ও দোকান
            {radiusKm ? ` · ব্যাসার্ধ ${radiusKm} কিমি` : ''}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {gpsStatus && <span className="text-xs text-[#6EE7B7]">{gpsStatus}</span>}
          <button
            type="button"
            onClick={onRequestGps}
            className="px-3 py-1.5 text-xs font-semibold bg-[#133A2C] border border-[#245C47] rounded-lg text-[#E6F2EC] hover:border-emerald-400 flex items-center gap-1.5 transition-colors"
          >
            <Compass className="w-3.5 h-3.5 text-[#6EE7B7]" />
            <span>আমার বর্তমান লোকেশন</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3">
        {/* Interactive Geographic Grid Canvas */}
        <div className="lg:col-span-2 relative h-[420px] bg-[#061812] overflow-hidden">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="w-full h-full opacity-75 pointer-events-none"
          >
            <defs>
              <pattern id="bd-grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#134232" strokeWidth="0.35" />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#bd-grid)" />
            <path d="M 12 20 Q 32 45 45 70" fill="none" stroke="#0E7490" strokeWidth="1.2" opacity="0.65" />
            <path d="M 75 55 Q 82 72 86 92" fill="none" stroke="#0E7490" strokeWidth="1.4" opacity="0.65" />
          </svg>

          {/* Regional Labels */}
          <div className="absolute top-5 left-8 text-[11px] font-semibold text-[#8BB3A3] pointer-events-none">
            ঢাকা অঞ্চল (মিরপুর · ধানমন্ডি · সাভার)
          </div>
          <div className="absolute bottom-8 right-8 text-[11px] font-semibold text-[#8BB3A3] pointer-events-none">
            চট্টগ্রাম অঞ্চল (কোতোয়ালি · পাঁচলাইশ · হাটহাজারী)
          </div>

          {providers.map((p) => {
            const pos = projectToPercent(p.lat, p.lng);
            const primaryCat = categories.find((c) => p.categoryIds.includes(c.id));
            const markerColor = primaryCat?.markerColor || '#C2410C';
            const isSelected = focused?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setFocused(p)}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                aria-label={`${p.displayName} ম্যাপ মার্কার`}
                className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${
                  isSelected ? 'scale-125 z-20' : 'hover:scale-110 z-10'
                }`}
              >
                <div
                  style={{ backgroundColor: markerColor }}
                  className={`w-7 h-7 rounded-full border-2 border-[#E6F2EC] shadow-md flex items-center justify-center text-[11px] font-bold text-white ${
                    isSelected ? 'ring-4 ring-emerald-400/50' : ''
                  }`}
                >
                  {p.entityKind === 'shop' ? 'দ' : 'ক'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Marker Inspector */}
        <div className="p-5 border-t lg:border-t-0 lg:border-l border-[#1A4234] flex flex-col justify-between bg-[#0D261D]">
          {focused ? (
            <div className="space-y-4">
              <div>
                <div className="text-xs text-[#6EE7B7] font-semibold">
                  {focused.entityKind === 'shop' ? 'দোকান / ওয়ার্কশপ' : 'কর্মী / মিস্ত্রি'} ·{' '}
                  {focused.serviceMode === 'home'
                    ? 'হোম সার্ভিস'
                    : focused.serviceMode === 'shop'
                      ? 'দোকানে সেবা'
                      : 'বাসা ও দোকান উভয়ই'}
                </div>
                <h4 className="text-base font-bold text-[#F1F7F4] mt-1">{focused.displayName}</h4>
                <p className="text-xs text-[#9CC0B1] mt-1">{focused.addressBn}</p>
              </div>
              <p className="text-sm text-[#C7DFD4] leading-relaxed">{focused.bioBn}</p>
              <div className="text-xs text-[#BBD6CB] space-y-1 pt-2 border-t border-[#183F30] tabular-nums">
                <div>শুরু মূল্য: ৳{focused.baseRate}</div>
                <div>ভ্রমণ/ভিজিট ফি: ৳{focused.travelFeeBase}</div>
                <div>সময়সূচি: {focused.openingHours}</div>
              </div>
              <button
                type="button"
                onClick={() => onSelectProvider(focused)}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors"
              >
                বিস্তারিত দেখুন ও বুকিং করুন
              </button>
            </div>
          ) : (
            <div className="text-sm text-[#9CC0B1] my-auto text-center">
              ম্যাপে কোনো মার্কারে ক্লিক করে কর্মী বা দোকানের তথ্য দেখুন।
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
