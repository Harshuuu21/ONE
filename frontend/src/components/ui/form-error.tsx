'use client';

import { useEffect, useRef } from 'react';

/** Says what went wrong in a form, and moves into view so the keyboard cannot hide it. */
export function FormError({ message, className = '' }: { message: string | null; className?: string }) {
  const line = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (message) line.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [message]);

  if (!message) return null;
  return (
    <p ref={line} role="alert" className={`text-sm text-destructive ${className}`}>
      {message}
    </p>
  );
}
