import { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  online?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-16 h-16 text-lg',
  '2xl': 'w-24 h-24 text-2xl',
};

export function Avatar({ src, name, size = 'md', online, className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'P';

  const sizeClass = SIZE_CLASSES[size];

  return (
    <div className={`relative inline-flex shrink-0 ${sizeClass} ${className}`}>
      {src && !failed ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full rounded-full object-cover border border-white/15 bg-[#1E232D]"
        />
      ) : (
        <div
          aria-label={name}
          className="w-full h-full rounded-full flex items-center justify-center font-semibold bg-gradient-to-br from-[#9A5B25]/60 to-[#1E232D] text-[#F8FAFC] border border-[#F59E08]/30"
        >
          {initials}
        </div>
      )}
      {online !== undefined && (
        <span
          aria-label={online ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#12151B] ${
            online ? 'bg-[#22C55E]' : 'bg-[#6B7280]'
          }`}
        />
      )}
    </div>
  );
}
