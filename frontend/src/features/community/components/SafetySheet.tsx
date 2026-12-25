'use client';

import { useState } from 'react';
import { Ban } from 'lucide-react';
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { errorMessage } from '@/services/api';
import type { CommunityState } from '../hooks/useCommunity';
import { SafetyService } from '../services/community.service';
import { REPORT_REASONS, type ReportReason, type SafetyTarget } from '../types';

const TITLES: Record<SafetyTarget['type'], string> = {
  POST: 'Report this post',
  REPLY: 'Report this reply',
  CIRCLE: 'Report this circle',
  MEMBER: 'Report this member',
};

export function SafetySheet({ community }: { community: CommunityState }) {
  const target = community.safetyTarget;
  const close = () => community.setSafetyTarget(null);
  return (
    <Sheet
      isOpen={target !== null}
      onClose={close}
      title={target ? TITLES[target.type] : ''}
      subtitle="The person will not know who reported them."
    >
      {target && <SafetyForm key={target.id} target={target} community={community} onDone={close} />}
    </Sheet>
  );
}

function SafetyForm({
  target,
  community,
  onDone,
}: {
  target: SafetyTarget;
  community: CommunityState;
  onDone: () => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const act = async (action: () => Promise<unknown>, done: string) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      setMessage(done);
      await community.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (message) {
    return (
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-muted-foreground">{message}</p>
        <button type="button" onClick={onDone} className={`${PRIMARY_BUTTON} w-full`}>
          Done
        </button>
      </div>
    );
  }

  const { author } = target;
  return (
    <div className="space-y-4">
      <fieldset className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
        <legend className="sr-only">Why are you reporting this?</legend>
        {(Object.entries(REPORT_REASONS) as [ReportReason, string][]).map(([key, label]) => (
          <label key={key} className="flex min-h-12 cursor-pointer items-center gap-3 px-4 text-sm hover:bg-secondary/50">
            <input
              type="radio"
              name="reason"
              checked={reason === key}
              onChange={() => setReason(key)}
              className="size-4 accent-primary"
            />
            {label}
          </label>
        ))}
      </fieldset>
      <textarea
        rows={2}
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder="Anything else a moderator should know (optional)"
        aria-label="More details"
        maxLength={500}
        className={`${FIELD} resize-none`}
      />
      <FormError message={error} />
      <button
        type="button"
        disabled={!reason || saving}
        onClick={() =>
          act(
            () => SafetyService.report(target, reason!, details),
            'Thank you. A moderator will look at it. Block the person too if you do not want to see them again.'
          )
        }
        className={`${PRIMARY_BUTTON} w-full`}
      >
        Send report
      </button>
      {author && (
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            act(
              () => SafetyService.block(author.id),
              `You and ${author.name} will no longer see each other here. You can undo this from your community profile.`
            )
          }
          className={`${SECONDARY_BUTTON} w-full text-destructive`}
        >
          <Ban className="size-4" /> Block {author.name}
        </button>
      )}
    </div>
  );
}
