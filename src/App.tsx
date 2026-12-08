import { ArrowLeft, Bot, ChevronRight, Contact, Languages, List, Map as MapIcon, Search, Shield, Sparkles, Wrench } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { AdminDashboard, type AdminSection } from './components/AdminDashboard';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { BookingWorkspace } from './components/BookingWorkspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GeminiAssistant } from './components/GeminiAssistant';
import { type AppTab, Header } from './components/Header';
import { LocationSearchInput } from './components/LocationSearchInput';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NoticeTicker } from './components/NoticeTicker';
import { ProviderCard } from './components/ProviderCard';
import { ProviderDetailModal } from './components/ProviderDetailModal';
import { ServiceMapView } from './components/ServiceMapView';
import { SupportCenter } from './components/SupportCenter';
import { UserPanel } from './components/UserPanel';
import { api, restoreAuthSession, setAuthSessionTokens } from './lib/api';
import type {
  Booking,
  LocationSearchResult,
  NoticeItem,
  ProviderProfile,
  ServiceCategory,
  ServiceLocationType,
  UserAccount,
} from './lib/types';

function categoryPhoto(slug: string, name: string) {
  const key = `${slug} ${name}`.toLowerCase();
  const photos: [RegExp,string][] = [
    [/ac|refriger|এসি|রেফ্রিজ/, 'photo-1631545806609-6b6e2c2b5b6a'],
    [/construct|building|নির্মাণ/, 'photo-1503387762-592dea58ef4e'],
    [/carpent|wood|কাঠমিস্ত্রি|কাঠ/, 'photo-1504148455328-c376907d081c'],
    [/photo.studio|photograph|ফটো স্টুডিও/, 'photo-1516035069371-29a1b244cc32'],
    [/digital|ডিজিটাল সেবা/, 'photo-1516321318423-f06f85e504b3'],
    [/mobile|electron|মোবাইল|ইলেকট্রনিক/, 'photo-1511707171634-5f897ff02aa9'],
    [/clean|পরিষ্কার/, 'photo-1581578731548-c64695cc6952'],
    [/transport|shift|পরিবহন|শিফট/, 'photo-1544620347-c4fd4a3d5957'],
    [/household|গৃহস্থালী/, 'photo-1484154218962-a197022b5858'],
    [/garden|বাগান|ছাদ বাগান/, 'photo-1416879595882-3373a0480b5b'],
    [/beauty|groom|বিউটি|গ্রুমিং/, 'photo-1560066984-138dadb4c035'],
    [/tutorial|coach|শিক্ষা|কোচিং/, 'photo-1509062522246-3755977927d7'],
    [/agri|farm|কৃষি|যন্ত্রপাতি/, 'photo-1500382017468-9049fed747ef'],
    [/vehicle|bike|car repair|গাড়ি|বাইক/, 'photo-1492144534655-ae79c964c9d7'],
    [/grocery|মুদি/, 'photo-1542838132-92c53300491e'],
    [/pharmacy|ফার্মেস/, 'photo-1585435557343-3b092031a831'],
    [/barber|নাপিত/, 'photo-1503951914875-452162b0f3f1'],
    [/cng|সিএনজি/, 'photo-1549317661-bd32c8ce0db2'],
    [/auto.rickshaw|অটোরিকশা|অটো রিকশা/, 'photo-1558981806-ec527fa84c39'],
    [/day.labour|দিনমজুর/, 'photo-1504307651254-35680f356dfd'],
    [/computer|laptop|কম্পিউটার|ল্যাপটপ/, 'photo-1498050108023-c5249f4df085'],
    [/print|photocopy|ফটোকপি|প্রিন্ট/, 'photo-1497633762265-9d179a990aa6'],
    [/plumb|প্লাম্ব/, 'photo-1607472586893-edb57bdc0e39'],
    [/electric|বিদ্যুৎ/, 'photo-1621905251189-08b45d6a269e'],
    [/paint|রং/, 'photo-1562259949-e8e7689d7828'],
    [/other|অন্যান্য/, 'photo-1521737711867-e3b97375f902']
  ];
  const selected = photos.find(([pattern]) => pattern.test(key))?.[1] || 'photo-1521737711867-e3b97375f902';
  return `https://images.unsplash.com/${selected.startsWith('photo-') ? selected : 'photo-1521737711867-e3b97375f902'}?auto=format&fit=crop&w=640&q=85`;
}

function MarketplaceApp() {
  const [activeTab, setActiveTab] = useState<AppTab>('discover');
  const [lang, setLang] = useState<'bn' | 'en'>('bn');
  const [adminSection, setAdminSection] = useState<AdminSection>('overview');
  const [userPanelSubTab, setUserPanelSubTab] = useState<'contributions' | 'profile'>('contributions');
  const [aiOpen, setAiOpen] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [badgeImgFailed, setBadgeImgFailed] = useState(false);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [myProviderProfile, setMyProviderProfile] = useState<ProviderProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<AuthModalMode>('login');

  // Discovery & Notice State
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [providers, setProviders] = useState<(ProviderProfile & { distanceKm: number | null })[]>([]);
  const [directoryTotals, setDirectoryTotals] = useState({ providers: 0, shops: 0 });
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationSearchResult | null>(null);
  const [serviceModeFilter, setServiceModeFilter] = useState<ServiceLocationType | 'all'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [availableNow, setAvailableNow] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number | undefined>(undefined);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [nearbyAreas, setNearbyAreas] = useState<{ item: LocationSearchResult; distanceKm: number }[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [providerHasMore, setProviderHasMore] = useState(false);
  const [providerNextOffset, setProviderNextOffset] = useState(0);
  const [selectedProvider, setSelectedProvider] = useState<ProviderProfile | null>(null);
  const [selectedMapProviderId, setSelectedMapProviderId] = useState('');
  const providerSearchRequest = useRef(0);
  const tabHistory = useRef<AppTab[]>(['discover']);
  const tabHistoryIndex = useRef(0);
  const skipNextTabHistory = useRef(false);

  // Keep Android/browser Back inside the app instead of exiting the site.
  useEffect(() => {
    window.history.pushState({ sebaAppRoot: true }, '', window.location.href);
    const handleBrowserBack = () => {
      if (tabHistoryIndex.current > 0) {
        tabHistoryIndex.current -= 1;
        skipNextTabHistory.current = true;
        setActiveTab(tabHistory.current[tabHistoryIndex.current] || 'discover');
      } else {
        // Stay on the app's root screen when there is no earlier in-app page.
        window.history.pushState({ sebaAppRoot: true }, '', window.location.href);
      }
    };
    window.addEventListener('popstate', handleBrowserBack);
    return () => window.removeEventListener('popstate', handleBrowserBack);
  }, []);

  useEffect(() => {
    if (skipNextTabHistory.current) {
      skipNextTabHistory.current = false;
      return;
    }
    const currentTab = tabHistory.current[tabHistoryIndex.current];
    if (currentTab === activeTab) return;
    tabHistory.current = tabHistory.current.slice(0, tabHistoryIndex.current + 1);
    tabHistory.current.push(activeTab);
    tabHistoryIndex.current = tabHistory.current.length - 1;
    window.history.pushState({ sebaAppTab: activeTab }, '', window.location.href);
  }, [activeTab]);

  useEffect(() => {
    loadCategories();
    loadNotices();
    restoreAuthSession()
      .then((session) => {
        if (session?.user) setCurrentUser(session.user);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setProviders([]);
      setProviderNextOffset(0);
      setProviderHasMore(false);
      void loadProviders(0, false);
    }, searchQuery.trim() ? 280 : 0);
    return () => window.clearTimeout(timer);
  }, [
    searchQuery,
    selectedCategoryId,
    selectedLocation,
    serviceModeFilter,
    verifiedOnly,
    availableNow,
    radiusKm,
    userCoords,
  ]);

  useEffect(() => {
    if (currentUser) {
      loadBookings();
      api
        .me()
        .then((r) => setMyProviderProfile(r.providerProfile))
        .catch(() => {});
    } else {
      setBookings([]);
      setMyProviderProfile(null);
    }
  }, [currentUser]);

  async function loadCategories() {
    try {
      const res = await api.getCategories(
        currentUser?.role === 'admin' || currentUser?.role === 'super_admin'
      );
      setCategories(res.items);
    } catch {
      setCategories([]);
    }
  }

  async function loadNotices() {
    try {
      const res = await api.getNotices(false);
      setNotices(res.items);
    } catch {
      setNotices([]);
    }
  }

  async function loadProviders(offset = 0, append = false) {
    const requestId = ++providerSearchRequest.current;
    setLoadingProviders(true);
    try {
      const res = await api.searchProviders({
        q: searchQuery,
        categoryId: selectedCategoryId,
        locationId: selectedLocation?.location.id,
        serviceMode: serviceModeFilter,
        verifiedOnly,
        availableNow,
        radiusKm: radiusKm ?? (userCoords ? 25 : undefined),
        lat: userCoords?.lat,
        lng: userCoords?.lng,
        limit: 30,
        offset,
      });
      // Render provider cards immediately; road routing runs asynchronously after first paint.
      // Never label straight-line distance as road distance.
      const routeable = userCoords
        ? res.items.filter((item) => Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng)) &&
            !(Number(item.lat) === 0 && Number(item.lng) === 0) &&
            Number(item.lat) >= -90 && Number(item.lat) <= 90 &&
            Number(item.lng) >= -180 && Number(item.lng) <= 180)
        : [];
      if (requestId === providerSearchRequest.current) {
        const visibleItems = res.items.map((item) => ({ ...item, distanceKm: null }));
        setProviders((current) => append ? [...current, ...visibleItems] : visibleItems);
        setDirectoryTotals(res.totals || { providers: 0, shops: 0 });
        setProviderHasMore(Boolean(res.hasMore));
        setProviderNextOffset(res.nextOffset ?? offset + res.items.length);
        if (selectedMapProviderId && !res.items.some((item) => item.id === selectedMapProviderId) && !append) {
          setSelectedMapProviderId('');
        }
      }
      if (userCoords && routeable.length > 0) {
        void api.getRoadDistances(userCoords, routeable.map((item) => ({
          lat: Number(item.lat), lng: Number(item.lng),
        }))).then(({ distancesKm }) => {
          if (requestId !== providerSearchRequest.current) return;
          const roadById = new Map(routeable.map((item, index) => [item.id, distancesKm[index] ?? null]));
          setProviders((current) => current.map((item) =>
            roadById.has(item.id) ? { ...item, distanceKm: roadById.get(item.id) ?? null } : item
          ).sort((a, b) => {
            if (a.distanceKm === null && b.distanceKm === null) return 0;
            if (a.distanceKm === null) return 1;
            if (b.distanceKm === null) return -1;
            return a.distanceKm - b.distanceKm;
          }));
        }).catch(() => {
          // Keep the explicit "road distance unavailable" state; never substitute straight-line distance.
        });
      }
    } catch {
      if (requestId === providerSearchRequest.current && !append) setProviders([]);
    } finally {
      if (requestId === providerSearchRequest.current) setLoadingProviders(false);
    }
  }

  async function loadBookings() {
    try {
      const res = await api.getBookings();
      setBookings(res.items);
    } catch {
      setBookings([]);
    }
  }

  async function loadNearbyAreas(lat: number, lng: number) {
    try {
      const res = await api.getLocationsHierarchy();
      const straightLine = (aLat: number, aLng: number) => {
        const rad = (value: number) => (value * Math.PI) / 180;
        const dLat = rad(aLat - lat);
        const dLng = rad(aLng - lng);
        const value = Math.sin(dLat / 2) ** 2 +
          Math.cos(rad(lat)) * Math.cos(rad(aLat)) * Math.sin(dLng / 2) ** 2;
        const safeValue = Math.min(1, Math.max(0, value));
        return 6371 * 2 * Math.atan2(Math.sqrt(safeValue), Math.sqrt(1 - safeValue));
      };
      const validPoint = (location: LocationSearchResult['location']) =>
        Number.isFinite(location.lat) && Number.isFinite(location.lng) &&
        !(location.lat === 0 && location.lng === 0);
      const nearestUpazila = res.items
        .filter(({ location }) => location.type === 'upazila' && validPoint(location))
        .sort((a, b) => straightLine(a.location.lat, a.location.lng) - straightLine(b.location.lat, b.location.lng))[0]
        ?.location.id;
      const nearbyCityCorporations = new Set(
        res.items.filter(({ location }) => location.type === 'city_corporation' &&
          validPoint(location) && straightLine(location.lat, location.lng) <= 5)
          .map(({ location }) => location.id)
      );
      const uniqueByLocality = new Map<string, LocationSearchResult>();
      for (const item of res.items) {
        const location = item.location;
        const primaryType = location.type === 'village' || location.type === 'ward' || location.type === 'upazila';
        const fallbackType = location.type === 'union' || location.type === 'municipality';
        if ((!primaryType && !fallbackType) ||
          (location.type === 'upazila' && location.id === nearestUpazila) ||
          (location.type === 'ward' && !nearbyCityCorporations.has(location.parentId || '')) ||
          !validPoint(location)) continue;
        const localityKey = `${location.type}:${location.nameBn.trim().normalize('NFC')}`;
        const existing = uniqueByLocality.get(localityKey);
        if (!existing || straightLine(location.lat, location.lng) <
          straightLine(existing.location.lat, existing.location.lng)) uniqueByLocality.set(localityKey, item);
      }
      // Use straight-line distance only to select a small candidate set for the free router;
      // it is never shown as the user's distance.
      const candidates = [...uniqueByLocality.values()]
        .sort((a, b) => straightLine(a.location.lat, a.location.lng) - straightLine(b.location.lat, b.location.lng))
        .slice(0, 80);
      const road = await api.getRoadDistances(
        { lat, lng },
        candidates.map(({ location }) => ({ lat: location.lat, lng: location.lng }))
      );
      const routed = candidates.map((item, index) => ({ item, distanceKm: road.distancesKm[index] }))
        .filter((entry): entry is { item: LocationSearchResult; distanceKm: number } => entry.distanceKm !== null);
      const primaryRanked = routed.filter(({ item }) =>
        item.location.type === 'village' || item.location.type === 'ward' || item.location.type === 'upazila');
      const fallbackRanked = routed.filter(({ item }) =>
        item.location.type === 'union' || item.location.type === 'municipality');
      setNearbyAreas([...primaryRanked, ...fallbackRanked].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 3));
    } catch {
      setNearbyAreas([]);
    }
  }

  function handleRequestGps() {
    if (!window.isSecureContext) {
      setGpsStatus('GPS ব্যবহারের জন্য নিরাপদ HTTPS সংযোগ প্রয়োজন। এই সাইট HTTPS-এ খুলে আবার চেষ্টা করুন।');
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus('এই ব্রাউজারে GPS সমর্থন নেই — ম্যানুয়াল এলাকা নির্বাচন ব্যবহার করুন।');
      return;
    }
    setGpsStatus('ব্রাউজারের GPS অনুমতি চাওয়া হচ্ছে...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || (lat === 0 && lng === 0)) {
          setGpsStatus('GPS থেকে সঠিক স্থানাঙ্ক পাওয়া যায়নি — ম্যানুয়াল এলাকা নির্বাচন করুন।');
          return;
        }
        setUserCoords({ lat, lng });
        loadNearbyAreas(lat, lng);
        setGpsStatus(`GPS অনুমোদিত: ${lat.toFixed(5)}, ${lng.toFixed(5)} — কাছাকাছি সেবাদাতা আপডেট হচ্ছে।`);
      },
      (error) => {
        if (error.code === 1) {
          setGpsStatus('GPS অনুমতি দেওয়া হয়নি — ব্রাউজারের Site Settings থেকে Location Allow করুন অথবা ম্যানুয়াল সার্চ ব্যবহার করুন।');
        } else if (error.code === 2) {
          setGpsStatus('বর্তমান GPS অবস্থান পাওয়া যাচ্ছে না — ম্যানুয়াল এলাকা নির্বাচন করুন।');
        } else {
          setGpsStatus('GPS অনুরোধের সময়সীমা শেষ হয়েছে — আবার চেষ্টা করুন অথবা ম্যানুয়াল সার্চ ব্যবহার করুন।');
        }
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  }

  async function handleQuickLocationChip(q: string) {
    try {
      const res = await api.searchLocations(q);
      if (res.results[0]) {
        setSelectedLocation(res.results[0]);
      }
    } catch {
      // ignore
    }
  }

  function openAuth(mode: AuthModalMode = 'login') {
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  }

  async function handleToggleFavorite(providerId: string) {
    if (!currentUser) {
      openAuth('login');
      return;
    }
    try {
      const res = await api.toggleFavorite(providerId);
      setCurrentUser(res.user);
    } catch {
      // ignore
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setAuthSessionTokens(null);
    setCurrentUser(null);
    if (activeTab === 'admin') setActiveTab('discover');
  }

  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'super_admin';
  const activeCategories = categories.filter((c) => c.status === 'active');

  return (
    <div className="min-h-screen flex flex-col bg-[#061812] text-[#F1F7F4]">
      <Header
        activeTab={activeTab}
        onSelectTab={(t) => {
          if (t === 'admin') setAdminSection('overview');
          setActiveTab(t);
        }}
        currentUser={currentUser}
        lang={lang}
        onOpenAuth={() => openAuth('login')}
        onLogout={handleLogout}
      />

      <NoticeTicker
        notices={notices}
        lang={lang}
        isAdmin={isAdmin}
        onAddNoticeClick={() => {
          setAdminSection('notices');
          setActiveTab('admin');
        }}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 pb-24 md:py-7 space-y-6">
        {activeTab !== 'discover' && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                if (tabHistoryIndex.current > 0) window.history.back();
                else setActiveTab('discover');
              }}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#2B6E55] bg-[#0D261D] px-4 py-2 text-sm font-semibold text-[#D6EAE1] hover:bg-[#133A2C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              aria-label={lang === 'bn' ? 'আগের পেজে ফিরে যান' : 'Go back'}
            >
              <ArrowLeft className="h-4 w-4" />
              {lang === 'bn' ? 'পিছনে' : 'Back'}
            </button>
          </div>
        )}
        {activeTab === 'discover' && (
          <>
            {/* Search & Location Strip */}
            <section className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CC0B1]">
                  <span>{lang === 'bn' ? 'আপনার নিকটতম এলাকা:' : 'Nearest areas to you:'}</span>
                  {nearbyAreas.length > 0 ? nearbyAreas.map(({ item, distanceKm }) => (
                    <button
                      key={item.location.id}
                      type="button"
                      onClick={() => setSelectedLocation(item)}
                      className="text-[#6EE7B7] hover:text-white underline underline-offset-4 font-medium"
                      title={`প্রায় ${distanceKm.toFixed(1)} কিমি দূরে`}
                    >
                      {item.location.nameBn} ({distanceKm < 1 ? '১ কিমির কম' : `${distanceKm.toFixed(1)} কিমি`})
                    </button>
                  )) : (
                    <span className="text-[#789D8D]">
                      {userCoords ? (lang === 'bn' ? 'রাস্তার দূরত্ব পাওয়া যায়নি' : 'Road distance unavailable') : (lang === 'bn' ? 'নিকটতম এলাকা দেখতে GPS চালু করুন' : 'Enable GPS to see nearby areas')}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleRequestGps}
                    className="px-2.5 py-1 rounded-lg border border-[#26785F] text-[#B7F2DD] hover:bg-[#133A2C] inline-flex items-center gap-1"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    {lang === 'bn' ? 'আমার কাছাকাছি এলাকা' : 'Use my location'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {!currentUser && (
                    <button
                      type="button"
                      onClick={() => openAuth('creator')}
                      className="px-2.5 py-1 text-xs font-semibold text-amber-200 bg-[#9A3D12]/35 border border-[#C25A27]/50 rounded-lg hover:bg-[#9A3D12]/60 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Shield className="w-3.5 h-3.5 text-amber-300" />
                      <span>{lang === 'bn' ? 'অ্যাডমিন / ক্রিয়েটর তৈরি' : 'Create Admin'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
                    className="px-3 py-1 text-xs font-semibold text-[#F1F7F4] bg-[#9A3D12] hover:bg-[#B44B18] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'English' : 'বাংলা'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <div className="md:col-span-5 relative">
                  <label htmlFor="service-search-input" className="sr-only">
                    সেবা বা কর্মীর নাম খুঁজুন
                  </label>
                  <Search className="w-4 h-4 text-[#6EE7B7] absolute left-3 top-3 pointer-events-none" />
                  <input
                    id="service-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      lang === 'bn'
                        ? 'কী সেবা প্রয়োজন? (মিস্ত্রি, ফটোকপি, এসি, প্রিন্টিং...)'
                        : 'Search mistri, photocopy, photo studio, AC repair...'
                    }
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#081D16] border border-[#1E4A3A] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
                  />
                </div>
                <div className="md:col-span-7">
                  <LocationSearchInput
                    selectedLocation={selectedLocation}
                    onSelectLocation={setSelectedLocation}
                  />
                </div>
              </div>
            </section>

            {/* Illustrated Hero Banner (Matching & Elevating Reference Screenshot) */}
            <section className="relative rounded-2xl overflow-hidden border border-[#235643] min-h-[215px] sm:min-h-[250px] flex items-center bg-gradient-to-br from-[#0F4232] via-[#0B2D22] to-[#1A3321]">
              {!heroImgFailed && (
                <img
                  src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1600&q=85"
                  alt={
                    lang === 'bn'
                      ? 'বাংলাদেশের স্থানীয় মিস্ত্রি ও ডিজিটাল সার্ভিস দোকান'
                      : 'Bangladeshi local service shops and technicians'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#05150F]/95 via-[#071D15]/82 to-[#061812]/25"
              />

              <div className="relative z-10 p-5 sm:p-8 max-w-2xl space-y-3">
                <div className="text-xs font-semibold text-[#6EE7B7]">
                  {selectedLocation
                    ? selectedLocation.displayBn
                    : lang === 'bn'
                      ? 'সারা বাংলাদেশ · হোম ও দোকান সার্ভিস'
                      : 'All Bangladesh · Home & Shop Services'}
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white leading-tight">
                  {lang === 'bn'
                    ? selectedLocation
                      ? `${selectedLocation.location.nameBn}-এ বিশ্বস্ত লোকাল সেবা`
                      : 'আপনার এলাকার বিশ্বস্ত মিস্ত্রি ও সার্ভিস দোকান'
                    : selectedLocation
                      ? `Trusted Local Services in ${selectedLocation.location.nameEn}`
                      : 'Trusted Local Services Near You'}
                </h1>

                <p className="text-xs sm:text-sm text-[#D6EAE1] leading-relaxed max-w-xl">
                  {lang === 'bn'
                    ? 'যাচাইকৃত মিস্ত্রি, কম্পিউটার ও ফটোকপি দোকান এবং হোম টেকনিশিয়ান খুঁজুন স্পষ্ট রেট ও সময়সূচিসহ।'
                    : 'Verified mistris, computer & print shops with transparent BDT quotes for Home Visits and Shop Services.'}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const el = document.getElementById('discovery-results-section');
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="px-4 py-2 text-xs sm:text-sm font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl transition-colors"
                  >
                    {lang === 'bn' ? 'কাছাকাছি সেবা দেখুন' : 'Browse Providers'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode((v) => (v === 'map' ? 'list' : 'map'))}
                    className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors inline-flex items-center gap-1.5"
                  >
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>{viewMode === 'map' ? (lang === 'bn' ? 'তালিকা দেখুন' : 'List View') : (lang === 'bn' ? 'ম্যাপ দেখুন' : 'Map View')}</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Sheba Assistant (AI Guide) Feature Card */}
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              className="w-full rounded-2xl bg-gradient-to-r from-[#0E4434] via-[#135542] to-[#17624C] border border-[#26785F] hover:border-[#6EE7B7]/60 p-4 sm:p-5 flex items-center gap-4 text-left transition-colors group"
            >
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-[#6EE7B7]/40 bg-[#08291E] flex items-center justify-center shrink-0">
                {!badgeImgFailed ? (
                  <img
                    src="/src/assets/images/assistant_badge_art_1795913188618.jpg"
                    alt="Sheba Assistant Emblem"
                    referrerPolicy="no-referrer"
                    onError={() => setBadgeImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Bot className="w-7 h-7 text-[#6EE7B7]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm sm:text-base font-bold text-white">
                  <Sparkles className="w-4 h-4 text-[#6EE7B7] shrink-0" />
                  <span>{lang === 'bn' ? 'সেবা সহকারী (AI গাইড)' : 'Sheba Assistant (AI Guide)'}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#B7EAD7] mt-0.5 line-clamp-2">
                  {lang === 'bn'
                    ? 'বাংলা বা ইংরেজিতে আপনার প্রয়োজন লিখুন — মুহূর্তেই সঠিক মিস্ত্রি ও বুকিং গাইড পান।'
                    : 'Describe your need in Bangla or English for step-by-step booking help.'}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-[#6EE7B7] group-hover:translate-x-0.5 transition-transform shrink-0" />
            </button>

            {/* Dual Terracotta Quick Action Cards (Matching Reference Screenshot) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setUserPanelSubTab('contributions');
                  if (!currentUser) {
                    openAuth('login');
                  } else {
                    setActiveTab('user_panel');
                  }
                }}
                className="p-4 sm:p-5 rounded-2xl bg-[#9A3D12] hover:bg-[#B24917] border border-[#C25A27]/45 text-white text-left transition-colors flex items-start gap-3.5"
              >
                <div className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                  <Contact className="w-5 h-5 text-[#FDE68A]" />
                </div>
                <div>
                  <div className="text-sm font-bold leading-snug">
                    {lang === 'bn'
                      ? 'ফোনবুক থেকে দোকান / মিস্ত্রি যুক্ত করুন'
                      : 'Add Shop or Mistri from Phonebook'}
                  </div>
                  <div className="text-xs text-[#FFE8DC] mt-1 leading-relaxed">
                    {lang === 'bn'
                      ? 'যেকোনো ব্যবহারকারী নাম ও নম্বর সহজেই যোগ, এডিট ও বিয়োজন করতে পারবেন'
                      : 'Add, edit, or remove local providers directly using your phone contacts'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setServiceModeFilter('home');
                  const resultsEl = document.getElementById('discovery-results-section');
                  resultsEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="p-4 sm:p-5 rounded-2xl bg-[#9A3D12] hover:bg-[#B24917] border border-[#C25A27]/45 text-white text-left transition-colors flex items-start gap-3.5"
              >
                <div className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                  <Wrench className="w-5 h-5 text-[#FDE68A]" />
                </div>
                <div>
                  <div className="text-sm font-bold leading-snug">
                    {lang === 'bn'
                      ? 'ইলেকট্রিশিয়ান বা প্লাম্বার প্রয়োজন?'
                      : 'Need an Electrician or Plumber?'}
                  </div>
                  <div className="text-xs text-[#FFE8DC] mt-1 leading-relaxed">
                    {lang === 'bn'
                      ? 'আপনার উপজেলা বা থানায় যাচাইকৃত হোম সার্ভিস মিস্ত্রি দেখুন'
                      : 'Browse verified local mistris available in your Upazila or Thana'}
                  </div>
                </div>
              </button>
            </section>

            {/* Service Categories (Square Emerald Tiles) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#F1F7F4]">
                  {lang === 'bn'
                    ? `সেবার ক্যাটাগরি (${activeCategories.length})`
                    : `Service Categories (${activeCategories.length})`}
                </h2>
                <div className="flex items-center gap-3">
                  {selectedCategoryId && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategoryId('')}
                      className="text-xs font-semibold text-amber-300 hover:underline"
                    >
                      {lang === 'bn' ? 'সব সেবা' : 'All'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAllCategories((prev) => !prev)}
                    className="text-xs font-semibold text-[#6EE7B7] hover:text-white transition-colors"
                  >
                    {showAllCategories
                      ? lang === 'bn'
                        ? 'সংক্ষিপ্ত দেখুন'
                        : 'Show Less'
                      : lang === 'bn'
                        ? 'সব দেখুন'
                        : 'Explore All'}
                  </button>
                </div>
              </div>

              <div
                className={
                  showAllCategories
                    ? 'grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3'
                    : 'flex gap-3 overflow-x-auto pb-2'
                }
              >
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('')}
                  className={`rounded-2xl border p-3.5 flex flex-col items-center justify-center text-center gap-2 transition-colors ${
                    showAllCategories ? '' : 'min-w-[112px] sm:min-w-[126px] shrink-0'
                  } ${
                    !selectedCategoryId
                      ? 'bg-[#133A2C] border-[#34D399] text-white'
                      : 'bg-[#0D261D] border-[#1B4636] text-[#C7DFD4] hover:border-[#2B6E55]'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      !selectedCategoryId ? 'bg-[#9A3D12] text-white' : 'bg-[#134232] text-[#6EE7B7]'
                    }`}
                  >
                    <List className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold leading-tight">
                    {lang === 'bn' ? 'সব সেবা' : 'All Services'}
                  </span>
                </button>

                {activeCategories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategoryId(active ? '' : cat.id)}
                      className={`rounded-2xl border p-3.5 flex flex-col items-center justify-center text-center gap-2 transition-colors ${
                        showAllCategories ? '' : 'min-w-[116px] sm:min-w-[130px] shrink-0'
                      } ${
                        active
                          ? 'bg-[#133A2C] border-[#34D399] text-white'
                          : 'bg-[#0D261D] border-[#1B4636] text-[#D6EAE1] hover:border-[#2B6E55]'
                      }`}
                    >
                      <div className={`w-20 h-16 sm:w-24 sm:h-18 rounded-xl overflow-hidden border border-[#2B6E55] bg-[#134232] ${active ? 'ring-2 ring-emerald-300' : ''}`}>
                    <img
                      src={cat.imageUrl || categoryPhoto(cat.slug, cat.nameEn)}
                      alt={lang === 'en' ? cat.nameEn : cat.nameBn}
                      loading="lazy"
                      className="w-full h-full object-cover"
                      onError={(event) => {
                        const target = event.currentTarget;
                        target.onerror = null;
                        target.src = 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=320&q=75';
                      }}
                    />
                  </div>
                      <span className="text-xs font-semibold leading-tight line-clamp-2">
                        {lang === 'en' ? cat.nameEn : cat.nameBn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Nearby Providers Header + Filter Toolbar */}
            <section id="discovery-results-section" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <h2 className="text-base sm:text-lg font-bold text-[#F1F7F4]">
                      {lang === 'bn'
                        ? `${userCoords || selectedLocation ? 'কাছাকাছি' : 'অনুসন্ধানে পাওয়া'} প্রোভাইডার ও দোকান (${providers.length})`
                        : `${userCoords || selectedLocation ? 'Nearby Providers' : 'Matching Providers'} (${providers.length})`}
                    </h2>
                    <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-[#26785F] bg-[#0D261D] px-2.5 py-1 text-[11px] sm:text-xs font-semibold text-[#B7F2DD]" aria-label="সর্বমোট প্রোভাইডার ও দোকানের সংখ্যা">
                      <span>সর্বমোট</span>
                      <span>প্রোভাইডার {directoryTotals.providers}</span>
                      <span className="text-[#6B9B87]">·</span>
                      <span>দোকান {directoryTotals.shops}</span>
                      <span className="text-[#6B9B87]">·</span>
                      <span>মোট {directoryTotals.providers + directoryTotals.shops}</span>
                    </div>
                  </div>
                  {selectedLocation && (
                    <div className="text-xs text-[#6EE7B7] mt-1">{selectedLocation.displayBn}</div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode((prev) => (prev === 'list' ? 'map' : 'list'))}
                    className="px-4 py-2 text-xs font-bold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl inline-flex items-center gap-1.5 transition-colors"
                  >
                    {viewMode === 'map' ? (
                      <>
                        <List className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'তালিকা দেখুন' : 'List View'}</span>
                      </>
                    ) : (
                      <>
                        <MapIcon className="w-3.5 h-3.5" />
                        <span>{lang === 'bn' ? 'ম্যাপ ভিউ' : 'Map View'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-[#0D261D] border border-[#1B4636] rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
                {/* Service Location Mode Segmented Control */}
                <div className="flex flex-wrap items-center gap-1 bg-[#081D16] border border-[#194233] p-1 rounded-xl text-xs font-semibold">
                  {(
                    [
                      { id: 'all', label: 'সব ধরনের সেবা' },
                      { id: 'home', label: 'বাসায় এসে কাজ করবে' },
                      { id: 'shop', label: 'দোকানে গিয়ে করাব' },
                      { id: 'both', label: 'উভয় ধরনের সার্ভিস' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setServiceModeFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap ${
                        serviceModeFilter === opt.id
                          ? 'bg-[#7DE0C1] text-[#05241B]'
                          : 'text-[#9CC0B1] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Extra Filters */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <select
                    aria-label="দূরত্ব ফিল্টার"
                    value={radiusKm ?? ''}
                    onChange={(e) =>
                      setRadiusKm(e.target.value ? Number(e.target.value) : undefined)
                    }
                    className="px-2.5 py-1.5 bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]"
                  >
                    <option value="">যেকোনো দূরত্ব</option>
                    <option value="1">১ কিমি</option>
                    <option value="3">৩ কিমি</option>
                    <option value="5">৫ কিমি</option>
                    <option value="10">১০ কিমি</option>
                    <option value="20">২০ কিমি</option>
                    <option value="50">৫০ কিমি</option>
                  </select>

                  <label className="flex items-center gap-1.5 text-[#D6EAE1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(e) => setVerifiedOnly(e.target.checked)}
                      className="rounded border-[#235643] accent-emerald-400"
                    />
                    <span>যাচাইকৃত</span>
                  </label>

                  <label className="flex items-center gap-1.5 text-[#D6EAE1] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={availableNow}
                      onChange={(e) => setAvailableNow(e.target.checked)}
                      className="rounded border-[#235643] accent-emerald-400"
                    />
                    <span>এখনই প্রস্তুত</span>
                  </label>
                </div>
              </div>

              {/* Discovery Results */}
              {loadingProviders ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-56 bg-[#0D261D] border border-[#1B4636] rounded-2xl p-5 animate-pulse"
                    />
                  ))}
                </div>
              ) : providers.length === 0 ? (
                <div className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-10 text-center space-y-3">
                  <div className="text-base font-bold text-[#F1F7F4]">
                    {lang === 'bn'
                      ? 'এখনও কোনো কর্মী বা দোকান যুক্ত করা হয়নি অথবা ফিল্টারে মিল পাওয়া যায়নি'
                      : 'No service workers or shops found yet'}
                  </div>
                  <p className="text-xs text-[#9CC0B1] max-w-lg mx-auto">
                    {lang === 'bn'
                      ? 'আপনার এলাকার পরিচিত মিস্ত্রি, টেকনিশিয়ান বা দোকান ফোনবুক থেকে যুক্ত করুন অথবা ফিল্টার পরিবর্তন করে দেখুন।'
                      : 'Add trusted local workers or shops from your phonebook, or reset the active filters.'}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setUserPanelSubTab('contributions');
                        setActiveTab('user_panel');
                      }}
                      className="px-4 py-2 text-xs font-bold bg-[#9A3D12] hover:bg-[#B44B18] text-white rounded-xl"
                    >
                      {lang === 'bn' ? 'নতুন কর্মী / দোকান যুক্ত করুন' : 'Add Worker / Shop'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategoryId('');
                        setSelectedLocation(null);
                        setServiceModeFilter('all');
                        setVerifiedOnly(false);
                        setAvailableNow(false);
                        setRadiusKm(undefined);
                      }}
                      className="px-4 py-2 text-xs font-bold bg-[#7DE0C1] text-[#05241B] rounded-xl"
                    >
                      {lang === 'bn' ? 'সব ফিল্টার রিসেট করুন' : 'Reset Filters'}
                    </button>
                  </div>
                </div>
              ) : viewMode === 'map' ? (
                <ServiceMapView
                  providers={providers}
                  categories={categories}
                  radiusKm={radiusKm ?? null}
                  onSelectProvider={(p) => setSelectedProvider(p)}
                  onRequestGps={handleRequestGps}
                  gpsStatus={gpsStatus}
                  userCoords={userCoords}
                  selectedProviderId={selectedMapProviderId}
                  onSelectProviderId={setSelectedMapProviderId}
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {providers.map((p) => (
                    <ProviderCard
                      key={p.id}
                      provider={p}
                      categories={categories}
                      onSelect={(prov) => {
                        setSelectedMapProviderId(prov.id);
                        setSelectedProvider(prov);
                      }}
                      isSelected={selectedMapProviderId === p.id}
                      isSaved={currentUser?.savedProviderIds?.includes(p.id) ?? false}
                      canContact={Boolean(currentUser && bookings.some((booking) =>
                        booking.providerId === p.id &&
                        booking.customerId === currentUser.id &&
                        ['accepted', 'confirmed', 'in_progress', 'completed'].includes(booking.status)
                      ))}
                      onToggleSave={handleToggleFavorite}
                    />
                  ))}
                </div>
              )}
              {providerHasMore && (
                <div className="flex justify-center pt-4">
                  <button type="button" disabled={loadingProviders} onClick={() => void loadProviders(providerNextOffset, true)} className="px-6 py-3 rounded-xl bg-[#7DE0C1] text-[#05241B] text-sm font-bold disabled:opacity-50">
                    {loadingProviders ? 'লোড হচ্ছে…' : 'আরও সেবা দাতা দেখুন'}
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'bookings' && (
          <BookingWorkspace
            currentUser={currentUser}
            bookings={bookings}
            onRefresh={() => {
              loadBookings();
              loadProviders();
            }}
            onOpenAuth={() => openAuth('login')}
          />
        )}

        {activeTab === 'user_panel' && (
          <UserPanel
            currentUser={currentUser}
            myProviderProfile={myProviderProfile}
            allProviders={providers}
            categories={categories}
            lang={lang}
            initialSubTab={userPanelSubTab}
            onUserUpdated={(u) => setCurrentUser(u)}
            onCatalogUpdated={() => {
              loadProviders();
              api.me().then((r) => setMyProviderProfile(r.providerProfile)).catch(() => {});
            }}
            onSelectProvider={(p) => setSelectedProvider(p)}
            onOpenAuth={(mode) => openAuth(mode || 'login')}
          />
        )}

        {activeTab === 'support' && <SupportCenter currentUser={currentUser} />}

        {activeTab === 'admin' && (
          <AdminDashboard
            currentUser={currentUser}
            categories={categories}
            providers={providers}
            initialSection={adminSection}
            onRefreshCatalog={() => {
              loadCategories();
              loadProviders();
            }}
            onNoticesUpdated={loadNotices}
          />
        )}
      </main>

      <footer className="border-t border-[#194233] bg-[#071D15] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 sm:pr-44 pt-6 pb-24 md:py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#9CC0B1]">
          <div>
            © ২০২৬ সেবা বন্ধু (চারু) - SEBA BONDHU (CHARU) · বাংলাদেশ স্থানীয় সেবা মার্কেটপ্লেস
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setUserPanelSubTab('contributions');
                setActiveTab('user_panel');
              }}
              className="hover:text-[#6EE7B7] transition-colors"
            >
              ইউজার প্যানেল ও তথ্য সংযোজন
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('support')}
              className="hover:text-[#6EE7B7] transition-colors"
            >
              কাস্টমার কেয়ার ও অভিযোগ
            </button>
            <button
              type="button"
              onClick={() => openAuth('creator')}
              className="hover:text-[#6EE7B7] transition-colors"
            >
              অ্যাডমিন / ক্রিয়েটর তৈরি
            </button>
            <button
              type="button"
              onClick={() => openAuth('login')}
              className="hover:text-[#6EE7B7] transition-colors"
            >
              অ্যাকাউন্ট লগইন
            </button>
          </div>
        </div>
      </footer>

      <MobileBottomNav
        activeTab={activeTab}
        userPanelSection={userPanelSubTab}
        lang={lang}
        onNavigate={(tab, panelSection) => {
          if (panelSection) setUserPanelSubTab(panelSection);
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Modals & Grounded Gemini AI Assistant */}
      <AuthModal
        open={authModalOpen}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(user) => {
          setCurrentUser(user);
          if (user.role === 'admin' || user.role === 'super_admin') {
            loadCategories();
          }
        }}
      />

      <ProviderDetailModal
        provider={selectedProvider}
        categories={categories}
        currentUser={currentUser}
        bookings={bookings}
        onClose={() => setSelectedProvider(null)}
        onOpenAuth={() => openAuth('login')}
        onBookingCreated={() => {
          loadBookings();
          setActiveTab('bookings');
        }}
        onReviewSubmitted={() => {
          loadProviders();
          loadBookings();
        }}
      />

      <GeminiAssistant
        open={aiOpen}
        onOpenChange={setAiOpen}
        onSelectProvider={(p) => setSelectedProvider(p)}
        onGoToSupport={() => setActiveTab('support')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketplaceApp />
    </ErrorBoundary>
  );
}
