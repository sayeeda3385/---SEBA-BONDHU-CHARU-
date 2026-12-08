import { Bookmark, CheckCircle2, Clock, Home, MapPin, MessageCircle, Phone, Star, Store } from 'lucide-react';
import type { ProviderProfile, ServiceCategory } from '../lib/types';

interface ProviderCardProps {
  provider: ProviderProfile & { distanceKm?: number | null };
  categories: ServiceCategory[];
  onSelect: (provider: ProviderProfile) => void;
  isSelected?: boolean;
  isSaved?: boolean;
  onToggleSave?: (providerId: string) => void;
  canContact?: boolean;
}

export function ProviderCard({
  provider,
  categories,
  onSelect,
  isSelected = false,
  isSaved = false,
  onToggleSave,
  canContact = false,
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

  const contactNumber = provider.phoneNormalized.replace(/[^\d+]/g, '');
  const whatsappNumber = contactNumber.replace(/\D/g, '');

  const initials = provider.displayName
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('');

  return (
    <article className={`bg-[#0D261D] border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${isSelected ? 'border-amber-400 ring-2 ring-amber-400/30' : 'border-[#1B4636] hover:border-[#34D399]/60'}`}>
      <div className="space-y-3">
        {/* Top Row: Avatar + Name + Verified + Bookmark */}
        <div className="flex items-start gap-3.5">
          <div className="relative w-12 h-12 rounded-xl bg-[#143D2F] border border-[#24614B] text-[#6EE7B7] flex items-center justify-center text-sm font-bold shrink-0 overflow-hidden">
            <span aria-hidden="true">{initials || 'সে'}</span>
            {provider.profileImageUrl && (
              <img
                src={provider.profileImageUrl}
                alt={`${provider.displayName} প্রোফাইল ছবি`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={(event) => { event.currentTarget.style.display = 'none'; }}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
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
            {/* Unboxed metadata with typographic separators */}
            <div className="text-xs text-[#9CC0B1] flex flex-wrap items-center gap-1.5 mt-0.5">
              <span>{provider.entityKind === 'shop' ? 'দোকান / প্রতিষ্ঠান' : 'স্বতন্ত্র কর্মী'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[10px] text-[#6EE7B7]" title="স্থায়ী Profile ID">ID: {provider.id}</span>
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

          </div>
          <div className="flex items-center gap-2 text-[#9CC0B1]">
            <Clock className="w-3.5 h-3.5 text-[#789D8D] shrink-0" />
            <span className="truncate">{provider.openingHours}</span>
          </div>
          {provider.distanceKm !== undefined && (
            <div className="flex items-center gap-2 text-xs text-[#6EE7B7]">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>{provider.distanceKm === null ? 'রাস্তার দূরত্ব পাওয়া যায়নি' : `রাস্তা দিয়ে প্রায় ${provider.distanceKm} কিমি`}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Price, Real Rating & Primary Action */}
      <div className="pt-3 border-t border-[#183F30] space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#F1F7F4] font-mono-tabular">
              ৳{provider.baseRate} থেকে শুরু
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
          <button
            type="button"
            onClick={() => onSelect(provider)}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#9A3D12] hover:bg-[#B44B18] rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            প্রোফাইল ও বুকিং
          </button>
        </div>
        {contactNumber && (
          <div className="grid grid-cols-2 gap-2">
            {canContact ? (
              <>
                <a href={`tel:${contactNumber}`} aria-label={`${provider.displayName} কে কল করুন`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14532D] hover:bg-[#166534] border border-[#22C55E]/40 px-3 py-2.5 text-xs font-semibold text-white transition-colors">
                  <Phone className="w-4 h-4" /> কল করুন
                </a>
                <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer" aria-label={`${provider.displayName} কে WhatsApp করুন`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#075E54] hover:bg-[#087F6E] border border-[#25D366]/40 px-3 py-2.5 text-xs font-semibold text-white transition-colors">
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </a>
              </>
            ) : (
              <>
                <button type="button" disabled title="বুকিং গ্রহণের পর যোগাযোগ চালু হবে" className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#315447] bg-[#102B21] px-3 py-2.5 text-xs font-semibold text-[#8EAA9E] opacity-80 cursor-not-allowed">
                  <Phone className="w-4 h-4" /> বুকিংয়ের পর কল
                </button>
                <button type="button" disabled title="বুকিং গ্রহণের পর যোগাযোগ চালু হবে" className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#315447] bg-[#102B21] px-3 py-2.5 text-xs font-semibold text-[#8EAA9E] opacity-80 cursor-not-allowed">
                  <MessageCircle className="w-4 h-4" /> বুকিংয়ের পর WhatsApp
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
