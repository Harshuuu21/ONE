'use client';

import Link from 'next/link';
import { ChevronRight, Radio, TriangleAlert } from 'lucide-react';
import { timeAgo } from '@/lib/utils/date';
import { useTracking } from '../hooks/useTracking';

/** One line that says whether payments are being found, and what still needs the member. */
export function TrackingBanner() {
  const { status, phone, isWorking } = useTracking();
  if (!status) return null;

  const review = status.needsReview.length;
  const isOffHere = phone !== null && !isWorking;
  const hasPhone = status.devices.length > 0;
  const isProblem = review > 0 || isOffHere || !hasPhone;

  const text =
    review > 0
      ? `${review} foreign ${review === 1 ? 'payment needs' : 'payments need'} a rupee amount`
      : isOffHere
        ? 'Tracking is off on this phone. Tap to turn it on'
        : !hasPhone
          ? 'Get the Android app to track payments by themselves'
          : status.lastAlertAt
            ? `Tracking is on. Last payment found ${timeAgo(status.lastAlertAt).toLowerCase()}`
            : 'Tracking is on. Your next payment will appear here';
  const Icon = isProblem ? TriangleAlert : Radio;

  return (
    <Link
      href="/tracking"
      className={`mb-4 flex min-h-12 items-center gap-3 rounded-2xl border px-4 py-2.5 text-sm transition-colors hover:border-primary/40 ${
        isProblem ? 'border-gold/50 bg-gold/10' : 'border-border bg-card text-muted-foreground'
      }`}
    >
      <Icon className={`size-4 shrink-0 ${isProblem ? 'text-warning' : 'text-primary'}`} />
      <span className="flex-1">{text}</span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
