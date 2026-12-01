'use client';

import Image from 'next/image';

interface MemberAvatarProps {
  name: string;
  src?: string;
  size?: number;
}

export function MemberAvatar({ name, src, size = 40 }: MemberAvatarProps) {
  const initials = name
    .replace(/\(You\)/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  if (src && src.startsWith('/')) {
    return (
      <Image
        src={src}
        alt={name}
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover border border-border/60"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-xs font-semibold text-secondary-foreground"
      style={{ width: size, height: size }}
      aria-label={name}
    >
      {initials || 'O'}
    </div>
  );
}
