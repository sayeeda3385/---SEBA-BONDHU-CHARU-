import { Compass, ExternalLink, Maximize2, MapPin } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ProviderProfile, ServiceCategory } from '../lib/types';

declare global {
  interface Window {
    L?: any;
  }
}

interface ServiceMapViewProps {
  providers: (ProviderProfile & { distanceKm?: number | null })[];
  categories: ServiceCategory[];
  radiusKm: number | null;
  onSelectProvider: (provider: ProviderProfile) => void;
  onRequestGps: () => void;
  gpsStatus: string;
  userCoords: { lat: number; lng: number } | null;
}

const BANGLADESH_CENTER = { lat: 23.685, lng: 90.3563 };

function hasValidCoordinates(point?: { lat: number | null; lng: number | null } | null): point is { lat: number; lng: number } {
  return Boolean(
    point &&
    typeof point.lat === 'number' &&
    typeof point.lng === 'number' &&
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat !== 0 &&
    point.lng !== 0 &&
    point.lat >= 20.5 &&
    point.lat <= 26.8 &&
    point.lng >= 88 &&
    point.lng <= 93
  );
}

function buildMapUrl(provider?: ProviderProfile | null, user?: { lat: number; lng: number } | null): string | null {
  const point = hasValidCoordinates(provider) ? provider : hasValidCoordinates(user) ? user : null;
  if (!point) return null;
  const span = 0.018;
  const bbox = [point.lng - span, point.lat - span, point.lng + span, point.lat + span].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${point.lat},${point.lng}`;
}

export function ServiceMapView({
  providers,
  categories,
  radiusKm,
  onSelectProvider,
  onRequestGps,
  gpsStatus,
  userCoords,
}: ServiceMapViewProps) {
  const [focusId, setFocusId] = useState(providers[0]?.id || '');
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const focused = providers.find((provider) => provider.id === focusId) || providers[0] || null;
  const providerHasCoordinates = hasValidCoordinates(focused);
  const mapUrl = useMemo(() => buildMapUrl(focused, userCoords), [focused, userCoords]);
  const validProviders = providers.filter((provider) => hasValidCoordinates(provider));
  const externalPoint = providerHasCoordinates ? focused : hasValidCoordinates(userCoords) ? userCoords : null;
  const externalUrl = externalPoint
    ? `https://www.openstreetmap.org/?mlat=${externalPoint.lat}&mlon=${externalPoint.lng}#map=16/${externalPoint.lat}/${externalPoint.lng}`
    : null;

  useEffect(() => {
    const leaflet = window.L;
    const container = mapContainerRef.current;
    if (!leaflet || !container) return;

    const center = providerHasCoordinates
      ? [focused!.lat as number, focused!.lng as number]
      : hasValidCoordinates(userCoords)
        ? [userCoords.lat, userCoords.lng]
        : [BANGLADESH_CENTER.lat, BANGLADESH_CENTER.lng];
    const map = leaflet.map(container, { scrollWheelZoom: true }).setView(center, providerHasCoordinates ? 15 : 7);
    leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
    }).addTo(map);

    const markers: any[] = [];
    providers.forEach((provider) => {
      if (!hasValidCoordinates(provider)) return;
      const marker = leaflet.marker([provider.lat, provider.lng]).addTo(map);
      const category = categories.find((item) => provider.categoryIds.includes(item.id));
      const precision = provider.mapLocationPrecision === 'area' ? 'এলাকার আনুমানিক অবস্থান' : 'প্রোফাইলের Map Coordinate';
      marker.bindPopup(
        `<strong>${String(provider.displayName).replace(/[&<>"']/g, '')}</strong><br/>${String(category?.nameBn || 'সেবা').replace(/[&<>"']/g, '')}<br/>${String(provider.addressBn || '').replace(/[&<>"']/g, '')}<br/><small>${precision}</small>`
      );
      marker.on('click', () => setFocusId(provider.id));
      markers.push(marker);
      if (provider.id === focused?.id) marker.openPopup();
    });

    if (hasValidCoordinates(userCoords)) {
      leaflet.circleMarker([userCoords.lat, userCoords.lng], {
        radius: 8,
        color: '#2563eb',
        fillColor: '#60a5fa',
        fillOpacity: 0.9,
      }).addTo(map).bindPopup('আপনার বর্তমান GPS অবস্থান');
    }

    if (!providerHasCoordinates && markers.length > 1) {
      const group = leaflet.featureGroup(markers);
      map.fitBounds(group.getBounds().pad(0.18), { maxZoom: 14 });
    }
    return () => map.remove();
  }, [providers, categories, focused?.id, providerHasCoordinates, userCoords]);

  function handleFullscreen() {
    const target = mapContainerRef.current;
    if (target?.requestFullscreen) void target.requestFullscreen().catch(() => {});
  }

  return (
    <section className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
      <header className="p-3 flex flex-wrap justify-between gap-2 bg-[#091D16] border-b border-[#1A4234] text-sm text-[#C7DFD4]">
        <span>OpenStreetMap · {providers.length}টি ফলাফল{radiusKm ? ` · ${radiusKm} কিমি` : ''}</span>
        <div className="flex gap-2">
          <button type="button" onClick={handleFullscreen} className="min-h-11 px-3 rounded-lg bg-[#133A2C] border border-[#245C47] inline-flex items-center gap-2 text-xs">
            <Maximize2 className="w-4 h-4" />ফুলস্ক্রিন
          </button>
          <button type="button" onClick={onRequestGps} className="min-h-11 px-3 rounded-lg bg-[#133A2C] border border-[#245C47] inline-flex items-center gap-2 text-xs">
            <Compass className="w-4 h-4" />আমার বর্তমান লোকেশন
          </button>
        </div>
      </header>
      {gpsStatus && <p role="status" className="p-2 text-xs text-emerald-300">{gpsStatus}</p>}
      <div className="grid lg:grid-cols-[2fr_1fr]">
        <div className="relative min-h-[440px] bg-[#081D16]">
          <div ref={mapContainerRef} className="absolute inset-0 h-[440px] w-full z-0" />
          {!window.L && mapUrl && (
            <iframe title="প্রোভাইডারের OpenStreetMap লোকেশন" src={mapUrl} className="absolute inset-0 w-full h-[440px] border-0 bg-white" loading="lazy" allowFullScreen />
          )}
          {!window.L && !mapUrl && (
            <div className="h-[440px] flex flex-col items-center justify-center gap-3 p-6 text-center">
              <MapPin className="w-10 h-10 text-amber-300" />
              <p className="text-sm font-semibold text-white">এই প্রোভাইডারের নির্ভরযোগ্য Map Coordinate সংরক্ষিত নেই</p>
              <p className="text-xs text-[#A7C4B8]">ঠিকানা থেকে অনুমান করে বা ভুল 0,0/Dhaka অবস্থান দেখানো হচ্ছে না। প্রোভাইডারের ঠিকানা যাচাই করে Map Location যোগ করতে হবে।</p>
            </div>
          )}
          {providers.length > 0 && validProviders.length === 0 && (
            <div className="absolute bottom-3 left-3 right-3 z-[500] rounded-lg bg-[#081D16]/95 border border-amber-500/50 p-3 text-xs text-amber-200">
              এই ফলাফলগুলোর নির্ভরযোগ্য Map Coordinate নেই। ভুল অবস্থান দেখানো হচ্ছে না; ঠিকানা যাচাই করে লোকেশন যোগ করতে হবে।
            </div>
          )}
        </div>
        <aside className="max-h-[440px] overflow-y-auto p-3 space-y-2">
          {providers.length ? providers.map((provider) => {
            const category = categories.find((item) => provider.categoryIds.includes(item.id));
            const hasCoordinates = hasValidCoordinates(provider);
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => setFocusId(provider.id)}
                className={`w-full text-left p-3 rounded-xl border ${focused?.id === provider.id ? 'border-emerald-400 bg-[#164331]' : 'border-[#245C47] bg-[#081D16]'}`}
              >
                <b className="text-white text-sm">{provider.displayName}</b>
                <div className="text-xs text-emerald-200 mt-1">{category?.nameBn || 'সেবা'} · {provider.entityKind === 'shop' ? 'দোকান' : 'কর্মী'}</div>
                <div className="text-xs text-[#A7C4B8] mt-1">{provider.addressBn}</div>
                <div className={`text-[11px] mt-1 ${hasCoordinates ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {hasCoordinates
                    ? provider.mapLocationPrecision === 'area' ? 'ঠিকানা অনুযায়ী এলাকার অবস্থান' : 'প্রোভাইডারের Map Coordinate পাওয়া গেছে'
                    : 'সঠিক Map Coordinate নেই'}
                </div>
              </button>
            );
          }) : <p className="text-sm p-3 text-[#A7C4B8]">কোনো ফল পাওয়া যায়নি।</p>}
          {focused && (
            <button type="button" onClick={() => onSelectProvider(focused)} className="w-full min-h-11 bg-amber-700 rounded-lg text-white font-semibold">
              প্রোফাইল ও বুকিং
            </button>
          )}
          {externalUrl && (
            <a href={externalUrl} target="_blank" rel="noreferrer" className="p-2 flex gap-2 text-emerald-300 underline text-xs">
              <ExternalLink className="w-4 h-4" />বড় ম্যাপে খুলুন
            </a>
          )}
          <p className="text-[10px] text-[#789D8D] px-1">© OpenStreetMap contributors</p>
        </aside>
      </div>
    </section>
  );
}
