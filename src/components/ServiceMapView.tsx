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
  focusProviderId?: string | null;
}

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

function hasMappableProviderCoordinates(provider?: ProviderProfile | null): provider is ProviderProfile & { lat: number; lng: number } {
  // Both exact GPS pins and explicitly labelled OSM area references belong on the map.
  // Area pins are visibly labelled approximate in their popups; they must not be hidden.
  return Boolean(provider && (provider.mapLocationPrecision === 'exact' || provider.mapLocationPrecision === 'area') && hasValidCoordinates(provider));
}

function buildMapUrl(provider?: ProviderProfile | null, user?: { lat: number; lng: number } | null): string | null {
  const point = provider ? (hasMappableProviderCoordinates(provider) ? provider : null) : hasValidCoordinates(user) ? user : null;
  if (!point) return null;
  const span = 0.018;
  const bbox = [point.lng - span, point.lat - span, point.lng + span, point.lat + span].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${point.lat},${point.lng}`;
}

function safePopupText(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] || char);
}


export function ServiceMapView({
  providers,
  categories,
  radiusKm,
  onSelectProvider,
  onRequestGps,
  gpsStatus,
  userCoords,
  focusProviderId,
}: ServiceMapViewProps) {
  const [focusId, setFocusId] = useState(focusProviderId || providers[0]?.id || '');
  const [hasUserFocused, setHasUserFocused] = useState(Boolean(focusProviderId));
  const [leafletReady, setLeafletReady] = useState(() => typeof window !== 'undefined' && Boolean(window.L));
  const [tileError, setTileError] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const focused = providers.find((provider) => provider.id === focusId) || providers[0] || null;
  const providerHasCoordinates = hasMappableProviderCoordinates(focused);
  const mappedProviders = providers.filter((provider) => hasMappableProviderCoordinates(provider));
  const mapUrl = useMemo(() => buildMapUrl(focused, userCoords), [focused, userCoords]);
  const externalPoint = focused
    ? (providerHasCoordinates ? focused : null)
    : hasValidCoordinates(userCoords) ? userCoords : null;
  const externalUrl = externalPoint
    ? `https://www.openstreetmap.org/?mlat=${externalPoint.lat}&mlon=${externalPoint.lng}#map=16/${externalPoint.lat}/${externalPoint.lng}`
    : null;

  // The Leaflet script is deferred by the document. Wait for it instead of silently
  // abandoning map initialization when React mounts a little earlier.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.L) {
      setLeafletReady(true);
      return;
    }
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (window.L) {
        setLeafletReady(true);
        window.clearInterval(timer);
      } else if (attempts >= 80) {
        window.clearInterval(timer);
      }
    }, 125);
    const onLoad = () => {
      if (window.L) setLeafletReady(true);
    };
    window.addEventListener('load', onLoad);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('load', onLoad);
    };
  }, []);

  // Reset focus only when the result set or an AI-requested focus changes.
  // User marker/list clicks must remain focused across the resulting map redraw.
  useEffect(() => {
    const requestedFocusExists = Boolean(focusProviderId && providers.some((provider) => provider.id === focusProviderId));
    setHasUserFocused(requestedFocusExists);
    setFocusId((current) => {
      if (requestedFocusExists) return focusProviderId as string;
      if (providers.some((provider) => provider.id === current)) return current;
      return providers[0]?.id || '';
    });
  }, [providers, focusProviderId]);

  useEffect(() => {
    const leaflet = typeof window !== 'undefined' ? window.L : undefined;
    const container = mapContainerRef.current;
    if (!leafletReady || !leaflet || !container) return;

    const markers: any[] = [];
    const map = leaflet.map(container, { scrollWheelZoom: true, tap: true });
    mapRef.current = map;
    const tileLayer = leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
    });
    tileLayerRef.current = tileLayer;
    tileLayer.on('tileerror', () => setTileError(true));
    tileLayer.on('tileload', () => setTileError(false));
    tileLayer.addTo(map);

    // One marker represents one real stored coordinate. Do not move pins
    // around a shared centroid to make records look geographically distinct.
    // The popup lists the profiles sharing that approximate/verified point.
    const samePlaceGroups = new Map<string, Array<ProviderProfile & { lat: number; lng: number }>>();
    mappedProviders.forEach((provider) => {
      const key = `${provider.lat.toFixed(6)},${provider.lng.toFixed(6)}`;
      samePlaceGroups.set(key, [...(samePlaceGroups.get(key) || []), provider]);
    });
    samePlaceGroups.forEach((samePlace) => {
      const representative = samePlace[0];
      const sharedPoint = [representative.lat, representative.lng];
      const areaPoint = samePlace.some((provider) => provider.mapLocationPrecision === 'area');
      const visibleProviders = samePlace.slice(0, 20);
      const providerRows = visibleProviders.map((provider) => {
        const category = categories.find((entry) => provider.categoryIds.includes(entry.id));
        const coordinateLabel = provider.mapLocationPrecision === 'area'
          ? 'এলাকার আনুমানিক অবস্থান'
          : provider.mapLocationSource
            ? 'উৎসসহ সংরক্ষিত স্থানাঙ্ক'
            : 'উৎস-অযাচাইকৃত সংরক্ষিত স্থানাঙ্ক';
        return `<button type="button" data-provider-id="${safePopupText(provider.id)}" style="display:block;width:100%;text-align:left;padding:7px 4px;border-top:1px solid #ddd;color:#14532d;background:white"><strong>${safePopupText(provider.displayName)}</strong><br/><small>${safePopupText(category?.nameBn || 'সেবা')} · ${provider.entityKind === 'shop' ? 'দোকান/প্রতিষ্ঠান' : 'সেবাকর্মী'} · ${safePopupText(provider.verificationStatus === 'verified' ? 'যাচাইকৃত' : 'যাচাই অপেক্ষমাণ')}</small><br/><small>${safePopupText(provider.addressBn || '')}</small><br/><small>${coordinateLabel}</small></button>`;
      }).join('');
      const remainingCount = samePlace.length - visibleProviders.length;
      const marker = samePlace.length > 1
        ? leaflet.circleMarker(sharedPoint, {
            radius: Math.min(20, 9 + Math.log2(samePlace.length) * 2),
            color: '#065F46', weight: 2, fillColor: '#34D399', fillOpacity: 0.9,
          }).addTo(map)
        : leaflet.marker(sharedPoint).addTo(map);
      marker.bindPopup(
        `<div style="min-width:220px;max-width:300px"><strong>${areaPoint ? 'একই আনুমানিক এলাকার পিন' : 'একই স্থানাঙ্কের প্রোফাইল'}</strong><br/><small>${samePlace.length}টি প্রোফাইল · সংরক্ষিত স্থানাঙ্ক: ${representative.lat.toFixed(6)}, ${representative.lng.toFixed(6)}</small>${providerRows}${remainingCount > 0 ? `<p style="padding:6px 4px;font-size:11px;color:#555">আরও ${remainingCount}টি প্রোফাইল আছে; পাশের তালিকা দেখুন।</p>` : ''}</div>`,
        { maxWidth: 320 }
      );
      marker.on('click', () => { setFocusId(representative.id); setHasUserFocused(true); });
      marker.on('popupopen', (event: any) => {
        const popupElement = event.popup?.getElement?.();
        popupElement?.querySelectorAll?.('[data-provider-id]').forEach((button: any) => {
          button.addEventListener('click', () => {
            const selected = samePlace.find((provider) => provider.id === button.getAttribute('data-provider-id'));
            if (selected) {
              setFocusId(selected.id);
              setHasUserFocused(true);
              onSelectProvider(selected);
            }
          });
        });
      });
      markers.push({ id: representative.id, providerIds: samePlace.map((provider) => provider.id), marker });
    });

    if (hasValidCoordinates(userCoords)) {
      leaflet.circleMarker([userCoords.lat, userCoords.lng], {
        radius: 8, color: '#2563eb', fillColor: '#60a5fa', fillOpacity: 0.9,
      }).addTo(map).bindPopup('আপনার বর্তমান GPS অবস্থান');
    }

    const focusedMarker = markers.find((entry) => entry.providerIds.includes(focused?.id || ''));
    if (markers.length && hasUserFocused && focusedMarker) {
      map.setView(focusedMarker.marker.getLatLng(), 16);
      focusedMarker.marker.openPopup();
    } else if (markers.length) {
      const fitPoints = markers.map((entry: any) => entry.marker.getLatLng());
      if (hasValidCoordinates(userCoords)) fitPoints.push(leaflet.latLng(userCoords.lat, userCoords.lng));
      const bounds = leaflet.latLngBounds(fitPoints);
      map.fitBounds(bounds.pad(0.18), { maxZoom: markers.length === 1 && !hasValidCoordinates(userCoords) ? 15 : 14 });
    } else if (hasValidCoordinates(userCoords)) {
      map.setView([userCoords.lat, userCoords.lng], 15);
    } else {
      // No fabricated Bangladesh/Dhaka pin: keep the map uncentered and explain missing data.
      map.setView([23.685, 90.3563], 5);
    }

    const invalidate = () => map.invalidateSize({ pan: false });
    window.requestAnimationFrame(invalidate);
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(invalidate)
      : null;
    resizeObserver?.observe(container);

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      if (mapRef.current === map) mapRef.current = null;
      if (tileLayerRef.current === tileLayer) tileLayerRef.current = null;
    };
  }, [leafletReady, providers, categories, focused?.id, userCoords, hasUserFocused]);

  function handleFullscreen() {
    const target = mapContainerRef.current;
    if (target?.requestFullscreen) {
      void target.requestFullscreen().then(() => {
        window.setTimeout(() => mapRef.current?.invalidateSize({ pan: false }), 150);
      }).catch(() => {});
    }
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
          {tileError && (
            <div role="alert" className="absolute inset-x-3 top-3 z-[500] rounded-lg border border-amber-400 bg-[#081D16]/95 p-3 text-sm text-amber-100 shadow-lg">
              মানচিত্রের টাইল লোড হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।
              <button type="button" onClick={() => { setTileError(false); tileLayerRef.current?.redraw(); }} className="ml-2 underline font-semibold">আবার চেষ্টা করুন</button>
            </div>
          )}
          {!leafletReady && mapUrl && (
            <iframe title="প্রোভাইডারের OpenStreetMap লোকেশন" src={mapUrl} className="absolute inset-0 w-full h-[440px] border-0 bg-white" loading="lazy" allowFullScreen />
          )}
          {!leafletReady && !mapUrl && (
            <div className="absolute inset-0 z-10 h-[440px] flex flex-col items-center justify-center gap-3 p-6 text-center">
              <MapPin className="w-10 h-10 text-amber-300" />
              <p className="text-sm font-semibold text-white">Location Missing — নির্ভরযোগ্য Map Coordinate পাওয়া যায়নি</p>
              <p className="text-xs text-[#A7C4B8]">ভুল পিন, 0,0 বা ডিফল্ট ঢাকা অবস্থান দেখানো হচ্ছে না। Admin-কে ঠিকানা যাচাই করে Map Location সংশোধন করতে হবে।</p>
            </div>
          )}
          {leafletReady && providers.length === 0 && !hasValidCoordinates(userCoords) && (
            <div className="absolute inset-0 z-10 flex items-center justify-center p-6 text-center text-sm text-amber-200">
              কোনো Provider-এর অবস্থান বা আপনার GPS অবস্থান পাওয়া যায়নি।
            </div>
          )}
        </div>
        <aside className="max-h-[440px] overflow-y-auto p-3 space-y-2">
          {providers.length ? providers.map((provider) => {
            const category = categories.find((item) => provider.categoryIds.includes(item.id));
            const hasCoordinates = hasMappableProviderCoordinates(provider);
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => { setFocusId(provider.id); setHasUserFocused(true); }}
                className={`w-full text-left p-3 rounded-xl border ${focused?.id === provider.id ? 'border-emerald-400 bg-[#164331]' : 'border-[#245C47] bg-[#081D16]'}`}
              >
                <b className="text-white text-sm">{provider.displayName}</b>
                <div className="text-xs text-emerald-200 mt-1">{category?.nameBn || 'সেবা'} · {provider.entityKind === 'shop' ? 'দোকান' : 'কর্মী'}</div>
                <div className="text-xs text-[#A7C4B8] mt-1">{provider.addressBn}</div>
                <div className={`text-[11px] mt-1 ${hasCoordinates ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {hasCoordinates
                    ? 'ম্যাপে আনুমানিক/সংরক্ষিত অবস্থান দেখানো হচ্ছে' : 'নির্ভরযোগ্য Map Coordinate নেই'}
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
