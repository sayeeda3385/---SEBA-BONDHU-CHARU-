import { useState } from 'react';
import { CategoryIcon } from './CategoryIcon';

interface CategoryImageProps {
  src?: string | null;
  alt: string;
  icon: string;
  className?: string;
}

export function CategoryImage({
  src,
  alt,
  icon,
  className = 'w-full h-full',
}: CategoryImageProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const imageSrc = typeof src === 'string' ? src.trim() : '';

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#164B38] via-[#103525] to-[#0A241A] ${className}`}
      role="img"
      aria-label={alt}
    >
      {imageSrc && !imageFailed ? (
        <img
          src={imageSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-[#79DDB9]">
          <CategoryIcon icon={icon} className="w-8 h-8" />
        </div>
      )}
    </div>
  );
}
