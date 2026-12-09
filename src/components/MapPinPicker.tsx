import { useState } from 'react';

type Point = { lat: number; lng: number };
export function MapPinPicker({ initialPoint, onSelect }: { initialPoint?: Point | null; onSelect: (point: Point) => void }) {
  const [lat, setLat] = useState(initialPoint ? String(initialPoint.lat) : '');
  const [lng, setLng] = useState(initialPoint ? String(initialPoint.lng) : '');
  const [error, setError] = useState('');
  const openGoogleMaps = () => {
    const query = lat && lng ? `${lat},${lng}` : 'Bangladesh';
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`, '_blank', 'noopener,noreferrer');
  };
  const confirm = () => {
    const point = { lat: Number(lat), lng: Number(lng) };
    if (!lat.trim() || !lng.trim() || !Number.isFinite(point.lat) || !Number.isFinite(point.lng) || point.lat < 20.5 || point.lat > 26.8 || point.lng < 88 || point.lng > 93) {
      setError('বাংলাদেশের সঠিক Latitude ও Longitude দিন। Google Maps-এ পিন বসিয়ে স্থানাঙ্ক কপি করুন।');
      return;
    }
    setError('');
    onSelect({ lat: Number(point.lat.toFixed(7)), lng: Number(point.lng.toFixed(7)) });
  };
  return <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-[#081D16] p-3">
    <p className="text-sm font-semibold text-emerald-200">Google Maps থেকে সঠিক GPS নির্বাচন</p>
    <p className="text-xs leading-relaxed text-[#C7DFD4]">Google Maps খুলুন। বাড়ি/দোকানের সঠিক স্থানে দীর্ঘক্ষণ চাপ দিয়ে পিন বসান। পিনের তথ্য/শেয়ার থেকে Latitude ও Longitude কপি করে নিচের ঘরে বসান।</p>
    <button type="button" onClick={openGoogleMaps} className="w-full rounded-lg bg-blue-600 px-3 py-3 text-sm font-bold text-white">Google Maps খুলুন — পিন বসান</button>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <label className="text-xs text-[#C7DFD4]">Latitude<input inputMode="decimal" type="number" step="any" value={lat} onChange={e=>setLat(e.target.value)} placeholder="যেমন 22.3569" className="mt-1 w-full rounded-lg border border-[#376B58] bg-[#0D261D] px-3 py-2 text-white"/></label>
      <label className="text-xs text-[#C7DFD4]">Longitude<input inputMode="decimal" type="number" step="any" value={lng} onChange={e=>setLng(e.target.value)} placeholder="যেমন 91.7832" className="mt-1 w-full rounded-lg border border-[#376B58] bg-[#0D261D] px-3 py-2 text-white"/></label>
    </div>
    {error && <p className="text-xs text-rose-300">{error}</p>}
    <button type="button" onClick={confirm} className="w-full rounded-lg bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white">এই Google Maps GPS নিশ্চিত করুন</button>
  </div>;
}
