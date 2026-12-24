'use client';

import { useState } from 'react';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { useResource } from '@/hooks/useResource';
import { timeAgo } from '@/lib/utils/date';
import { errorMessage } from '@/services/api';
import { SafetyService } from '../services/community.service';
import { REPORT_REASONS } from '../types';

/** Reports waiting for a decision. The server shows it to admins only. */
export function ModerationQueue() {
  const queue = useResource('moderation', SafetyService.getQueue);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resolve = async (reportId: string, action: 'REMOVE' | 'DISMISS') => {
    setBusy(reportId);
    setError(null);
    try {
      queue.setData(await SafetyService.resolve(reportId, action));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const problem = error ?? queue.error;
  return (
    <div className="space-y-3">
      {problem && <p className="text-sm text-destructive">{problem}</p>}
      {queue.data?.length === 0 && (
        <p className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No reports are waiting.
        </p>
      )}
      {queue.data?.map((item) => (
        <article key={item.reportId} className="rounded-3xl border border-border bg-card p-5">
          <p className="text-xs text-muted-foreground">
            {item.targetType.toLowerCase()} by {item.author ?? 'a deleted member'} · {item.count}{' '}
            {item.count === 1 ? 'report' : 'reports'} · {timeAgo(item.firstReportedAt)}
            {item.isHidden &&' · hidden until reviewed'}
          </p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{item.text}</p>
          <p className="mt-2 text-sm font-medium">{item.reasons.map((r) => REPORT_REASONS[r]).join(',')}</p>
          {item.details.map((detail, i) => (
            <p key={i} className="mt-1 text-sm text-muted-foreground">
              “{detail}”
            </p>
          ))}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={busy === item.reportId}
              onClick={() => resolve(item.reportId, 'REMOVE')}
              className={`${PRIMARY_BUTTON} bg-destructive`}
            >
              {item.targetType === 'MEMBER' ? 'Stop them posting' : 'Remove'}
            </button>
            <button
              type="button"
              disabled={busy === item.reportId}
              onClick={() => resolve(item.reportId, 'DISMISS')}
              className={SECONDARY_BUTTON}
            >
              Keep it
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
