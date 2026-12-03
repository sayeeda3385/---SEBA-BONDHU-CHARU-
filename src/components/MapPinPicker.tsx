import { useEffect, useRef, useState } from 'react';

declare global { interface Window { L?: any } }

type Point = { lat: number; lng: number };
export function MapPinPicker({ initialPoint, onSelect }: { initialPoint?: Point | null; onSelect: (point: Point) => void }) {
  const element = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);
  const [point, setPoint] = useState<Point | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const setup = () => {
      if (cancelled || !window.L || !element.current) return;
      const L = window.L;
      if (mapRef.current) mapRef.current.remove();
      const lat = initialPoint?.lat ?? 22.3;
      const lng = initialPoint?.lng ?? 91.8;
      const map = L.map(element.current, { zoomControl: true, scrollWheelZoom: true, maxZoom: 22 }).setView([lat, lng], initialPoint ? 17 : 11);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 22, maxNativeZoom: 19, attribution: '© OpenStreetMap contributors'
      }).addTo(map);
      const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      const update = (p: any) => {
        const next = { lat: Number(p.lat.toFixed(7)), lng: Number(p.lng.toFixed(7)) };
        setPoint(next); setTouched(true);
      };
      map.on('click', (e: any) => { marker.setLatLng(e.latlng); update(e.latlng); });
      marker.on('dragend', () => update(marker.getLatLng()));
      mapRef.current = map; markerRef.current = marker;
      setReady(true); setError('');
      setTimeout(() => map.invalidateSize(), 100);
    };
    if (window.L) setup();
    else {
      if (!document.querySelector('link[data-map-picker-leaflet]')) {
        const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; css.dataset.mapPickerLeaflet = '1'; document.head.appendChild(css);
      }
      const existing = document.querySelector('script[data-map-picker-leaflet]') as HTMLScriptElement | null;
      if (existing) existing.addEventListener('load', setup, { once: true });
      else {
        const script = document.createElement('script'); script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; script.dataset.mapPickerLeaflet = '1'; script.onload = setup; script.onerror = () => setError('ম্যাপ লোড হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।'); document.body.appendChild(script);
      }
    }
    return () => { cancelled = true; if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } setReady(false); };
  }, []);
  return <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-[#081D16] p-3">
    <p className="text-xs text-[#C7DFD4]">ম্যাপে সঠিক বাড়ি/দোকানের জায়গায় ট্যাপ করুন অথবা পিন টেনে বসান। আরও কাছে যেতে + / − বা মোবাইলে দুই আঙুল ব্যবহার করুন।</p>
    <div ref={element} className="h-[min(55vh,440px)] min-h-[280px] w-full rounded-lg overflow-hidden bg-[#18382B]" />
    {error && <p className="text-xs text-rose-300">{error}</p>}
    {point && <p className="text-xs text-emerald-200">নির্বাচিত GPS: {point.lat.toFixed(7)}, {point.lng.toFixed(7)}</p>}
    <button type="button" disabled={!ready || !touched || !point} onClick={() => point && onSelect(point)} className="w-full rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50">ম্যাপের এই GPS নিশ্চিত করুন</button>
    <p className="text-[10px] text-[#A9C9BC]">OpenStreetMap-এর সর্বোচ্চ native detail সাধারণত zoom 19; এর বেশি zoom-এ একই টাইল বড় করে দেখা যেতে পারে, নতুন বাড়ির তথ্য তৈরি হয় না।</p>
  </div>;
}
