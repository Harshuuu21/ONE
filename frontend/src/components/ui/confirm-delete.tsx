'use client';

import { PRIMARY_BUTTON, SECONDARY_BUTTON } from './controls';

/** Asks once more, right where the delete button was pressed. */
export function ConfirmDelete({
  question,
  busy = false,
  onKeep,
  onDelete,
}: {
  question: string;
  busy?: boolean;
  onKeep: () => void;
  onDelete: () => void;
}) {
  return (
    <div role="alertdialog" aria-label={question} className="rounded-2xl border border-destructive/30 bg-card p-4">
      <p className="text-sm">{question}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onKeep} className={`${SECONDARY_BUTTON} flex-1`}>
          Keep it
        </button>
        <button type="button" onClick={onDelete} disabled={busy} className={`${PRIMARY_BUTTON} flex-1 bg-destructive`}>
          Delete
        </button>
      </div>
    </div>
  );
}
