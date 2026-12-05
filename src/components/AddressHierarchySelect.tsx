import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import type { LocationSearchResult } from '../lib/types';

interface AddressHierarchySelectProps {
  selectedLocation: LocationSearchResult | null;
  onSelectLocation: (location: LocationSearchResult | null) => void;
  showVillage?: boolean;
}

const selectClass = 'w-full px-3 py-2.5 text-sm bg-[#0D261D] border border-[#235643] rounded-xl text-[#F1F7F4] disabled:opacity-50 disabled:cursor-not-allowed';

export function AddressHierarchySelect({
  selectedLocation,
  onSelectLocation,
  showVillage = true,
}: AddressHierarchySelectProps) {
  const [items, setItems] = useState<LocationSearchResult[]>([]);
  const [divisionId, setDivisionId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [upazilaId, setUpazilaId] = useState('');
  const [thanaId, setThanaId] = useState('');
  const [cityCorporationId, setCityCorporationId] = useState('');
  const [unionId, setUnionId] = useState('');
  const [municipalityId, setMunicipalityId] = useState('');
  const [wardId, setWardId] = useState('');
  const [villageId, setVillageId] = useState('');

  useEffect(() => {
    let active = true;
    api.getLocationsHierarchy()
      .then((response) => { if (active) setItems(response.items); })
      .catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedLocation || !items.length) {
      if (!selectedLocation) {
        setDivisionId(''); setDistrictId(''); setUpazilaId(''); setThanaId('');
        setCityCorporationId(''); setUnionId(''); setMunicipalityId(''); setWardId(''); setVillageId('');
      }
      return;
    }
    const loc = selectedLocation.location;
    setDivisionId(loc.divisionId || (loc.type === 'division' ? loc.id : ''));
    setDistrictId(loc.districtId || (loc.type === 'district' ? loc.id : ''));
    setUpazilaId(loc.upazilaId || (loc.type === 'upazila' ? loc.id : ''));
    setThanaId(loc.type === 'police_station' ? loc.id : '');
    setCityCorporationId(loc.type === 'city_corporation' ? loc.id : '');
    setUnionId(loc.type === 'union' ? loc.id : '');
    setMunicipalityId(loc.type === 'municipality' ? loc.id : '');
    setWardId(loc.type === 'ward' ? loc.id : '');
    setVillageId(loc.type === 'village' ? loc.id : '');
  }, [selectedLocation?.location.id, items.length]);

  const byType = (type: string, predicate: (item: LocationSearchResult) => boolean = () => true) =>
    items.filter((item) => item.location.type === type && predicate(item));

  const divisions = useMemo(() => byType('division'), [items]);
  const districts = useMemo(() => byType('district', (item) => item.location.divisionId === divisionId), [items, divisionId]);
  const upazilas = useMemo(() => byType('upazila', (item) => item.location.districtId === districtId), [items, districtId]);
  // Police stations in this dataset are district-level children, not children of one upazila.
  const thanas = useMemo(() => byType('police_station', (item) => item.location.districtId === districtId), [items, districtId]);
  const cityCorporations = useMemo(() => byType('city_corporation', (item) => item.location.districtId === districtId), [items, districtId]);
  const unions = useMemo(() => byType('union', (item) => item.location.upazilaId === upazilaId || item.location.parentId === upazilaId), [items, upazilaId]);
  const municipalities = useMemo(() => byType('municipality', (item) => item.location.upazilaId === upazilaId || item.location.parentId === upazilaId), [items, upazilaId]);
  const wards = useMemo(() => byType('ward', (item) => [cityCorporationId, municipalityId, unionId].includes(item.location.parentId || '')), [items, cityCorporationId, municipalityId, unionId]);
  const villages = useMemo(() => byType('village', (item) => [wardId, unionId, municipalityId].includes(item.location.parentId || '') || item.location.upazilaId === upazilaId), [items, wardId, unionId, municipalityId, upazilaId]);

  function choose(id: string, setter: (value: string) => void) {
    setter(id);
    const next = items.find((item) => item.location.id === id) || null;
    onSelectLocation(next);
  }

  const selectedLabel = selectedLocation?.displayBn || '';

  return (
    <div className="space-y-2 rounded-xl border border-[#235643] bg-[#0A2119] p-3">
      <label className="block text-xs font-semibold text-[#C7DFD4]">বিভাগ</label>
      <select aria-label="বিভাগ" value={divisionId} onChange={(e) => { setDivisionId(e.target.value); setDistrictId(''); setUpazilaId(''); setThanaId(''); setCityCorporationId(''); setUnionId(''); setMunicipalityId(''); setWardId(''); setVillageId(''); onSelectLocation(null); }} className={selectClass}>
        <option value="">শুধু বিভাগের নাম নির্বাচন করুন</option>
        {divisions.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      <label className="block text-xs font-semibold text-[#C7DFD4]">জেলা</label>
      <select aria-label="জেলা" value={districtId} disabled={!divisionId} onChange={(e) => { setDistrictId(e.target.value); setUpazilaId(''); setThanaId(''); setCityCorporationId(''); setUnionId(''); setMunicipalityId(''); setWardId(''); setVillageId(''); onSelectLocation(null); }} className={selectClass}>
        <option value="">শুধু নির্বাচিত বিভাগের জেলার নাম</option>
        {districts.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      <label className="block text-xs font-semibold text-[#C7DFD4]">উপজেলা</label>
      <select aria-label="উপজেলা" value={upazilaId} disabled={!districtId} onChange={(e) => { setUpazilaId(e.target.value); setThanaId(''); setCityCorporationId(''); setUnionId(''); setMunicipalityId(''); setWardId(''); setVillageId(''); onSelectLocation(null); }} className={selectClass}>
        <option value="">শুধু নির্বাচিত জেলার উপজেলার নাম</option>
        {upazilas.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      <label className="block text-xs font-semibold text-[#C7DFD4]">থানা</label>
      <select aria-label="থানা" value={thanaId} disabled={!upazilaId} onChange={(e) => { setThanaId(e.target.value); onSelectLocation(items.find((item) => item.location.id === e.target.value) || null); }} className={selectClass}>
        <option value="">নির্বাচিত জেলার থানার নাম</option>
        {thanas.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      <label className="block text-xs font-semibold text-[#C7DFD4]">সিটি কর্পোরেশন (প্রযোজ্য হলে)</label>
      <select aria-label="সিটি কর্পোরেশন" value={cityCorporationId} disabled={!districtId || cityCorporations.length === 0} onChange={(e) => { setCityCorporationId(e.target.value); setWardId(''); setVillageId(''); onSelectLocation(items.find((item) => item.location.id === e.target.value) || null); }} className={selectClass}>
        <option value="">সিটি কর্পোরেশন নির্বাচন করুন</option>
        {cityCorporations.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      <label className="block text-xs font-semibold text-[#C7DFD4]">ইউনিয়ন</label>
      <select aria-label="ইউনিয়ন" value={unionId} disabled={!upazilaId} onChange={(e) => { setUnionId(e.target.value); setMunicipalityId(''); setWardId(''); setVillageId(''); onSelectLocation(items.find((item) => item.location.id === e.target.value) || null); }} className={selectClass}>
        <option value="">শুধু নির্বাচিত উপজেলার ইউনিয়ন</option>
        {unions.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      <label className="block text-xs font-semibold text-[#C7DFD4]">পৌরসভা</label>
      <select aria-label="পৌরসভা" value={municipalityId} disabled={!upazilaId} onChange={(e) => { setMunicipalityId(e.target.value); setUnionId(''); setWardId(''); setVillageId(''); onSelectLocation(items.find((item) => item.location.id === e.target.value) || null); }} className={selectClass}>
        <option value="">শুধু নির্বাচিত উপজেলার পৌরসভার নাম</option>
        {municipalities.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      <label className="block text-xs font-semibold text-[#C7DFD4]">ওয়ার্ড</label>
      <select aria-label="ওয়ার্ড" value={wardId} disabled={!cityCorporationId && !municipalityId && !unionId} onChange={(e) => { setWardId(e.target.value); setVillageId(''); onSelectLocation(items.find((item) => item.location.id === e.target.value) || null); }} className={selectClass}>
        <option value="">শুধু নির্বাচিত এলাকার ওয়ার্ড</option>
        {wards.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
      </select>

      {showVillage && <>
        <label className="block text-xs font-semibold text-[#C7DFD4]">গ্রাম / মহল্লা</label>
        <select aria-label="গ্রাম বা মহল্লা" value={villageId} disabled={!wardId && !unionId && !municipalityId && !upazilaId} onChange={(e) => choose(e.target.value, setVillageId)} className={selectClass}>
          <option value="">শুধু নির্বাচিত এলাকার গ্রামের নাম (ঐচ্ছিক)</option>
          {villages.map((item) => <option key={item.location.id} value={item.location.id}>{item.location.nameBn}</option>)}
        </select>
      </>}
      {selectedLabel && <p className="text-[11px] text-[#9CC0B1]">নির্বাচিত ঠিকানা: {selectedLabel}</p>}
      <p className="text-[11px] text-[#9CC0B1]">প্রতিটি ধাপে শুধু সেই স্তরের নাম দেখানো হবে। উপরের ধাপ পরিবর্তন করলে নিচের ধাপগুলো নতুন করে নির্বাচন করতে হবে।</p>
    </div>
  );
}
