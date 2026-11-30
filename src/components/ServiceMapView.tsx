import { Compass, ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProviderProfile, ServiceCategory } from '../lib/types';

interface ServiceMapViewProps {
  providers: (ProviderProfile & { distanceKm?: number | null })[];
  categories: ServiceCategory[];
  radiusKm: number | null;
  onSelectProvider: (p: ProviderProfile) => void;
  onRequestGps: () => void;
  gpsStatus: string;
}

const BD = { lat: 23.685, lng: 90.3563 };

function hasValidCoordinates(provider?: ProviderProfile | null): provider is ProviderProfile {
  return Boolean(
    provider &&
    Number.isFinite(provider.lat) &&
    Number.isFinite(provider.lng) &&
    provider.lat >= -90 &&
    provider.lat <= 90 &&
    provider.lng >= -180 &&
    provider.lng <= 180 &&
    !(provider.lat === 0 && provider.lng === 0)
  );
}

function embed(provider?: ProviderProfile | null) {
  const hasCoordinates = hasValidCoordinates(provider);
  const lat = hasCoordinates ? provider.lat : BD.lat;
  const lng = hasCoordinates ? provider.lng : BD.lng;
  const span = 0.12;
  const bbox = [lng - span, lat - span, lng + span, lat + span].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik${hasCoordinates ? `&marker=${lat},${lng}` : ''}`;
}

export function ServiceMapView({
  providers,
  categories,
  radiusKm,
  onSelectProvider,
  onRequestGps,
  gpsStatus,
}: ServiceMapViewProps) {
  const [focusId, setFocusId] = useState(providers[0]?.id || '');
  const focused = providers.find((provider) => provider.id === focusId) || providers[0] || null;
  const focusedHasCoordinates = hasValidCoordinates(focused);

  useEffect(() => {
    if (!providers.some((provider) => provider.id === focusId)) {
      setFocusId(providers[0]?.id || '');
    }
  }, [providers, focusId]);

  const external = focusedHasCoordinates
    ? `https://www.openstreetmap.org/?mlat=${focused.lat}&mlon=${focused.lng}#map=16/${focused.lat}/${focused.lng}`
    : 'https://www.openstreetmap.org/#map=7/23.685/90.356';

  return (
    <section className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
      <header className="p-3 flex flex-wrap justify-between gap-2 bg-[#091D16] border-b border-[#1A4234] text-sm text-[#C7DFD4]">
        <span>
          বাস্তব OpenStreetMap · {providers.length}টি ফলাফল
          {radiusKm ? ` · ${radiusKm} কিমি` : ''}
        </span>
        <button
          type="button"
          onClick={onRequestGps}
          className="min-h-11 px-3 rounded-lg bg-[#133A2C] border border-[#245C47] inline-flex items-center gap-2 text-xs"
        >
          <Compass className="w-4 h-4" />
          আমার বর্তমান লোকেশন
        </button>
      </header>

      {gpsStatus && (
        <p role="status" aria-live="polite" className="p-2 text-xs text-emerald-300">
          {gpsStatus}
        </p>
      )}

      <div className="grid lg:grid-cols-[2fr_1fr]">
        <div className="relative min-h-[320px] bg-white">
          <iframe
            title="ইন্টারেক্টিভ OpenStreetMap"
            src={embed(focused)}
            className="w-full h-[440px] border-0 bg-white"
            loading="lazy"
            allowFullScreen
          />
          {!focusedHasCoordinates && (
            <p className="absolute bottom-2 left-2 right-2 rounded-lg bg-[#081D16]/95 p-2 text-xs text-white">
              নির্বাচিত সেবাদাতার নির্ভরযোগ্য GPS স্থানাঙ্ক নেই। মানচিত্রে বাংলাদেশের সাধারণ অবস্থান দেখানো হচ্ছে।
            </p>
          )}
        </div>

        <aside aria-label="ম্যাপে পাওয়া সেবাদাতার তালিকা" className="max-h-[440px] overflow-y-auto p-3 space-y-2">
          {providers.length ? (
            providers.map((provider) => {
              const category = categories.find((item) => provider.categoryIds.includes(item.id));
              const isFocused = focused?.id === provider.id;
              const coordinatesAvailable = hasValidCoordinates(provider);

              return (
                <button
                  key={provider.id}
                  type="button"
                  aria-pressed={isFocused}
                  onClick={() => setFocusId(provider.id)}
                  className={`w-full text-left p-3 rounded-xl border focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300 ${isFocused ? 'border-emerald-400 bg-[#164331]' : 'border-[#245C47] bg-[#081D16]'}`}
                >
                  <b className="text-white text-sm">{provider.displayName}</b>
                  <div className="text-xs text-emerald-200 mt-1">
                    {category?.nameBn || 'সেবা'} · {provider.entityKind === 'shop' ? 'দোকান' : 'কর্মী'}
                  </div>
                  <div className="text-xs text-[#A7C4B8] mt-1">{provider.addressBn}</div>
                  {!coordinatesAvailable && (
                    <div className="text-xs text-amber-300 mt-1">GPS অবস্থান পাওয়া যায়নি</div>
                  )}
                  {provider.distanceKm != null && Number.isFinite(provider.distanceKm) && (
                    <div className="text-xs text-[#A7C4B8] mt-1">
                      দূরত্ব: {provider.distanceKm.toFixed(1)} কিমি
                    </div>
                  )}
                </button>
              );
            })
          ) : (
            <p className="text-sm p-3 text-[#A7C4B8]">কোনো ফল পাওয়া যায়নি।</p>
          )}

          {focused && (
            <button
              type="button"
              onClick={() => onSelectProvider(focused)}
              className="w-full min-h-11 bg-amber-700 rounded-lg text-white font-semibold"
            >
              প্রোফাইল ও বুকিং
            </button>
          )}

          <a href={external} target="_blank" rel="noreferrer" className="p-2 flex gap-2 text-emerald-300 underline text-xs">
            <ExternalLink className="w-4 h-4" />
            বড় ম্যাপে খুলুন
          </a>
        </aside>
      </div>
    </section>
  );
}
