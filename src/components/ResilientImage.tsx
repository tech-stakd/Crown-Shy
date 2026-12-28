import React, { useState } from 'react';
import { Utensils } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  className?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  title,
  subtitle,
  className = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#18181E] via-[#121216] to-[#1D1812] border border-[#C9A25D]/15">
        <Utensils className="w-6 h-6 text-[#C9A25D]/70 mb-2.5" aria-hidden="true" />
        <p className="font-display text-xl text-[#F4EFE6] text-balance">{title}</p>
        {subtitle && <p className="mt-1 text-xs text-[#B3ACA0]">{subtitle}</p>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
