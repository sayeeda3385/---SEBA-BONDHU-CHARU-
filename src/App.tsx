import { Bot, ChevronRight, Contact, Languages, List, Map as MapIcon, Search, Shield, Sparkles, Wrench } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { AdminSection } from './components/AdminDashboard';
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then((module) => ({ default: module.AdminDashboard })));
import { AuthModal, type AuthModalMode } from './components/AuthModal';
const BookingWorkspace = lazy(() => import('./components/BookingWorkspace').then((module) => ({ default: module.BookingWorkspace })));
import { ErrorBoundary } from './components/ErrorBoundary';
import { GeminiAssistant } from './components/GeminiAssistant';
import { type AppTab, Header } from './components/Header';
import { ServiceSearchLocationFields } from './components/ServiceSearchLocationFields';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NoticeTicker } from './components/NoticeTicker';
import { ProviderCard } from './components/ProviderCard';
import { CategoryImage } from './components/CategoryImage';
import { ProviderDetailModal } from './components/ProviderDetailModal';
const ServiceMapView = lazy(() => import('./components/ServiceMapView').then((module) => ({ default: module.ServiceMapView })));
const SupportCenter = lazy(() => import('./components/SupportCenter').then((module) => ({ default: module.SupportCenter })));
const UserPanel = lazy(() => import('./components/UserPanel').then((module) => ({ default: module.UserPanel })));
import assistantBadgeArt from './assets/images/assistant_badge_art_1795913188618.jpg';
import heroServicesBanner from './assets/images/hero_bd_services_banner_1795913188519.jpg';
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
  const [publicLandingImgFailed, setPublicLandingImgFailed] = useState(false);
  const [appHomeImgFailed, setAppHomeImgFailed] = useState(false);
  const [publicLandingImageUrl, setPublicLandingImageUrl] = useState('');
  const [appHomeImageUrl, setAppHomeImageUrl] = useState('');
  const [siteConfig, setSiteConfig] = useState<{creatorName:string;creatorTitle:string;creatorPhone:string;creatorPhones:string[];creatorAddress:string;creatorPhotoUrl:string;appLogoUrl:string}>({creatorName:'এস এম মফিজুর রহমান',creatorTitle:'সফটওয়্যার স্থপতি ও ক্রিয়েটর',creatorPhone:'০১৮১৬৮৮৩৩৮৫',creatorPhones:['০১৮১৬৮৮৩৩৮৫'],creatorAddress:'নয়াহাট, পটিয়া, চট্টগ্রাম',creatorPhotoUrl:'',appLogoUrl:'/assets/aistudio/Charu_Logo_bb9943f1.jpeg'});
  const [badgeImgFailed, setBadgeImgFailed] = useState(false);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [myProviderProfile, setMyProviderProfile] = useState<ProviderProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<AuthModalMode>('login');
  const [showPublicHome, setShowPublicHome] = useState(true);

  // Discovery & Notice State
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [providers, setProviders] = useState<(ProviderProfile & { distanceKm: number | null })[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [nearbyProviderSearch, setNearbyProviderSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<LocationSearchResult | null>(null);
  const [discoveryAreaLocation, setDiscoveryAreaLocation] = useState<LocationSearchResult | null>(null);
  const [discoveryPoliceStation, setDiscoveryPoliceStation] = useState<LocationSearchResult | null>(null);
  const [serviceModeFilter, setServiceModeFilter] = useState<ServiceLocationType | 'all'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [availableNow, setAvailableNow] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number | 'all'>(25);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [nearbyAreas, setNearbyAreas] = useState<{ item: LocationSearchResult; distanceKm: number }[]>([]);
  const [nearbyAreasLoading, setNearbyAreasLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [selectedProvider, setSelectedProvider] = useState<ProviderProfile | null>(null);
  const [mapFocusProviderId, setMapFocusProviderId] = useState<string | null>(null);
  const providerSearchRequestId = useRef(0);
  const tabHistory = useRef<AppTab[]>(['discover']);
  const tabHistoryIndex = useRef(0);
  const skipNextTabHistory = useRef(false);
  const backStateRef = useRef({ authOpen: false, providerOpen: false, aiOpen: false });
  backStateRef.current = { authOpen: authModalOpen, providerOpen: Boolean(selectedProvider), aiOpen: aiOpen };

  useEffect(() => {
    window.history.pushState({ sebaBackGuard: true }, '', window.location.href);
    const handleAndroidBack = () => {
      const state = backStateRef.current;
      if (state.authOpen) setAuthModalOpen(false);
      else if (state.aiOpen) setAiOpen(false);
      else if (state.providerOpen) setSelectedProvider(null);
      else if (tabHistoryIndex.current > 0) {
        tabHistoryIndex.current -= 1;
        skipNextTabHistory.current = true;
        setActiveTab(tabHistory.current[tabHistoryIndex.current] || 'discover');
      } else {
        setActiveTab('discover');
      }
      window.history.pushState({ sebaBackGuard: true }, '', window.location.href);
    };
    window.addEventListener('popstate', handleAndroidBack);
    return () => window.removeEventListener('popstate', handleAndroidBack);
  }, []);

  useEffect(() => {
    if (skipNextTabHistory.current) { skipNextTabHistory.current = false; return; }
    const previous = tabHistory.current[tabHistoryIndex.current];
    if (previous === activeTab) return;
    tabHistory.current = tabHistory.current.slice(0, tabHistoryIndex.current + 1);
    tabHistory.current.push(activeTab);
    tabHistoryIndex.current = tabHistory.current.length - 1;
    window.history.pushState({ sebaAppTab: activeTab }, '', window.location.href);
  }, [activeTab]);

  useEffect(() => {
    setPublicLandingImgFailed(false);
  }, [publicLandingImageUrl]);

  useEffect(() => {
    setAppHomeImgFailed(false);
  }, [appHomeImageUrl]);

  useEffect(() => {
    loadCategories();
    loadNotices();
    api.getPublicSiteConfig().then((config) => {
      const legacyImage = config.heroImageUrl || '';
      setPublicLandingImageUrl(config.publicLandingImageUrl ?? legacyImage);
      setAppHomeImageUrl(config.appHomeImageUrl ?? legacyImage);
      setSiteConfig((current) => ({...current,...config}));
    }).catch(() => {});
    restoreAuthSession()
      .then((session) => {
        if (session?.user) {
          setCurrentUser(session.user);
          // Keep an authenticated user inside the app after a page refresh.
          setShowPublicHome(false);
        }
      })
      .catch(() => {});
  }, []);
  // Request the device's current location for every visitor, including logged-out users.
  // Customer profile coordinates and saved administrative areas are fallback-only.
  useEffect(() => {
    const isCustomer = currentUser?.role === 'customer';
    const validPoint = (lat: unknown, lng: unknown) =>
      typeof lat === 'number' && typeof lng === 'number' &&
      Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= 20.5 && lat <= 26.8 && lng >= 88 && lng <= 93;
    let cancelled = false;

    const useSavedArea = async () => {
      if (currentUser) {
        // GPS পাওয়া না গেলেও Creator/Admin-সহ লগইন করা সব ব্যবহারকারীর সংরক্ষিত থানা/এলাকা ব্যবহার হবে।
        const preferredIds = [
          currentUser.policeStationId, currentUser.upazilaId,
          currentUser.cityCorporationId, currentUser.municipalityId,
          currentUser.unionOrAreaId, currentUser.wardId,
          currentUser.locationId, currentUser.districtId, currentUser.divisionId,
        ].filter((id): id is string => typeof id === 'string' && id.length > 0);
        const preferredNames = [currentUser.policeStationName, currentUser.stationName, currentUser.localAreaName, currentUser.villageName]
          .filter((name): name is string => typeof name === 'string' && name.trim().length > 0)
          .map((name) => name.trim().toLocaleLowerCase('bn-BD'));
        try {
          const response = await api.getLocationsHierarchy();
          const foundById = preferredIds
            .map((id) => response.items.find((item) => item.location.id === id))
            .find((item) => Boolean(item));
          const foundByName = preferredNames.length
            ? response.items.find((item) => {
                const names = [item.location.nameBn, item.location.nameEn, item.displayBn, item.displayEn]
                  .filter((name): name is string => typeof name === 'string')
                  .map((name) => name.trim().toLocaleLowerCase('bn-BD'));
                return preferredNames.some((preferred) => names.some((name) => name === preferred || name.includes(preferred)));
              })
            : undefined;
          const found = foundById ?? foundByName;
          if (!cancelled && found) {
            setUserCoords(null);
            setSelectedLocation(found);
            setDiscoveryPoliceStation(currentUser.policeStationId
              ? response.items.find((item) => item.location.id === currentUser.policeStationId) ?? found
              : found);
            setGpsStatus('ডিভাইসের GPS অবস্থান পাওয়া যায়নি; আপনার প্রোফাইলে সংরক্ষিত থানা/এলাকার সব সেবা দেখানো হচ্ছে। নাম দিয়ে খুঁজতেও পারেন।');
            return;
          }
        } catch {
          // The user can still search by provider name or select an area manually.
        }
      }
      if (!cancelled) {
        setUserCoords(null);
        setGpsStatus(currentUser
          ? 'ডিভাইসের GPS অবস্থান পাওয়া যায়নি এবং প্রোফাইলে মেলানো থানা/এলাকা নেই। প্রোফাইলের এলাকা যাচাই করুন অথবা নাম দিয়ে সেবা খুঁজুন।'
          : 'কাছাকাছি সেবা দেখতে ব্রাউজারে এই সাইটের Location অনুমতি দিন অথবা নাম দিয়ে সেবা প্রদানকারী খুঁজুন।');
      }
    };

    if (!navigator.geolocation) {
      void useSavedArea();
    } else {
      setGpsStatus('আপনার কাছাকাছি সেবা খুঁজতে ডিভাইসের লোকেশন নেওয়া হচ্ছে...');
      navigator.geolocation.getCurrentPosition(
        (position) => {
          if (cancelled) return;
          const { latitude, longitude, accuracy } = position.coords;
          if (validPoint(latitude, longitude) && Number.isFinite(accuracy) && accuracy <= 10000) {
            setUserCoords({ lat: latitude, lng: longitude });
            setGpsStatus(`বর্তমান ডিভাইসের অবস্থান থেকে কাছাকাছি সেবা দেখানো হচ্ছে (নির্ভুলতা প্রায় ${Math.round(accuracy)} মিটার)।`);
          } else {
            void useSavedArea();
          }
        },
        () => { void useSavedArea(); },
        { enableHighAccuracy: false, timeout: 7000, maximumAge: 120000 }
      );
    }
    return () => { cancelled = true; };
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    loadProviders();
  }, [
    searchQuery,
    selectedCategoryId,
    selectedLocation,
    discoveryAreaLocation,
    discoveryPoliceStation,
    serviceModeFilter,
    verifiedOnly,
    viewMode,
    availableNow,
    radiusKm,
    userCoords,
  ]);

  // "আপনার নিকটতম" দূরত্ব কেবল ডিভাইসের GPS অবস্থান থেকে হিসাব হবে।
  // নির্বাচিত উপজেলা/ইউনিয়নের centroid ব্যবহার করে ব্যবহারকারীর অবস্থান অনুমান করা যাবে না।
  useEffect(() => {
    if (userCoords) void loadNearbyAreas(userCoords.lat, userCoords.lng);
    else setNearbyAreas([]);
  }, [userCoords]);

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

  async function loadProviders() {
    const requestId = ++providerSearchRequestId.current;
    setLoadingProviders(true);
    try {
      const selectedPoint = selectedLocation?.location ?? discoveryAreaLocation?.location ?? discoveryPoliceStation?.location;
      const selectedPointIsValid = Boolean(selectedPoint &&
        typeof selectedPoint.lat === 'number' && typeof selectedPoint.lng === 'number' &&
        Number.isFinite(selectedPoint.lat) && Number.isFinite(selectedPoint.lng) &&
        selectedPoint.lat >= 20.5 && selectedPoint.lat <= 26.8 &&
        selectedPoint.lng >= 88 && selectedPoint.lng <= 93);
      // The search box is for services/providers, not an area override.
      // Keep GPS or the explicitly selected area active while searching by service name.
      const referenceLat = userCoords?.lat ?? (selectedPointIsValid ? selectedPoint!.lat as number : undefined);
      const referenceLng = userCoords?.lng ?? (selectedPointIsValid ? selectedPoint!.lng as number : undefined);
      // Do not fetch every provider nationwide when no location or explicit search exists.
      // Customers see local results first; a location/name search can still discover other areas.
      if (referenceLat === undefined && referenceLng === undefined && !selectedPoint?.id && !searchQuery.trim()) {
        if (requestId === providerSearchRequestId.current) {
          setProviders([]);
          setLoadingProviders(false);
        }
        return;
      }
      const res = await api.searchProviders({
        q: searchQuery,
        categoryId: selectedCategoryId,
        locationId: selectedPoint?.id,
        areaLocationId: discoveryAreaLocation?.location.id,
        policeStationId: discoveryPoliceStation?.location.id,
        serviceMode: serviceModeFilter,
        // Pending-review profiles are included only in map mode so users can see
        // approximate coverage; normal card/list discovery keeps the existing filter.
        verifiedOnly: viewMode === 'map' ? false : verifiedOnly,
        availableNow,
        radiusKm,
        lat: referenceLat,
        lng: referenceLng,
      });
      if (requestId === providerSearchRequestId.current) setProviders(res.items);
    } catch {
      if (requestId === providerSearchRequestId.current) setProviders([]);
    } finally {
      if (requestId === providerSearchRequestId.current) setLoadingProviders(false);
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
    setNearbyAreasLoading(true);
    try {
      const res = await api.getNearbyLocations(lat, lng);
      const distance = (aLat: number, aLng: number) => {
        const rad = (value: number) => (value * Math.PI) / 180;
        const dLat = rad(aLat - lat);
        const dLng = rad(aLng - lng);
        const value = Math.sin(dLat / 2) ** 2 +
          Math.cos(rad(lat)) * Math.cos(rad(aLat)) * Math.sin(dLng / 2) ** 2;
        return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
      };
      const ranked = res.items
        .filter((item) => typeof item.location.lat === 'number' && typeof item.location.lng === 'number')
        .map((item) => ({
          item,
          distanceKm: distance(item.location.lat as number, item.location.lng as number),
        }));
      setNearbyAreas(ranked);
      if (ranked[0]) {
        setSelectedLocation((current) => current ?? ranked[0].item);
      }
      setGpsStatus(ranked.length
        ? 'আপনার GPS অবস্থানের কাছের এলাকাগুলো পাওয়া গেছে।'
        : 'এই GPS অবস্থানের আশেপাশে নির্ধারিত সেবা-এলাকা পাওয়া যায়নি; এলাকা হাতে নির্বাচন করুন।');
    } catch {
      setNearbyAreas([]);
      setGpsStatus('কাছের এলাকার তালিকা আনতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setNearbyAreasLoading(false);
    }
  }

  function handleRequestGps() {
    // Reuse the already-known GPS fix first; do not make the customer wait for
    // a fresh high-accuracy satellite fix every time this button is tapped.
    if (userCoords) {
      setGpsStatus('আপনার বর্তমান GPS অবস্থান ব্যবহার করে কাছের এলাকা ও সেবা হালনাগাদ করা হচ্ছে…');
      void loadNearbyAreas(userCoords.lat, userCoords.lng);
      void loadProviders();
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus('এই ব্রাউজারে GPS সমর্থন নেই — এলাকা হাতে নির্বাচন করুন।');
      return;
    }
    setGpsStatus('আপনার চালু GPS-এর সর্বশেষ অবস্থান নেওয়া হচ্ছে…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        if (!Number.isFinite(accuracy) || accuracy > 1500 ||
          latitude < 20.5 || latitude > 26.8 || longitude < 88 || longitude > 93) {
          setGpsStatus(`GPS অবস্থান যথেষ্ট নির্ভুল নয় (প্রায় ${Math.round(accuracy)} মিটার)। আপনার এলাকা নির্বাচন করুন।`);
          return;
        }
        const point = { lat: latitude, lng: longitude };
        setUserCoords(point);
        setGpsStatus(`GPS পাওয়া গেছে (প্রায় ${Math.round(accuracy)} মিটার নির্ভুলতা)। কাছের সেবা খোঁজা হচ্ছে…`);
      },
      () => {
        setGpsStatus('GPS অবস্থান পাওয়া যায়নি। আপনার প্রোফাইলের এলাকা বা হাতে নির্বাচিত এলাকা দিয়ে সেবা দেখুন।');
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 }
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

  // The public landing page is accessible without an account, but entering
  // the application itself always requires an authenticated session.
  function enterApp() {
    if (!currentUser) {
      openAuth('login');
      return;
    }
    setShowPublicHome(false);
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

  if (showPublicHome) {
    const guideSections = [
      ['১. গ্রাহক অ্যাকাউন্ট ও প্রোফাইল','মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে নিবন্ধন/লগইন করুন। মোবাইল নম্বর যাচাই না হওয়া পর্যন্ত Unverified হিসেবে থাকবে। প্রোফাইলে নাম, যোগাযোগের তথ্য, ঠিকানা এবং লোকেশন হালনাগাদ রাখুন।','👤'],
      ['২. কর্মী ও প্রতিষ্ঠান নিবন্ধন','সেবাদাতা হিসেবে ব্যক্তিগত কর্মী অথবা দোকান/প্রতিষ্ঠান নির্বাচন করে পরিচিতি, ফোন, সেবার ধরন, দক্ষতা, ছবি, ঠিকানা ও প্রয়োজনীয় তথ্য জমা দিন। নতুন প্রোফাইল যাচাইয়ের অপেক্ষায় থাকতে পারে; অনুমোদনের পর তা অনুসন্ধানে প্রদর্শিত হবে।','🏪'],
      ['৩. ক্যাটাগরি ও সেবা অনুসন্ধান','প্রয়োজনীয় সেবা ক্যাটাগরি নির্বাচন করে কর্মী বা প্রতিষ্ঠান খুঁজুন। যেমন: AC ও Refrigeration, ইলেকট্রিক, প্লাম্বিংসহ উপলব্ধ ক্যাটাগরি। প্রোফাইলে সেবার বিবরণ, দক্ষতা, মূল্য/দর এবং যোগাযোগের তথ্য দেখুন।','🔎'],
      ['৪. এলাকা ও ঠিকানা নির্বাচন','লোকেশন ধাপে ধাপে নির্বাচন করুন: বিভাগ → জেলা → উপজেলা/থানা/সিটি কর্পোরেশন → ইউনিয়ন/পৌরসভা/ওয়ার্ড → গ্রাম → বিস্তারিত ঠিকানা। প্রতিটি পরবর্তী তালিকা আগের নির্বাচনের ওপর নির্ভর করে। সঠিক ঠিকানা দিলে কাছাকাছি সেবাদাতা খুঁজে পাওয়া সহজ হয়।','📍'],
      ['৫. ম্যাপ ও নিকটবর্তী সেবাদাতা','ম্যাপে উপলব্ধ কর্মী/প্রতিষ্ঠানের অবস্থান দেখুন, তালিকা থেকে প্রোফাইল খুলুন এবং ঠিকানা মিলিয়ে নিন। নিজের অবস্থান শেয়ার করলে ডিভাইসের Location অনুমতি প্রয়োজন হবে। GPS বন্ধ থাকলেও সেবাদাতার সংরক্ষিত ঠিকানা অনুযায়ী অবস্থান দেখানোর ব্যবস্থা ব্যবহৃত হয়; মানচিত্রে দেখানো অবস্থান যাচাই করে নিন।','🗺️'],
      ['৬. বুকিং, কোটেশন ও কাজের অগ্রগতি','পছন্দের সেবাদাতাকে বুকিং অনুরোধ পাঠান। কাজের বিবরণ ও সময় উল্লেখ করুন। সেবাদাতা কোটেশন দিলে প্রতিটি কাজ/পণ্য, পরিমাণ ও মূল্য দেখে আলোচনা করুন। বুকিং গ্রহণ, নিশ্চিতকরণ, কাজ শুরু, চলমান ও সম্পন্ন—প্রদর্শিত স্ট্যাটাস অনুযায়ী অগ্রগতি অনুসরণ করুন। কাজ সম্পন্ন হলে সেবাদাতা ও সেবাদাতা গ্রহিতা উভয়ে একে অপরকে কাজের অভিজ্ঞতা অনুযায়ী রেটিং ও মতামত প্রদান করুন।','📋'],
      ['৭. বার্তা, নোটিফিকেশন ও আপডেট','বুকিং-সম্পর্কিত কথোপকথনে গ্রাহক ও সেবাদাতা প্রয়োজনীয় তথ্য আদান-প্রদান করতে পারবেন। নতুন বুকিং, বার্তা, অভিযোগ, রিভিউ বা অন্যান্য কার্যক্রমের নোটিফিকেশন দেখুন। নোটিশ বোর্ডে প্রকাশিত ঘোষণা ও সফটওয়্যার আপডেট পড়ুন।','🔔'],
      ['৮. রিভিউ, অভিযোগ ও বিরোধ নিষ্পত্তি','কাজ সম্পন্ন হলে সেবাদাতা ও সেবাদাতা গ্রহিতা উভয়ে একে অপরকে কাজের অভিজ্ঞতা অনুযায়ী রেটিং ও মতামত প্রদান করুন। সমস্যা হলে Customer Care/অভিযোগ কেন্দ্রে বিষয়, যোগাযোগ নম্বর ও বিস্তারিত লিখে টিকেট জমা দিন। পাওয়া টিকেট নম্বর ও মোবাইল দিয়ে অগ্রগতি দেখুন এবং সংশ্লিষ্ট কথোপকথনে উত্তর দিন।','⭐'],
      ['৯. চারু AI সহকারী','বাংলা বা ইংরেজিতে প্রয়োজনীয় সেবা ও এলাকা লিখে প্রশ্ন করুন। AI সহকারী উপযুক্ত ক্যাটাগরি, সেবা খোঁজার ধাপ ও সফটওয়্যার ব্যবহারে দিকনির্দেশনা দিতে পারে। ফলাফল যাচাই করে সিদ্ধান্ত নিন; AI-এর পরামর্শ চূড়ান্ত নিশ্চয়তা নয়।','🤖'],
      ['১০. নিরাপত্তা, ব্যাকআপ ও সহায়তা','নিজের পাসওয়ার্ড গোপন রাখুন এবং অন্যের সঙ্গে শেয়ার করবেন না। প্রয়োজন ছাড়া সঠিক নয় এমন ঠিকানা বা ব্যক্তিগত তথ্য প্রকাশ করবেন না। অনুমোদিত প্রশাসক Backup & Restore সুবিধা ব্যবহার করতে পারবেন। কারিগরি সমস্যা, ব্যবহারবিধি বা আপডেট বিষয়ে নিচের কল, WhatsApp অথবা সহায়তা টিকেট ব্যবহার করুন।','🔐'],
    ];
    const highlights = [
      ['সেবা খুঁজুন','ক্যাটাগরি ও এলাকার ভিত্তিতে কর্মী ও প্রতিষ্ঠান খুঁজে নিন','🔎'],
      ['ম্যাপে দেখুন','সেবাদাতার অবস্থান ও ঠিকানা মিলিয়ে নিন','🗺️'],
      ['বুকিং ও কোটেশন','কাজের বিবরণ, মূল্য ও অগ্রগতি এক জায়গায় রাখুন','📋'],
      ['দুই পক্ষের রিভিউ','কাজ শেষে গ্রাহক ও সেবাদাতা পরস্পরকে মূল্যায়ন করুন','⭐'],
      ['চারু AI সহকারী','বাংলা বা ইংরেজিতে সেবা খোঁজার দিকনির্দেশনা নিন','🤖'],
      ['নিরাপদ অ্যাকাউন্ট','মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে অ্যাকাউন্ট ব্যবহার করুন','🔐'],
    ];
    return (
      <div className="min-h-screen bg-[#061812] text-[#F1F7F4]">
        <header className="sticky top-0 z-30 border-b border-[#1E4A3A] bg-[#071D15]/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <img src={siteConfig.appLogoUrl || '/assets/aistudio/Charu_Logo_bb9943f1.jpeg'} alt="সেবা বন্ধু চারু লোগো" className="h-11 w-11 rounded-xl object-cover ring-1 ring-emerald-500/40" />
              <div className="min-w-0"><div className="truncate text-base font-black text-white sm:text-lg">সেবা বন্ধু (চারু)</div><div className="text-[10px] tracking-wider text-emerald-300">SEBA BONDHU (CHARU)</div></div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button onClick={() => openAuth('login')} className="rounded-xl border border-emerald-500/50 px-3 py-2 text-xs font-bold text-emerald-100 hover:bg-emerald-900/50 sm:text-sm">লগইন</button>
              <button onClick={() => openAuth('register')} className="rounded-xl bg-emerald-400 px-3 py-2 text-xs font-extrabold text-emerald-950 hover:bg-emerald-300 sm:text-sm">নিবন্ধন</button>
            </div>
          </div>
        </header>
        <main>
          <section className="relative isolate overflow-hidden border-b border-emerald-900/70">
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_75%_15%,rgba(16,185,129,.24),transparent_45%),linear-gradient(135deg,#0b2b20,#061812_65%)]" />
            <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.15fr_.85fr]">
              <div>
                <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-950/60 px-4 py-2 text-xs font-bold text-emerald-200"><span className="h-2 w-2 rounded-full bg-emerald-400" /> বাংলাদেশের স্থানীয় সেবা প্ল্যাটফর্ম</div>
                <h1 className="max-w-3xl text-3xl font-black leading-tight text-white sm:text-5xl">আপনার প্রয়োজনীয় সেবা, <span className="text-emerald-300">এখন হাতের মুঠোয়</span></h1>
                <p className="mt-5 max-w-2xl text-base leading-8 text-emerald-50/80 sm:text-lg">সেবা খুঁজুন, কর্মী বা প্রতিষ্ঠানের সঙ্গে যোগাযোগ করুন, বুকিং ও কোটেশন পরিচালনা করুন এবং কাজের অগ্রগতি অনুসরণ করুন—একটি ডিজিটাল প্ল্যাটফর্মে।</p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <button onClick={enterApp} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 px-6 py-3.5 text-base font-black text-emerald-950 shadow-lg shadow-emerald-950/30 hover:bg-emerald-300">সফটওয়্যারে প্রবেশ করুন <span>→</span></button>
                  <button onClick={() => openAuth('login')} className="rounded-xl border border-emerald-300/50 bg-white/5 px-6 py-3.5 text-base font-bold text-white hover:bg-white/10">অ্যাকাউন্ট লগইন</button>
                  <button onClick={() => openAuth('register')} className="rounded-xl border border-emerald-300/30 px-6 py-3.5 text-base font-bold text-emerald-100 hover:bg-emerald-950/60">নতুন অ্যাকাউন্ট খুলুন</button>
                </div>
                <p className="mt-4 text-xs text-emerald-100/60">গ্রাহক, কর্মী ও প্রতিষ্ঠান—সবার জন্য একই প্ল্যাটফর্ম।</p>
              </div>
              <div className="relative mx-auto w-full max-w-lg">
                <div className="absolute -inset-5 rounded-[2rem] bg-emerald-400/10 blur-2xl" />
                <div className="relative overflow-hidden rounded-[2rem] border border-emerald-300/20 bg-[#0D261D]/90 p-3 shadow-2xl shadow-black/30">
                  <div className="mb-3 flex items-center justify-between px-2 pt-1"><span className="text-sm font-extrabold text-white">সেবা বন্ধু (চারু)</span><span className="rounded-full bg-emerald-400/15 px-3 py-1 text-[10px] font-bold text-emerald-200">হোমপেজ</span></div>
                  <img
                    src={publicLandingImgFailed ? "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1600&q=85" : (publicLandingImageUrl || "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1600&q=85")}
                    onError={() => setPublicLandingImgFailed(true)}
                    alt="সেবা বন্ধু চারু পাবলিক ল্যান্ডিং পেজের প্রচ্ছদ ছবি"
                    className="h-64 w-full rounded-2xl object-cover sm:h-72"
                  />
                  <div className="grid grid-cols-2 gap-2 p-2 pt-3">{highlights.slice(0,4).map(([title,desc,emoji]) => <div key={title} className="rounded-xl border border-emerald-900 bg-[#102D22] p-3"><div className="text-xl">{emoji}</div><div className="mt-1 text-xs font-extrabold text-emerald-100">{title}</div><div className="mt-1 text-[10px] leading-4 text-emerald-100/65">{desc}</div></div>)}</div>
                </div>
              </div>
            </div>
          </section>
          <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
            <div className="mx-auto mb-8 max-w-3xl text-center"><div className="text-xs font-black tracking-widest text-emerald-300">কেন সেবা বন্ধু (চারু)?</div><h2 className="mt-3 text-2xl font-black text-white sm:text-3xl">আপনার সেবা ব্যবস্থাপনাকে করুন আরও সহজ</h2><p className="mt-3 text-sm leading-7 text-emerald-100/70">সেবা খোঁজা থেকে কাজের অগ্রগতি ও অভিজ্ঞতা শেয়ার—প্রয়োজনীয় ধাপগুলো একই জায়গায়।</p></div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{highlights.map(([title,desc,emoji]) => <article key={title} className="rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-5 transition hover:-translate-y-1 hover:border-emerald-500/60"><div className="text-3xl">{emoji}</div><h3 className="mt-3 text-lg font-extrabold text-white">{title}</h3><p className="mt-2 text-sm leading-7 text-[#BBD6CB]">{desc}</p></article>)}</div>
          </section>
          <section id="guide" className="border-y border-[#1E4A3A] bg-[#081F17]">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
              <div className="mb-8"><div className="text-xs font-black tracking-widest text-emerald-300">ব্যবহার নির্দেশিকা</div><h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">সেবা বন্ধু (চারু) — সম্পূর্ণ সফটওয়্যার পরিচিতি ও ব্যবহার নির্দেশিকা</h2><p className="mt-3 max-w-4xl text-sm leading-7 text-emerald-100/75">সেবা বন্ধু (চারু) বাংলাদেশের স্থানীয় সেবা খোঁজা, সেবাদাতা ও গ্রাহকের যোগাযোগ, কোটেশন, বুকিং এবং কাজের অগ্রগতি পরিচালনার একটি ডিজিটাল প্ল্যাটফর্ম। নিচে প্রধান সুবিধাগুলো সহজ ভাষায় ব্যাখ্যা করা হলো।</p></div>
              <div className="grid gap-4 md:grid-cols-2">{guideSections.map(([title,description,emoji]) => <article key={title} className="flex gap-4 rounded-2xl border border-[#1E4A3A] bg-[#0D261D] p-5"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-400/10 text-2xl">{emoji}</div><div><h3 className="font-extrabold text-emerald-100">{title}</h3><p className="mt-2 text-sm leading-7 text-[#C7DFD4]">{description}</p></div></article>)}</div>
              <div className="mt-8 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-5 text-sm leading-7 text-emerald-100/80">দ্রষ্টব্য: সফটওয়্যারের মেনু, সুবিধা ও অনুমতি সময়ের সঙ্গে আপডেট হতে পারে। আপনার স্ক্রিনে যে অপশন সক্রিয় আছে সেটিই অনুসরণ করুন। কোনো সমস্যা হলে স্ক্রিনে দেখা বার্তা, সংশ্লিষ্ট পেজের নাম এবং সম্ভব হলে স্ক্রিনশটসহ সহায়তা টিকেট জমা দিন।</div>
            </div>
          </section>
          <section className="mx-auto max-w-7xl px-4 py-12 text-center sm:px-6 sm:py-16">
            <h2 className="text-2xl font-black text-white sm:text-3xl">সেবা বন্ধু (চারু) ব্যবহার শুরু করুন</h2><p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-emerald-100/70">আপনার প্রয়োজনীয় সেবা খুঁজতে অথবা সেবাদাতা হিসেবে যুক্ত হতে সফটওয়্যারে প্রবেশ করুন।</p>
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row"><button onClick={() => setShowPublicHome(false)} className="rounded-xl bg-emerald-400 px-7 py-3.5 font-black text-emerald-950 hover:bg-emerald-300">সফটওয়্যারে প্রবেশ করুন →</button><button onClick={() => openAuth('login')} className="rounded-xl border border-emerald-400/50 px-7 py-3.5 font-bold text-emerald-100 hover:bg-emerald-950/60">লগইন করুন</button></div>
          </section>
        </main>
        <footer className="border-t border-[#1E4A3A] bg-[#071D15] px-4 py-6 text-center text-xs text-emerald-100/60">© ২০২৬ সেবা বন্ধু (চারু) · SEBA BONDHU (CHARU) · বাংলাদেশ স্থানীয় সেবা মার্কেটপ্লেস</footer>
        <GeminiAssistant
          open={aiOpen}
          onOpenChange={setAiOpen}
          onSelectProvider={(p) => {
            if (!currentUser) { openAuth('login'); return; }
            setShowPublicHome(false);
            setActiveTab('discover');
            setProviders((current) => [{ ...p, distanceKm: null }, ...current.filter((item) => item.id !== p.id)]);
            setViewMode('map');
          }}
          onGoToSupport={() => {
            if (!currentUser) { openAuth('login'); return; }
            setShowPublicHome(false);
            setActiveTab('support');
          }}
        />
        <AuthModal open={authModalOpen} initialMode={authInitialMode} onClose={() => setAuthModalOpen(false)} onSuccess={(user) => { setCurrentUser(user); setShowPublicHome(false); if (user.role === 'admin' || user.role === 'super_admin') loadCategories(); }} />
      </div>
    );
  }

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
            <button type="button" onClick={() => { if (tabHistoryIndex.current > 0) window.history.back(); else setActiveTab('discover'); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#2B6E55] bg-[#0D261D] px-4 py-2 text-sm font-semibold text-[#D6EAE1] hover:bg-[#133A2C]" aria-label={lang === 'bn' ? 'আগের পেজে ফিরে যান' : 'Go back'}>
              <span aria-hidden="true">←</span>{lang === 'bn' ? 'পিছনে' : 'Back'}
            </button>
          </div>
        )}
        {activeTab === 'discover' && (
          <>
            {/* Search & Location Strip */}
            <section className="bg-[#0D261D] border border-[#1E4A3A] rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CC0B1]">
                  <span>{lang === 'bn' ? 'GPS অবস্থান থেকে নিকটতম এলাকার আনুমানিক দূরত্ব:' : 'Approx. distance to nearby areas from GPS:'}</span>
                  {nearbyAreas.length > 0 ? nearbyAreas.map(({ item, distanceKm }) => (
                    <button
                      key={item.location.id}
                      type="button"
                      onClick={() => setSelectedLocation(item)}
                      className="text-[#6EE7B7] hover:text-white underline underline-offset-4 font-medium"
                      title={`প্রায় ${distanceKm.toFixed(1)} কিমি দূরে`}
                    >
                      {item.location.nameBn} (প্রায় {distanceKm < 1 ? '১ কিমির কম' : `${distanceKm.toFixed(1)} কিমি`})
                    </button>
                  )) : (
                    <span className="text-[#789D8D]">
                      {lang === 'bn' ? 'আপনার GPS অবস্থান ছাড়া নিকটতম এলাকার দূরত্ব দেখানো হবে না' : 'Enable GPS to calculate nearby distances'}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleRequestGps}
                    disabled={nearbyAreasLoading}
                    className="px-2.5 py-1 rounded-lg border border-[#26785F] text-[#B7F2DD] hover:bg-[#133A2C] disabled:opacity-60 inline-flex items-center gap-1"
                  >
                    <MapIcon className={`w-3.5 h-3.5 ${nearbyAreasLoading ? 'animate-pulse' : ''}`} />
                    {nearbyAreasLoading ? 'এলাকা হালনাগাদ হচ্ছে…' : (lang === 'bn' ? 'আমার কাছাকাছি এলাকা' : 'Use my location')}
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
              {gpsStatus && (
                <p role="status" aria-live="polite" className="text-xs text-[#9CC0B1] px-1">
                  {gpsStatus}
                </p>
              )}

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
                <div className="md:col-span-7 rounded-xl border border-[#235643] bg-[#081D16] p-3">
                  <div className="text-xs font-semibold text-[#C7DFD4] mb-2">কোন এলাকায় সেবা খুঁজবেন?</div>
                  <ServiceSearchLocationFields
                    area={discoveryAreaLocation}
                    policeStation={discoveryPoliceStation}
                    onAreaChange={setDiscoveryAreaLocation}
                    onPoliceStationChange={setDiscoveryPoliceStation}
                  />
                </div>
              </div>
            </section>

            {/* Illustrated Hero Banner (Matching & Elevating Reference Screenshot) */}
            <section className="relative rounded-2xl overflow-hidden border border-[#235643] min-h-[215px] sm:min-h-[250px] flex items-center bg-gradient-to-br from-[#0F4232] via-[#0B2D22] to-[#1A3321]">
              {!appHomeImgFailed && (
                <img
                  src={appHomeImageUrl || heroServicesBanner}
                  alt={
                    lang === 'bn'
                      ? 'বাংলাদেশের স্থানীয় মিস্ত্রি ও ডিজিটাল সার্ভিস দোকান'
                      : 'Bangladeshi local service shops and technicians'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setAppHomeImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-contain object-center"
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
                    src={assistantBadgeArt}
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
                    <CategoryImage
                      src={cat.imageUrl?.trim() || categoryPhoto(cat.slug, cat.nameEn)}
                      alt={lang === 'en' ? cat.nameEn : cat.nameBn}
                      icon={cat.icon}
                      className="w-full h-full"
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
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-[#F1F7F4]">
                    {lang === 'bn'
                      ? `কাছাকাছি প্রোভাইডার ও দোকান (${providers.length})`
                      : `Nearby Providers (${providers.length})`}
                  </h2>
                  {selectedLocation && (
                    <div className="text-xs text-[#6EE7B7] mt-0.5">{selectedLocation.displayBn}</div>
                  )}
                </div>

                <div className="mt-3 relative w-full sm:max-w-md">
                <Search className="w-4 h-4 text-[#6EE7B7] absolute left-3 top-3 pointer-events-none" />
                <input
                  type="search"
                  value={nearbyProviderSearch}
                  onChange={(e) => setNearbyProviderSearch(e.target.value)}
                  placeholder={lang === 'bn' ? 'এই তালিকায় দোকান, প্রতিষ্ঠান, কর্মী বা ফোন নম্বর খুঁজুন...' : 'Search this list by shop, provider, worker or phone...'}
                  aria-label={lang === 'bn' ? 'কাছাকাছি প্রোভাইডার ও দোকান খুঁজুন' : 'Search nearby providers and shops'}
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#081D16] border border-[#1E4A3A] rounded-xl text-[#F1F7F4] placeholder:text-[#789D8D] focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
                />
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
                    value={radiusKm === 'all' ? 'all' : String(radiusKm)}
                    onChange={(e) =>
                      setRadiusKm(e.target.value === 'all' ? 'all' : Number(e.target.value))
                    }
                    className="px-2.5 py-1.5 bg-[#081D16] border border-[#235643] rounded-lg text-[#F1F7F4]"
                  >
                    <option value="all">যেকোনো দূরত্ব</option>
                    <option value="1">১ কিমি</option>
                    <option value="3">৩ কিমি</option>
                    <option value="5">৫ কিমি</option>
                    <option value="10">১০ কিমি</option>
                    <option value="20">২০ কিমি</option>
                    <option value="25">২৫ কিমি</option>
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
              ) : providers.filter((p) => !nearbyProviderSearch.trim() || JSON.stringify(p).toLocaleLowerCase().includes(nearbyProviderSearch.trim().toLocaleLowerCase())).length === 0 ? (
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
                        setNearbyProviderSearch('');
                        setSelectedCategoryId('');
                        setSelectedLocation(null);
                        setServiceModeFilter('all');
                        setVerifiedOnly(false);
                        setAvailableNow(false);
                        setRadiusKm(25);
                      }}
                      className="px-4 py-2 text-xs font-bold bg-[#7DE0C1] text-[#05241B] rounded-xl"
                    >
                      {lang === 'bn' ? 'সব ফিল্টার রিসেট করুন' : 'Reset Filters'}
                    </button>
                  </div>
                </div>
              ) : viewMode === 'map' ? (
                <Suspense fallback={<div className="rounded-xl border border-[#235643] bg-[#0B2119] p-6 text-center text-sm text-[#9CC0B1]">ম্যাপ লোড হচ্ছে…</div>}>
                <ServiceMapView
                  providers={providers.filter((p) => !nearbyProviderSearch.trim() || JSON.stringify(p).toLocaleLowerCase().includes(nearbyProviderSearch.trim().toLocaleLowerCase()))}
                  categories={categories}
                  radiusKm={radiusKm === 'all' ? null : radiusKm}
                  onSelectProvider={(p) => {
          setActiveTab('discover');
          setProviders((current) => [{ ...p, distanceKm: null }, ...current.filter((item) => item.id !== p.id)]);
          setMapFocusProviderId(p.id);
          setViewMode('map');
          setSelectedProvider(null);
        }}
                  onRequestGps={handleRequestGps}
                  gpsStatus={gpsStatus}
                  userCoords={userCoords}
                  focusProviderId={mapFocusProviderId}
                />
                </Suspense>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {providers.filter((p) => !nearbyProviderSearch.trim() || JSON.stringify(p).toLocaleLowerCase().includes(nearbyProviderSearch.trim().toLocaleLowerCase())).map((p) => (
                    <ProviderCard
                      key={p.id}
                      provider={p}
                      categories={categories}
                      onSelect={(prov) => setSelectedProvider(prov)}
                      isSaved={currentUser?.savedProviderIds?.includes(p.id) ?? false}
                      onToggleSave={handleToggleFavorite}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'bookings' && (
          <Suspense fallback={<div className="p-6 text-center text-sm text-[#9CC0B1]">বুকিং লোড হচ্ছে…</div>}>
          <BookingWorkspace
            currentUser={currentUser}
            bookings={bookings}
            onRefresh={() => {
              loadBookings();
              loadProviders();
            }}
            onOpenAuth={() => openAuth('login')}
          />
          </Suspense>
        )}

        {activeTab === 'user_panel' && (
          <Suspense fallback={<div className="p-6 text-center text-sm text-[#9CC0B1]">প্রোফাইল লোড হচ্ছে…</div>}>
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
          </Suspense>
        )}

        {activeTab === 'support' && <Suspense fallback={<div className="p-6 text-center text-sm text-[#9CC0B1]">সহায়তা কেন্দ্র লোড হচ্ছে…</div>}><SupportCenter currentUser={currentUser} siteConfig={siteConfig} /></Suspense>}

        {activeTab === 'admin' && (
          <Suspense fallback={<div className="p-6 text-center text-sm text-[#9CC0B1]">Admin Control Panel লোড হচ্ছে…</div>}>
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
          </Suspense>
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
              যোগাযোগ ও সহায়তা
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
          setShowPublicHome(false);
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
        onSelectProvider={(p) => {
          setActiveTab('discover');
          setProviders((current) => [{ ...p, distanceKm: null }, ...current.filter((item) => item.id !== p.id)]);
          setViewMode('map');
          setSelectedProvider(null);
        }}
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
