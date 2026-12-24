'use client';

import { PRIMARY_BUTTON } from '@/components/ui/controls';
import { Sheet } from '@/components/ui/sheet';
import type { CommunityState } from '../hooks/useCommunity';

export const COMMUNITY_RULES = [
  'Never ask for money, and never send money to someone you met here.',
  'Never share account numbers, card numbers, PINs, passwords or OTPs, yours or anyone else’s.',
  'No share tips, no “guaranteed returns” and no selling.',
  'Be kind. No bullying, hate or sexual content.',
  'Report anything that looks wrong. A moderator reads every report.',
];

export function RulesSheet({ community }: { community: CommunityState }) {
  const isSaving = community.actionLoading === 'rules';
  return (
    <Sheet
      isOpen={community.isRulesOpen}
      onClose={community.closeRules}
      title="Before you post"
      subtitle="Circles stay useful when everyone keeps to these rules."
      footer={
        <button type="button" onClick={community.acceptRules} disabled={isSaving} className={`${PRIMARY_BUTTON} w-full`}>
          {isSaving ? 'Saving...' : 'I agree to the rules'}
        </button>
      }
    >
      <ol className="space-y-3">
        {COMMUNITY_RULES.map((rule, i) => (
          <li key={rule} className="flex gap-3 text-sm leading-relaxed">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
              {i + 1}
            </span>
            {rule}
          </li>
        ))}
      </ol>
    </Sheet>
  );
}
