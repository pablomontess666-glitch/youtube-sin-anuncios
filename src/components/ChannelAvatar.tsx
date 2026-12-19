import { useState } from 'react';
import { getAvatarColor, getChannelInitials } from '../utils/youtube';

interface ChannelAvatarProps {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-6 h-6 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
};

export function ChannelAvatar({ name, src, size = 'md' }: ChannelAvatarProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASS[size]} rounded-full object-cover shrink-0 bg-neutral-200 dark:bg-neutral-800`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{ backgroundColor: getAvatarColor(name || 'YT') }}
      className={`${SIZE_CLASS[size]} rounded-full shrink-0 flex items-center justify-center font-display font-semibold text-white select-none`}
    >
      {getChannelInitials(name)}
    </div>
  );
}
