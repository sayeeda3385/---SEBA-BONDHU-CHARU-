import { CheckCircle2, Clock, Home, MapPin, MessageSquarePlus, Star, Store, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type {
  Booking,
  ProviderProfile,
  Review,
  ServiceCategory,
  UserAccount,
  LocationSearchResult,
} from '../lib/types';
import { StarRatingDisplay, StarRatingInput } from './StarRating';
import { LocationSearchInput } from './LocationSearchInput';
import { AddressHierarchySelect } from './AddressHierarchySelect';

interface ProviderDetailModalProps {
  provider: ProviderProfile | null;
  categories: ServiceCategory[];
  currentUser: UserAccount | null;
  bookings?: Booking[];
  onClose: () => void;
  onOpenAuth: () => void;
  onBookingCreated: (booking: Booking) => void;
  onReviewSubmitted?: () => void;
}

export function ProviderDetailModal({
  provider,
  categories,
  currentUser,
  bookings = [],
  onClose,
  onOpenAuth,
  onBookingCreated,
  onReviewSubmitted,
}: ProviderDetailModalProps) {
  const [liveProvider, setLiveProvider] = useState<ProviderProfile | null>(provider);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [ratingDistribution, setRatingDistribution] = useState<Record<number, number>>({
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  });
  const [reviewBookingId, setReviewBookingId] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [localReviewedIds, setLocalReviewedIds] = useState<string[]>([]);

  const [selectedCatId, setSelectedCatId] = useState('');
  const [serviceMode, setServiceMode] = useState<'home' | 'shop'>('home');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [address, setAddress] = useState('');
  const [selectedArea, setSelectedArea] = useState<LocationSearchResult | null>(null);
  const [selectedPostOffice, setSelectedPostOffice] = useState<LocationSearchResult | null>(null);
  const [selectedVillage, setSelectedVillage] = useState<LocationSearchResult | null>(null);
  const [villageText, setVillageText] = useState('');
  const [stationName, setStationName] = useState('');
  const [landmark, setLandmark] = useState('');
  const [scheduledDate, setScheduledDate] = useState('2026-11-30');
  const [scheduledTime, setScheduledTime] = useState('10:30');
  const [description, setDescription] = useState('');
  const [customValues, setCustomValues] = useState<Record<string, string | boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLiveProvider(provider);
    if (!provider) return;
    setSelectedCatId(provider.categoryIds[0] || '');
    setServiceMode(provider.serviceMode === 'shop' ? 'shop' : 'home');
    setSelectedBranchId(provider.branches?.[0]?.id || '');
    setAddress('');
    setSelectedArea(null);
    setSelectedPostOffice(null);
    setSelectedVillage(null);
    setVillageText('');
    setStationName('');
    setLandmark('');
    setDescription('');
    setCustomValues({});
    setError('');
    setReviewFeedback('');
    setReviewError('');
    setReviewComment('');
    setReviewRating(5);
    setLocalReviewedIds([]);
    api
      .getProviderDetail(provider.id)
      .then((res) => {
        setLiveProvider(res.provider);
        setReviews(res.reviews);
        if (res.ratingDistribution) {
          setRatingDistribution(res.ratingDistribution);
        }
      })
      .catch(() => setReviews([]));
  }, [provider]);

  const activeProvider = liveProvider || provider;
  if (!activeProvider || !provider) return null;

  const eligibleCompletedBookings = currentUser
    ? bookings.filter(
        (b) =>
          b.providerId === activeProvider.id &&
          b.customerId === currentUser.id &&
          b.status === 'completed' &&
          !b.reviewSubmitted &&
          !localReviewedIds.includes(b.id)
      )
    : [];

  const hasAnyCompletedBookingForProvider = currentUser
    ? bookings.some(
        (b) =>
          b.providerId === activeProvider.id &&
          b.customerId === currentUser.id &&
          b.status === 'completed'
      )
    : false;

  const chosenReviewBookingId =
    eligibleCompletedBookings.find((b) => b.id === reviewBookingId)?.id ||
    eligibleCompletedBookings[0]?.id ||
    '';

  async function handleProfileReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosenReviewBookingId) return;
    setReviewError('');
    setReviewFeedback('');
    if (reviewComment.trim().length < 3) {
      setReviewError('অনুগ্রহ করে অন্তত ৩ অক্ষরের একটি মন্তব্য লিখুন।');
      return;
    }
    setReviewSubmitting(true);
    try {
      const res = await api.submitReview(chosenReviewBookingId, reviewRating, reviewComment.trim());
      setLocalReviewedIds((prev) => [...prev, chosenReviewBookingId]);
      setReviewComment('');
      setReviewRating(5);
      setReviewFeedback('আপনার যাচাইকৃত রিভিউ ও স্টার রেটিং প্রোফাইলে যুক্ত হয়েছে!');
      if (activeProvider) {
        const refreshed = await api.getProviderDetail(activeProvider.id);
        setLiveProvider(refreshed.provider);
        setReviews(refreshed.reviews);
        if (refreshed.ratingDistribution) {
          setRatingDistribution(refreshed.ratingDistribution);
        } else if (res.provider) {
          setLiveProvider(res.provider);
        }
      }
      onReviewSubmitted?.();
    } catch (err: unknown) {
      setReviewError(err instanceof Error ? err.message : 'রিভিউ জমা দেওয়া যায়নি।');
    } finally {
      setReviewSubmitting(false);
    }
  }

  const providerCats = categories.filter((c) => provider.categoryIds.includes(c.id));
  const activeCat = categories.find((c) => c.id === selectedCatId) || providerCats[0];

  const effectiveMandatory = activeCat?.mandatoryServiceMode || null;
  const canHome =
    (provider.serviceMode === 'home' || provider.serviceMode === 'both') &&
    (!effectiveMandatory || effectiveMandatory === 'home');
  const canShop =
    (provider.serviceMode === 'shop' || provider.serviceMode === 'both') &&
    (!effectiveMandatory || effectiveMandatory === 'shop');

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!provider) return;
    setError('');
    setSubmitting(true);
    try {
      const chosenMode = !canHome && canShop ? 'shop' : !canShop && canHome ? 'home' : serviceMode;
      const fullRequestedAddress = [
        selectedArea?.displayBn || '',
        selectedPostOffice?.location.nameBn ? `পোস্ট অফিস: ${selectedPostOffice.location.nameBn}` : '',
        selectedVillage?.location.nameBn ? `গ্রাম: ${selectedVillage.location.nameBn}` : '',
        villageText.trim() ? `গ্রাম/মহল্লা: ${villageText.trim()}` : '',
        stationName.trim() ? `স্টেশন: ${stationName.trim()}` : '',
        address.trim(),
      ].filter(Boolean).join(', ');
      const res = await api.createBooking({
        providerId: provider.id,
        categoryId: activeCat?.id || provider.categoryIds[0],
        serviceMode: chosenMode,
        requestedAddress:
          chosenMode === 'shop'
            ? provider.branches?.find((b) => b.id === selectedBranchId)?.address || provider.addressBn
            : fullRequestedAddress,
        landmark: chosenMode === 'home' ? landmark : undefined,
        selectedBranchId: chosenMode === 'shop' ? selectedBranchId : undefined,
        scheduledDate,
        scheduledTime,
        description,
        customFieldValues: customValues,
      });
      onBookingCreated(res.booking);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'বুকিং তৈরি ব্যর্থ হয়েছে।');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={provider.displayName}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-[#0D261D] border border-[#235643] rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto text-[#F1F7F4]">
        <div className="sticky top-0 z-10 bg-[#091D16] border-b border-[#1C4837] px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[#F1F7F4]">{provider.displayName}</h2>
              {provider.verificationStatus === 'verified' && (
                <CheckCircle2 className="w-4 h-4 text-[#34D399]" aria-label="Verified" />
              )}
            </div>
            <div className="text-xs text-[#9CC0B1] mt-0.5">
              {provider.entityKind === 'shop' ? 'দোকান / ওয়ার্কশপ' : 'কর্মী / মিস্ত্রি'} ·{' '}
              {provider.experienceYears} বছরের অভিজ্ঞতা ·{' '}
              {provider.verificationStatus === 'verified' ? 'অ্যাডমিন যাচাইকৃত' : 'যাচাই প্রক্রিয়াধীন'}
            </div>
          </div>
          <button
            type="button"
            aria-label="প্রোফাইল বন্ধ করুন"
            onClick={onClose}
            className="p-2 text-[#9CC0B1] hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Left Column: Profile Info & Verified Reviews */}
          <div className="lg:col-span-2 space-y-5">
            <div className="flex items-center gap-4">
              <div className="relative w-24 h-24 rounded-2xl overflow-hidden border border-[#24614B] bg-[#143D2F] flex items-center justify-center text-2xl font-bold text-[#6EE7B7] shrink-0">
                <span aria-hidden="true">{activeProvider.displayName.split(' ').slice(0, 2).map((part) => part[0]).join('') || 'সে'}</span>
                {activeProvider.profileImageUrl && (
                  <img
                    src={activeProvider.profileImageUrl}
                    alt={`${activeProvider.displayName} প্রোফাইল ছবি`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(event) => { event.currentTarget.style.display = 'none'; }}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#F1F7F4]">পরিচিতি ও দক্ষতা</h3>
                <p className="text-xs text-[#9CC0B1] mt-1">{activeProvider.entityKind === 'shop' ? 'দোকান / প্রতিষ্ঠান' : 'ব্যক্তি / কর্মী'}</p>
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-[#C7DFD4] leading-relaxed">{provider.bioBn}</p>
              {provider.skills.length > 0 && (
                <div className="text-xs text-[#6EE7B7] pt-1">
                  দক্ষতা: {provider.skills.join(' · ')}
                </div>
              )}
            </div>

            <div className="border-t border-[#1A4234] pt-4 space-y-2 text-xs text-[#BBD6CB]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{provider.addressBn}</span>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#5EEAD4] shrink-0 mt-0.5" />
                <span>সময়সূচি: {provider.openingHours}</span>
              </div>
              <div className="pt-1 font-medium text-[#F1F7F4]">
                মূল্য নীতি: ৳{provider.baseRate} শুরু · {provider.quotationPolicy}
              </div>
              <div className="text-[#9CC0B1]">যাতায়াত নীতি: {provider.travelFeePolicy}</div>
            </div>

            {provider.branches && provider.branches.length > 0 && (
              <div className="border-t border-[#1A4234] pt-4 space-y-2">
                <h4 className="text-xs font-bold text-[#F1F7F4]">শাখাসমূহ</h4>
                {provider.branches.map((br) => (
                  <div key={br.id} className="text-xs text-[#BBD6CB] bg-[#081D16] p-2.5 rounded-lg border border-[#1B4636]">
                    <div className="font-semibold text-[#F1F7F4]">{br.name}</div>
                    <div>{br.address}</div>
                    <div className="text-[#8BB3A3]">{br.openingHours}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-[#1A4234] pt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[#F1F7F4]">
                  গ্রাহক রিভিউ ও রেটিং ({activeProvider.reviewCount})
                </h4>
                {activeProvider.reviewCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 font-mono-tabular">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {activeProvider.ratingAvg} / ৫
                  </span>
                )}
              </div>

              {/* Rating Summary & Star Breakdown */}
              <div className="bg-[#081D16] border border-[#1B4636] rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-2xl font-extrabold text-[#F1F7F4] font-mono-tabular">
                      {activeProvider.reviewCount > 0 ? activeProvider.ratingAvg.toFixed(1) : '০.০'}
                    </div>
                    <StarRatingDisplay rating={activeProvider.ratingAvg} size="sm" />
                    <div className="text-[11px] text-[#8BB3A3] mt-0.5">
                      {activeProvider.reviewCount}টি যাচাইকৃত রিভিউ · {activeProvider.completedJobs}টি সম্পন্ন কাজ
                    </div>
                  </div>
                  <div className="flex-1 max-w-[160px] space-y-1">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = ratingDistribution[star] || 0;
                      const pct =
                        activeProvider.reviewCount > 0
                          ? Math.round((count / activeProvider.reviewCount) * 100)
                          : 0;
                      return (
                        <div key={star} className="flex items-center gap-1.5 text-[10px] text-[#9CC0B1]">
                          <span className="w-3 font-mono-tabular">{star}★</span>
                          <div className="flex-1 h-1.5 bg-[#123327] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-400 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-4 text-right font-mono-tabular">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Direct Review Form on Provider Profile (for completed bookings) */}
              {reviewFeedback && (
                <div className="p-2.5 text-xs font-medium text-emerald-200 bg-emerald-950/80 border border-emerald-500/40 rounded-lg">
                  {reviewFeedback}
                </div>
              )}
              {eligibleCompletedBookings.length > 0 ? (
                <form
                  onSubmit={handleProfileReviewSubmit}
                  className="bg-[#081D16] border border-[#C25A27]/60 rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>সম্পন্ন কাজের রিভিউ ও স্টার রেটিং দিন</span>
                  </div>
                  {eligibleCompletedBookings.length > 1 && (
                    <select
                      aria-label="বুকিং নির্বাচন করুন"
                      value={chosenReviewBookingId}
                      onChange={(e) => setReviewBookingId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4]"
                    >
                      {eligibleCompletedBookings.map((b) => (
                        <option key={b.id} value={b.id}>
                          বুকিং #{b.id} ({b.scheduledDate})
                        </option>
                      ))}
                    </select>
                  )}
                  <StarRatingInput value={reviewRating} onChange={setReviewRating} size="sm" />
                  {reviewError && (
                    <div className="p-2 text-[11px] font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg">
                      {reviewError}
                    </div>
                  )}
                  <textarea
                    rows={2}
                    required
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="সেবার মান, আচরণ ও কাজের অভিজ্ঞতা সম্পর্কে লিখুন..."
                    className="w-full px-3 py-2 text-xs bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                  />
                  <button
                    type="submit"
                    disabled={reviewSubmitting}
                    className="w-full py-2 text-xs font-bold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-lg transition-colors disabled:opacity-60"
                  >
                    {reviewSubmitting ? 'প্রকাশ হচ্ছে...' : 'প্রোফাইলে রিভিউ প্রকাশ করুন'}
                  </button>
                </form>
              ) : !reviewFeedback && hasAnyCompletedBookingForProvider ? (
                <div className="p-2.5 text-[11px] text-[#6EE7B7] bg-[#081D16] border border-[#1E4A3A] rounded-lg">
                  আপনার সম্পন্ন হওয়া বুকিংয়ের যাচাইকৃত রিভিউ ইতোমধ্যে যুক্ত হয়েছে ✓
                </div>
              ) : (
                <div className="p-2.5 text-[11px] text-[#9CC0B1] bg-[#081D16] border border-[#1B4636] rounded-lg">
                  কোনো বুকিং &ldquo;কাজ সম্পন্ন (Completed)&rdquo; হলে আপনি এখানে স্টার রেটিং ও মন্তব্য দিতে পারবেন।
                </div>
              )}

              {/* Approved Customer Reviews List */}
              {reviews.length === 0 ? (
                <p className="text-xs text-[#8BB3A3]">এখনো কোনো যাচাইকৃত রিভিউ জমা হয়নি।</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="text-xs bg-[#081D16] p-3 rounded-lg border border-[#1B4636] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-[#F1F7F4] truncate">{rev.customerName}</span>
                          <span className="text-[10px] text-[#6EE7B7] shrink-0">✓ যাচাইকৃত</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <StarRatingDisplay rating={rev.rating} size="xs" />
                          <span className="text-amber-400 font-bold tabular-nums">{rev.rating}</span>
                        </div>
                      </div>
                      <p className="text-[#BBD6CB] leading-relaxed">{rev.comment}</p>
                      <div className="text-[10px] text-[#789D8D] font-mono-tabular">
                        {new Date(rev.createdAt).toLocaleDateString('bn-BD')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Booking Request Form */}
          <div className="lg:col-span-3 bg-[#081D16] border border-[#1C4837] rounded-xl p-5">
            <h3 className="text-base font-bold text-[#F1F7F4] mb-1">সার্ভিস বুকিং অনুরোধ পাঠান</h3>
            <p className="text-xs text-[#9CC0B1] mb-4">
              কাজের বিবরণ পাঠালে প্রোভাইডার শ্রম, মালামাল ও যাতায়াত খরচসহ আলাদা কোটেশন পাঠাবেন। আপনার অনুমোদন ছাড়া চূড়ান্ত বিল হবে না।
            </p>

            {error && (
              <div className="mb-4 p-3 text-xs font-medium text-rose-200 bg-rose-950/70 border border-rose-500/40 rounded-lg">
                {error}
              </div>
            )}

            <form onSubmit={handleBook} className="space-y-4">
              {providerCats.length > 1 && (
                <div>
                  <label htmlFor="bk-category" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                    সেবার ক্যাটাগরি
                  </label>
                  <select
                    id="bk-category"
                    value={selectedCatId}
                    onChange={(e) => setSelectedCatId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4]"
                  >
                    {providerCats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameBn} ({c.nameEn})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Service Location Mode Selection */}
              <div>
                <span className="block text-xs font-semibold text-[#C7DFD4] mb-1.5">
                  কোথায় সেবা নিতে চান? (বাধ্যতামূলক)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canHome}
                    onClick={() => setServiceMode('home')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      serviceMode === 'home' && canHome
                        ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
                        : 'bg-[#0D261D] text-[#C7DFD4] border-[#235643]'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Home className="w-4 h-4" />
                      <span>বাসায় এসে কাজ করবে</span>
                    </div>
                    <div className="text-[11px] opacity-85 mt-1 tabular-nums">
                      সম্ভাব্য যাতায়াত: ৳{provider.travelFeeBase}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={!canShop}
                    onClick={() => setServiceMode('shop')}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      serviceMode === 'shop' && canShop
                        ? 'bg-[#7DE0C1] text-[#05241B] border-[#7DE0C1]'
                        : 'bg-[#0D261D] text-[#C7DFD4] border-[#235643]'
                    } disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Store className="w-4 h-4" />
                      <span>দোকানে গিয়ে করাব</span>
                    </div>
                    <div className="text-[11px] opacity-85 mt-1">যাতায়াত ফি ৳০</div>
                  </button>
                </div>
              </div>

              {serviceMode === 'home' && canHome ? (
                <div className="space-y-3">
                  <div>
                    <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">ঠিকানা (ধাপে ধাপে নির্বাচন)</span>
                    <AddressHierarchySelect
                      selectedLocation={selectedArea}
                      onSelectLocation={setSelectedArea}
                      showVillage={false}
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">পোস্ট অফিস</span>
                    <LocationSearchInput
                      selectedLocation={selectedPostOffice}
                      onSelectLocation={setSelectedPostOffice}
                      locationType="post_office"
                      placeholder="পোস্ট অফিস বা পোস্ট কোড খুঁজুন..."
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-[#C7DFD4] mb-1">গ্রাম / মহল্লা</span>
                    <LocationSearchInput
                      selectedLocation={selectedVillage}
                      onSelectLocation={setSelectedVillage}
                      locationType="village"
                      placeholder="গ্রামের নাম খুঁজুন; না পেলে বিস্তারিত ঠিকানায় লিখুন..."
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-village-text" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      তালিকায় না থাকলে গ্রাম / মহল্লার নাম লিখুন
                    </label>
                    <input
                      id="bk-village-text"
                      type="text"
                      value={villageText}
                      onChange={(e) => setVillageText(e.target.value)}
                      placeholder="যেমন: দক্ষিণ হুলাইন"
                      className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-station" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      স্টেশন (যেমন: নয়াহাট)
                    </label>
                    <input
                      id="bk-station"
                      type="text"
                      value={stationName}
                      onChange={(e) => setStationName(e.target.value)}
                      placeholder="স্টেশনের নাম লিখুন"
                      className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-address" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      বাসা / অফিসের বিস্তারিত ঠিকানা *
                    </label>
                    <input
                      id="bk-address"
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="বাড়ি নং, রোড/এলাকা, থানা বা ইউনিয়ন..."
                      className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-landmark" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                      কাছের পরিচিত স্থান / ল্যান্ডমার্ক (ঐচ্ছিক)
                    </label>
                    <input
                      id="bk-landmark"
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="যেমন: মসজিদ বা স্কুলের পাশে"
                      className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {provider.branches && provider.branches.length > 0 ? (
                    <div>
                      <label htmlFor="bk-branch" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                        দোকানের শাখা নির্বাচন করুন
                      </label>
                      <select
                        id="bk-branch"
                        value={selectedBranchId}
                        onChange={(e) => setSelectedBranchId(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4]"
                      >
                        {provider.branches.map((br) => (
                          <option key={br.id} value={br.id}>
                            {br.name} — {br.address}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="text-xs bg-[#0D261D] border border-[#1E4A3A] p-3 rounded-lg text-[#D6EAE1]">
                      দোকানের ঠিকানা: <strong>{provider.addressBn}</strong> ({provider.openingHours})
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="bk-date" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                    তারিখ
                  </label>
                  <input
                    id="bk-date"
                    type="date"
                    required
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular"
                  />
                </div>
                <div>
                  <label htmlFor="bk-time" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                    সময়
                  </label>
                  <input
                    id="bk-time"
                    type="time"
                    required
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] font-mono-tabular"
                  />
                </div>
              </div>

              {/* Dynamic Category Custom Fields */}
              {activeCat?.customFields && activeCat.customFields.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#1A4234]">
                  <div className="text-xs font-semibold text-[#6EE7B7]">
                    {activeCat.nameBn}-সংক্রান্ত অতিরিক্ত তথ্য
                  </div>
                  {activeCat.customFields.map((cf) => (
                    <div key={cf.id}>
                      {cf.fieldType === 'checkbox' ? (
                        <label className="flex items-center gap-2 text-xs text-[#D6EAE1]">
                          <input
                            type="checkbox"
                            checked={Boolean(customValues[cf.fieldKey])}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [cf.fieldKey]: e.target.checked }))
                            }
                            className="rounded border-[#235643] accent-emerald-400"
                          />
                          <span>{cf.labelBn}</span>
                        </label>
                      ) : cf.fieldType === 'dropdown' ? (
                        <div>
                          <label className="block text-xs font-medium text-[#C7DFD4] mb-1">
                            {cf.labelBn} {cf.required ? '*' : ''}
                          </label>
                          <select
                            required={cf.required}
                            value={String(customValues[cf.fieldKey] || '')}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [cf.fieldKey]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4]"
                          >
                            <option value="">নির্বাচন করুন...</option>
                            {(cf.options || []).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-medium text-[#C7DFD4] mb-1">
                            {cf.labelBn} {cf.required ? '*' : ''}
                          </label>
                          <input
                            type={cf.fieldType === 'number' ? 'number' : 'text'}
                            required={cf.required}
                            value={String(customValues[cf.fieldKey] || '')}
                            onChange={(e) =>
                              setCustomValues((prev) => ({ ...prev, [cf.fieldKey]: e.target.value }))
                            }
                            className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4]"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label htmlFor="bk-desc" className="block text-xs font-semibold text-[#C7DFD4] mb-1">
                  সমস্যা বা কাজের বিস্তারিত বিবরণ *
                </label>
                <textarea
                  id="bk-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="কী কাজ করাতে চান তা সংক্ষেপে লিখুন..."
                  className="w-full px-3 py-2 text-sm bg-[#0D261D] border border-[#235643] rounded-lg text-[#F1F7F4] placeholder:text-[#789D8D]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors disabled:opacity-60"
              >
                {currentUser
                  ? submitting
                    ? 'বুকিং পাঠানো হচ্ছে...'
                    : 'বুকিং ও কোটেশন অনুরোধ পাঠান'
                  : 'বুকিং করতে লগইন করুন'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
