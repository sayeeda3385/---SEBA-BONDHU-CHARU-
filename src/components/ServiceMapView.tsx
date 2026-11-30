import { Compass, ExternalLink, Minus, Plus, LocateFixed } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import type { ProviderProfile, ServiceCategory } from '../lib/types';

interface ServiceMapViewProps {
  providers: (ProviderProfile & { distanceKm?: number | null })[];
  categories: ServiceCategory[];
  radiusKm: number | null;
  onSelectProvider: (p: ProviderProfile) => void;
  onRequestGps: () => void;
  gpsStatus: string;
  userCoords: { lat: number; lng: number } | null;
  selectedProviderId: string;
  onSelectProviderId: (providerId: string) => void;
}

type Point = { x: number; y: number };
type Tile = { key: string; url: string; left: number; top: number };

const BANGLADESH_CENTER = { lat: 23.685, lng: 90.3563 };
const TILE_SIZE = 256;
const MIN_ZOOM = 5;
const MAX_ZOOM = 18;

function getCoordinates(provider?: ProviderProfile | null): { lat: number; lng: number } | null {
  if (!provider || (provider.coordinateAccuracy !== 'gps' && provider.coordinateAccuracy !== 'area')) return null;
  const lat = typeof provider.lat === 'number' ? provider.lat : Number(String(provider.lat ?? '').trim());
  const lng = typeof provider.lng === 'number' ? provider.lng : Number(String(provider.lng ?? '').trim());
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180 || (lat === 0 && lng === 0)) return null;
  return { lat, lng };
}

function hasValidCoordinates(provider?: ProviderProfile | null): provider is ProviderProfile {
  return getCoordinates(provider) !== null;
}

function project(lat: number, lng: number, zoom: number): Point {
  const worldSize = TILE_SIZE * 2 ** zoom;
  const safeLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const sin = Math.sin((safeLat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * worldSize,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * worldSize,
  };
}

function unproject(point: Point, zoom: number): { lat: number; lng: number } {
  const worldSize = TILE_SIZE * 2 ** zoom;
  const lng = (point.x / worldSize) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * point.y) / worldSize;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return { lat, lng };
}

function createTiles(center: Point, zoom: number, width: number, height: number): Tile[] {
  const leftWorld = center.x - width / 2;
  const topWorld = center.y - height / 2;
  const minX = Math.floor(leftWorld / TILE_SIZE);
  const maxX = Math.floor((leftWorld + width) / TILE_SIZE);
  const minY = Math.floor(topWorld / TILE_SIZE);
  const maxY = Math.floor((topWorld + height) / TILE_SIZE);
  const tileCount = 2 ** zoom;
  const tiles: Tile[] = [];

  for (let y = minY; y <= maxY; y += 1) {
    if (y < 0 || y >= tileCount) continue;
    for (let x = minX; x <= maxX; x += 1) {
      const wrappedX = ((x % tileCount) + tileCount) % tileCount;
      tiles.push({
        key: `${zoom}-${wrappedX}-${y}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`,
        left: x * TILE_SIZE - leftWorld,
        top: y * TILE_SIZE - topWorld,
      });
    }
  }
  return tiles;
}

export function ServiceMapView({
  providers,
  categories,
  radiusKm,
  onSelectProvider,
  onRequestGps,
  gpsStatus,
  userCoords,
  selectedProviderId,
  onSelectProviderId,
}: ServiceMapViewProps) {
  const [zoom, setZoom] = useState(12);
  const [center, setCenter] = useState<Point>(() => project(BANGLADESH_CENTER.lat, BANGLADESH_CENTER.lng, 12));
  const [viewport, setViewport] = useState({ width: 720, height: 440 });
  const mapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; center: Point; moved: boolean } | null>(null);

  const [addressCoords, setAddressCoords] = useState<Record<string, {lat:number;lng:number} | null>>({});
  const [geocodeStatus, setGeocodeStatus] = useState('');
  const coordinatesFor = (provider?: ProviderProfile | null) => getCoordinates(provider) || (provider ? addressCoords[provider.id] || null : null);
  const focused = providers.find((provider) => provider.id === selectedProviderId) || providers[0] || null;

  // GPS is optional: use OpenStreetMap address geocoding for providers without coordinates.
  // Results are approximate address matches, never labelled as exact GPS.
  useEffect(() => {
    let cancelled = false;
    const missing = providers.filter(p => !getCoordinates(p) && p.addressBn?.trim() && !(p.id in addressCoords));
    if (!missing.length) { setGeocodeStatus(''); return; }
    setGeocodeStatus('ঠিকানা দিয়ে মানচিত্রের অবস্থান খোঁজা হচ্ছে…');
    (async () => {
      const found: Record<string, {lat:number;lng:number} | null> = {};
      for (const p of missing) {
        if (cancelled) return;
        try {
          const query = [p.addressBn, p.addressEn, p.upazilaId, p.districtId, 'Bangladesh'].filter(Boolean).join(', ');
          const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(query);
          const response = await fetch(url, { headers: { Accept: 'application/json' } });
          if (response.ok) {
            const results = await response.json();
            if (Array.isArray(results) && results[0]) {
              const lat = Number(results[0].lat), lng = Number(results[0].lon);
              if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= 20 && lat <= 27 && lng >= 88 && lng <= 93) found[p.id] = {lat,lng}; else found[p.id] = null;\n            } else found[p.id] = null;
            }
          }
        } catch { found[p.id] = null; /* unavailable if geocoder fails */ }
        // Public Nominatim usage is rate limited; request addresses sequentially.
        await new Promise(resolve => setTimeout(resolve, 1100));
      }
      if (!cancelled && Object.keys(found).length) setAddressCoords(prev => ({...prev,...found}));
      if (!cancelled) setGeocodeStatus('ঠিকানা-ভিত্তিক অবস্থান আনুমানিক; GPS দিয়ে নিশ্চিত করা হয়নি।');
    })();
    return () => { cancelled = true; };
  }, [providers, addressCoords]);

  useEffect(() => {
    const element = mapRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewport({ width: rect.width, height: rect.height });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Fit every geocoded result into the map whenever the shared discovery filters change.
  useEffect(() => {
    const fitPoints = [
      ...providers.map(coordinatesFor).filter((point): point is { lat: number; lng: number } => point !== null),
      ...(userCoords ? [userCoords] : []),
    ];
    if (!fitPoints.length) return;
    const minLat = Math.min(...fitPoints.map((point) => point.lat));
    const maxLat = Math.max(...fitPoints.map((point) => point.lat));
    const minLng = Math.min(...fitPoints.map((point) => point.lng));
    const maxLng = Math.max(...fitPoints.map((point) => point.lng));
    const northWest = project(maxLat, minLng, 0);
    const southEast = project(minLat, maxLng, 0);
    const spanX = Math.max(southEast.x - northWest.x, 0.002);
    const spanY = Math.max(southEast.y - northWest.y, 0.002);
    const availableWidth = Math.max(160, viewport.width - 100);
    const availableHeight = Math.max(160, viewport.height - 100);
    const fitZoom = fitPoints.length === 1
      ? 14
      : Math.max(MIN_ZOOM, Math.min(16, Math.floor(Math.min(
          Math.log2(availableWidth / (TILE_SIZE * spanX)),
          Math.log2(availableHeight / (TILE_SIZE * spanY))
        ))));
    const topLeft = project(maxLat, minLng, fitZoom);
    const bottomRight = project(minLat, maxLng, fitZoom);
    setZoom(fitZoom);
    setCenter({ x: (topLeft.x + bottomRight.x) / 2, y: (topLeft.y + bottomRight.y) / 2 });
  }, [providers, userCoords, addressCoords, viewport.width, viewport.height]);

  // Keep a selection made in List View when switching back to the map.
  useEffect(() => {
    const selected = providers.find((provider) => provider.id === selectedProviderId);
    const coordinates = coordinatesFor(selected);
    if (coordinates) setCenter(project(coordinates.lat, coordinates.lng, zoom));
  }, [selectedProviderId]);

  const tiles = useMemo(
    () => createTiles(center, zoom, viewport.width, viewport.height),
    [center, zoom, viewport.width, viewport.height]
  );

  const markerPositions = useMemo(() => {
    const groups = new Map<string, { providers: ProviderProfile[]; left: number; top: number }>();
    for (const provider of providers) {
      const coordinates = coordinatesFor(provider);
      if (!coordinates) continue;
      const point = project(coordinates.lat, coordinates.lng, zoom);
      const left = point.x - center.x + viewport.width / 2;
      const top = point.y - center.y + viewport.height / 2;
      if (left < -48 || left > viewport.width + 48 || top < -56 || top > viewport.height + 32) continue;
      // Providers at the same stored point share one cluster marker at the exact
      // geographic coordinate; selecting it cycles through the providers.
      const key = `${coordinates.lat.toFixed(5)},${coordinates.lng.toFixed(5)}`;
      const existing = groups.get(key);
      if (existing) existing.providers.push(provider);
      else groups.set(key, { providers: [provider], left, top });
    }
    return [...groups.values()];
  }, [providers, center, zoom, viewport]);

  function focusProvider(provider: ProviderProfile) {
    onSelectProviderId(provider.id);
    const coordinates = getCoordinates(provider);
    if (coordinates) setCenter(project(coordinates.lat, coordinates.lng, zoom));
  }

  function changeZoom(nextZoom: number) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    if (clamped === zoom) return;
    const geographicCenter = unproject(center, zoom);
    setZoom(clamped);
    setCenter(project(geographicCenter.lat, geographicCenter.lng, clamped));
  }

  function handleWheel(event: ReactWheelEvent<HTMLDivElement>) {
    event.preventDefault();
    changeZoom(zoom + (event.deltaY < 0 ? 1 : -1));
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button')) return;
    dragRef.current = { x: event.clientX, y: event.clientY, center, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    setCenter({ x: drag.center.x - dx, y: drag.center.y - dy });
  }

  function handlePointerUp() {
    dragRef.current = null;
  }

  const focusedCategory = focused
    ? categories.find((item) => focused.categoryIds.includes(item.id))
    : undefined;
  const focusedCoordinates = coordinatesFor(focused);
  const externalMapUrl = focused && focusedCoordinates
    ? `https://www.openstreetmap.org/?mlat=${focusedCoordinates.lat}&mlon=${focusedCoordinates.lng}#map=${zoom}/${focusedCoordinates.lat}/${focusedCoordinates.lng}`
    : 'https://www.openstreetmap.org/#map=7/23.685/90.356';

  return (
    <section className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl overflow-hidden">
      <header className="p-3 flex flex-wrap items-center justify-between gap-2 bg-[#091D16] border-b border-[#1A4234] text-sm text-[#C7DFD4]">
        <div>
          <b>OpenStreetMap</b>
          <span className="ml-2 text-xs text-emerald-200">{providers.length}টি ফিল্টারকৃত ফলাফল · {markerPositions.length}টি Marker</span>
          {radiusKm ? <span className="ml-2 text-xs text-emerald-200">· {radiusKm} কিমি</span> : null}
        </div>
        <button
          type="button"
          onClick={onRequestGps}
          className="min-h-11 px-3 rounded-lg bg-[#133A2C] border border-[#245C47] inline-flex items-center gap-2 text-xs"
        >
          <Compass className="w-4 h-4" />
          আমার বর্তমান লোকেশন
        </button>
      </header>

      {(gpsStatus || geocodeStatus) && (
        <p role="status" aria-live="polite" className="p-2 text-xs text-emerald-300">
          {gpsStatus}
        </p>
      )}

      <div className="grid lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <div className="relative min-w-0">
          <div
            ref={mapRef}
            role="application"
            aria-label="একাধিক সেবাদাতার Marker-সহ OpenStreetMap; টেনে সরান, স্ক্রল করে জুম করুন"
            className="relative h-[440px] w-full overflow-hidden bg-[#DCE8E1] touch-none select-none cursor-grab active:cursor-grabbing"
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {tiles.map((tile) => (
              <img
                key={tile.key}
                src={tile.url}
                alt=""
                draggable={false}
                className="absolute max-w-none pointer-events-none"
                style={{ left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }}
              />
            ))}

            {userCoords && (() => {
              const point = project(userCoords.lat, userCoords.lng, zoom);
              const left = point.x - center.x + viewport.width / 2;
              const top = point.y - center.y + viewport.height / 2;
              if (left < -24 || left > viewport.width + 24 || top < -24 || top > viewport.height + 24) return null;
              return (
                <div
                  aria-label="আপনার বর্তমান GPS অবস্থান"
                  title="আপনার বর্তমান অবস্থান"
                  className="absolute z-20 -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-blue-600 border-[3px] border-white shadow-[0_0_0_7px_rgba(37,99,235,0.25)]"
                  style={{ left, top }}
                />
              );
            })()}

            {markerPositions.map(({ providers: cluster, left, top }, index) => {
              const activeProvider = cluster.find((provider) => provider.id === focused?.id) || cluster[0];
              const active = cluster.some((provider) => provider.id === focused?.id);
              const nextProvider = cluster.length > 1 && active
                ? cluster[(cluster.findIndex((provider) => provider.id === focused?.id) + 1) % cluster.length]
                : activeProvider;
              const exactGps = cluster.every((provider) => provider.coordinateAccuracy === 'gps');
              const allAddressApprox = cluster.every((provider) => !getCoordinates(provider) && Boolean(addressCoords[provider.id]));
              return (
                <button
                  key={cluster.map((provider) => provider.id).join('-')}
                  type="button"
                  title={cluster.length > 1 ? `${cluster.length}টি Provider একই স্থানে · ক্লিক করে নির্বাচন করুন` : `${activeProvider.displayName} · ${exactGps ? 'সঠিক GPS' : allAddressApprox ? 'ঠিকানা-ভিত্তিক আনুমানিক' : 'আনুমানিক এলাকা'}`}
                  aria-label={`${cluster.length}টি Provider-এর ম্যাপ Marker নির্বাচন করুন`}
                  aria-pressed={active}
                  onClick={() => focusProvider(nextProvider)}
                  className={`absolute z-10 -translate-x-1/2 -translate-y-full rounded-full border-2 border-white shadow-lg flex items-center justify-center font-bold text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300 ${active ? 'w-10 h-10 bg-[#B45309] ring-4 ring-amber-300/50' : exactGps ? 'w-8 h-8 bg-[#087A58]' : 'w-8 h-8 bg-[#A16207]'}`}
                  style={{ left, top }}
                >
                  {cluster.length > 1 ? cluster.length : index + 1}
                </button>
              );
            })}

            {providers.length > 0 && markerPositions.length === 0 && (
              <div className="absolute inset-x-4 top-4 rounded-xl bg-[#081D16]/95 p-3 text-xs text-white">
                GPS নেই—ঠিকানা দিয়ে অবস্থান খোঁজা হচ্ছে/পাওয়া যায়নি। তালিকা থেকে ঠিকানা দেখুন।
              </div>
            )}

            <div className="absolute right-3 top-3 z-20 flex flex-col gap-1">
              <button type="button" aria-label="ম্যাপ বড় করুন" onClick={() => changeZoom(zoom + 1)} className="w-10 h-10 rounded-lg bg-white text-slate-800 shadow border flex items-center justify-center"><Plus className="w-5 h-5" /></button>
              <button type="button" aria-label="ম্যাপ ছোট করুন" onClick={() => changeZoom(zoom - 1)} className="w-10 h-10 rounded-lg bg-white text-slate-800 shadow border flex items-center justify-center"><Minus className="w-5 h-5" /></button>
              <button type="button" aria-label="বাংলাদেশের মানচিত্রে ফিরুন" onClick={() => { onSelectProviderId(''); setZoom(7); setCenter(project(BANGLADESH_CENTER.lat, BANGLADESH_CENTER.lng, 7)); }} className="w-10 h-10 rounded-lg bg-white text-slate-800 shadow border flex items-center justify-center"><LocateFixed className="w-5 h-5" /></button>
            </div>

            <div className="absolute bottom-2 left-2 z-10 rounded bg-white/95 px-2 py-1 text-[10px] text-slate-700 shadow">
              © OpenStreetMap contributors
            </div>
          </div>
        </div>

        <aside aria-label="ম্যাপে পাওয়া একই ফিল্টারকৃত সেবাদাতার তালিকা" className="max-h-[440px] overflow-y-auto p-3 space-y-2">
          {providers.length ? providers.map((provider) => {
            const category = categories.find((item) => provider.categoryIds.includes(item.id));
            const isFocused = focused?.id === provider.id;
            const coordinatesAvailable = hasValidCoordinates(provider);
            const markerNumber = markerPositions.findIndex((item) => item.providers.some((entry) => entry.id === provider.id)) + 1;
            return (
              <button
                key={provider.id}
                type="button"
                aria-pressed={isFocused}
                onClick={() => focusProvider(provider)}
                className={`w-full text-left p-3 rounded-xl border focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300 ${isFocused ? 'border-emerald-400 bg-[#164331]' : 'border-[#245C47] bg-[#081D16]'}`}
              >
                <div className="flex items-center gap-2">
                  {markerNumber > 0 && <span className="w-6 h-6 shrink-0 rounded-full bg-emerald-700 text-white text-xs font-bold flex items-center justify-center">{markerNumber}</span>}
                  <b className="text-white text-sm">{provider.displayName}</b>
                </div>
                <div className="text-xs text-emerald-200 mt-1">
                  {category?.nameBn || 'সেবা'} · {provider.entityKind === 'shop' ? 'দোকান' : 'কর্মী'}
                </div>
                <div className="text-xs text-[#A7C4B8] mt-1">{provider.addressBn}</div>
                {!!coordinatesAvailable && !addressCoords[provider.id] && <div className="text-xs text-amber-300 mt-1">GPS পিন নেই — ঠিকানা দিয়ে অবস্থান নির্ণয় করা হবে</div>\n                {!getCoordinates(provider) && addressCoords[provider.id] && <div className="text-xs text-amber-200 mt-1">ঠিকানা-ভিত্তিক Marker · আনুমানিক; GPS নয়</div>}
                {provider.coordinateAccuracy === 'area' && <div className="text-xs text-amber-200 mt-1">আনুমানিক এলাকা Marker · সঠিক দোকান/কর্মস্থল নয়</div>}
                {provider.distanceKm != null && Number.isFinite(provider.distanceKm) && (
                  <div className="text-xs text-[#A7C4B8] mt-1">দূরত্ব: {provider.distanceKm.toFixed(1)} কিমি</div>
                )}
              </button>
            );
          }) : <p className="text-sm p-3 text-[#A7C4B8]">কোনো ফল পাওয়া যায়নি।</p>}

          {focused && (
            <div className="rounded-xl border border-emerald-700/60 bg-[#102F23] p-3 space-y-2">
              <div className="text-xs text-emerald-200">নির্বাচিত সেবাদাতা</div>
              <b className="text-white text-sm">{focused.displayName}</b>
              <div className="text-xs text-[#A7C4B8]">{focusedCategory?.nameBn || 'সেবা'} · {focused.addressBn}</div>
              <button type="button" onClick={() => onSelectProvider(focused)} className="w-full min-h-11 bg-amber-700 rounded-lg text-white font-semibold">
                প্রোফাইল ও বুকিং
              </button>
            </div>
          )}

          <a href={externalMapUrl} target="_blank" rel="noreferrer" className="p-2 flex gap-2 text-emerald-300 underline text-xs">
            <ExternalLink className="w-4 h-4" />
            বড় ম্যাপে খুলুন
          </a>
        </aside>
      </div>
    </section>
  );
}
