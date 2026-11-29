import { Star } from 'lucide-react';
import { useState } from 'react';

interface StarRatingInputProps {
  value: number;
  onChange: (rating: number) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

const STAR_LABELS_BN = ['১ স্টার — খুবই খারাপ', '২ স্টার — মোটামুটি', '৩ স্টার — ভালো', '৪ স্টার — চমৎকার', '৫ স্টার — অসাধারণ'];

export function StarRatingInput({ value, onChange, disabled = false, size = 'md' }: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const activeRating = hovered ?? value;
  const iconCls = size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1" role="group" aria-label="স্টার রেটিং নির্বাচন করুন">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = activeRating >= star;
          return (
            <button
              key={star}
              type="button"
              disabled={disabled}
              aria-label={STAR_LABELS_BN[star - 1]}
              aria-pressed={value === star}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onChange(star)}
              className={`p-1.5 rounded-lg border transition-colors ${
                filled
                  ? 'bg-[#9A3D12]/30 border-[#C25A27] text-amber-400'
                  : 'bg-[#0D261D] border-[#235643] text-[#789D8D] hover:text-amber-300'
              } disabled:opacity-50`}
            >
              <Star className={`${iconCls} ${filled ? 'fill-amber-400 text-amber-400' : ''}`} />
            </button>
          );
        })}
      </div>
      <span className="text-xs font-semibold text-amber-300">{STAR_LABELS_BN[Math.max(0, Math.min(4, activeRating - 1))]}</span>
    </div>
  );
}

export function StarRatingDisplay({ rating, size = 'sm' }: { rating: number; size?: 'xs' | 'sm' | 'md' }) {
  const iconCls = size === 'xs' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const rounded = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${iconCls} ${
            rounded >= star ? 'fill-amber-400 text-amber-400' : 'text-[#2D5E4C]'
          }`}
        />
      ))}
    </span>
  );
}
