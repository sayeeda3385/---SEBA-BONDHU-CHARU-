import { Bookmark, CheckCircle2, Clock, Home, MapPin, Phone, Star, Store } from 'lucide-react';
import type { ProviderProfile, ServiceCategory } from '../lib/types';

interface ProviderCardProps {
  provider: ProviderProfile & { distanceKm?: number | null };
  categories: ServiceCategory[];
  onSelect: (provider: ProviderProfile) => void;
  isSaved?: boolean;
  onToggleSave?: (providerId: string) => void;
}

export function ProviderCard({
  provider,
  categories,
  onSelect,
  isSaved = false,
  onToggleSave,
}: ProviderCardProps) {
  const catNames = categories
    .filter((c) => provider.categoryIds.includes(c.id))
    .map((c) => c.nameBn)
    .slice(0, 2)
    .join(' / ');

  const serviceModeLabel =
    provider.serviceMode === 'home'
      ? 'বাসায় এসে কাজ করবে'
      : provider.serviceMode === 'shop'
        ? 'দোকানে গিয়ে করাব'
        : 'বাসা ও দোকান উভয়ই';

  const initials = provider.displayName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('') || 'সে';

  return (
    <article className="bg-[#0D261D] border border-[#1B4636] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#34D399]/60 transition-colors">
      <div className="space-y-3">
        {/* Top Row: Avatar + Name + Verified + Bookmark */}
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#143D2F] border border-[#24614B] text-[#6EE7B7] flex items-center justify-center text-sm font-bold shrink-0 overflow-hidden">
            {provider.profileImageUrl ? <img src={provider.profileImageUrl} alt={`${provider.displayName} প্রোফাইল ছবি`} className="w-full h-full object-cover" /> : (initials || 'সে')}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="text-base font-bold text-[#F1F7F4] truncate">{provider.displayName}</h3>
                {provider.verificationStatus === 'verified' && (
                  <CheckCircle2
                    className="w-4 h-4 text-[#34D399] shrink-0"
                    aria-label="Verified Provider"
                  />
                )}
              </div>
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(provider.id)}
                  aria-label={isSaved ? `${provider.displayName} সংরক্ষণ সরান` : `${provider.displayName} সংরক্ষণ করুন`}
                  className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                    isSaved
                      ? 'bg-[#9A3D12]/30 border-[#C25A27] text-amber-300'
                      : 'border-[#1E4A3A] text-[#8BB3A3] hover:text-white hover:border-[#34D399]'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
              )}
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-[#2B6B51] bg-[#092219] px-2 py-1 text-[10px] font-mono font-bold tracking-wide text-[#83E6BE]">
              <span className="text-[#8BB3A3] font-sans font-medium">সেবা ID</span>
              <span>{provider.id}</span>
            </div>
            {/* Unboxed metadata with typographic separators */}
            <div className="text-xs text-[#9CC0B1] flex flex-wrap items-center gap-1.5 mt-0.5">
              <span>{provider.entityKind === 'shop' ? 'দোকান / প্রতিষ্ঠান' : 'স্বতন্ত্র কর্মী'}</span>
              <span aria-hidden="true">·</span>
              <span>{catNames || 'স্থানীয় সেবা'}</span>
              {provider.verificationStatus === 'verified' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#6EE7B7] font-medium">যাচাইকৃত</span>
                </>
              ) : (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-medium">
                    {provider.source === 'community_submitted' ? 'কমিউনিটি সংযোজিত' : 'পর্যালোচনাধীন'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {provider.entityKind === 'shop' && provider.ownerName && <p className="text-xs text-[#9CC0B1]">মালিক: <span className="font-semibold text-[#E8F3EE]">{provider.ownerName}</span></p>}

        {/* Bio */}
        <p className="text-sm text-[#BBD6CB] line-clamp-2 leading-relaxed">{provider.bioBn}</p>

        {/* Service Mode & Location */}
        <div className="space-y-1.5 text-xs text-[#BBD6CB] pt-2 border-t border-[#183F30]">
          <div className="flex items-center gap-2 font-medium text-[#E8F3EE]">
            {provider.serviceMode === 'shop' ? (
              <Store className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : (
              <Home className="w-3.5 h-3.5 text-[#5EEAD4] shrink-0" />
            )}
            <span>{serviceModeLabel}</span>
            {provider.availableNow && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#6EE7B7]">এখনই পাওয়া যাবে</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 text-[#9CC0B1]">
            <MapPin className="w-3.5 h-3.5 text-[#789D8D] shrink-0" />
            <span className="truncate">{provider.addressBn}</span>
            {provider.distanceKm !== null && provider.distanceKm !== undefined && (
              <span className="font-mono-tabular text-[#6EE7B7] shrink-0">
                · {provider.distanceKm} কিমি
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[#9CC0B1]">
            <Clock className="w-3.5 h-3.5 text-[#789D8D] shrink-0" />
            <span className="truncate">{provider.openingHours}</span>
          </div>
        </div>
      </div>

      {/* Bottom Row: Price, Real Rating & Primary Action */}
      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#183F30]">
        <div>
          <div className="text-sm font-bold text-[#F1F7F4] font-mono-tabular">
            {provider.baseRate > 0 ? `৳${provider.baseRate} থেকে শুরু` : 'মজুরি আলোচনা সাপেক্ষে'}
          </div>
          <div className="text-xs text-[#9CC0B1] flex items-center gap-1 mt-0.5 tabular-nums">
            {provider.reviewCount > 0 ? (
              <>
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                <span className="font-semibold text-[#F1F7F4]">{provider.ratingAvg}</span>
                <span>({provider.reviewCount} রিভিউ · {provider.completedJobs} কাজ)</span>
              </>
            ) : (
              <span>নতুন প্রোভাইডার · এখনো রিভিউ নেই</span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 shrink-0">
          {provider.phoneNormalized && (
            <a
              href={`tel:${provider.phoneNormalized}`}
              className="px-3 py-2 text-xs font-semibold text-[#05241B] bg-[#7DE0C1] hover:bg-[#95ECD0] rounded-xl inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              aria-label={`${provider.displayName} কে ফোন করুন`}
            >
              <Phone className="w-3.5 h-3.5" /> সরাসরি কল
            </a>
          )}
          <button
            type="button"
            onClick={() => onSelect(provider)}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors whitespace-nowrap"
          >
            প্রোফাইল ও বুকিং
          </button>
        </div>
      </div>
    </article>
  );
}
