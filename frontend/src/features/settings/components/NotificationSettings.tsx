'use client';

import { useState } from 'react';
import { ToggleLeft, ToggleRight } from 'lucide-react';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';
import { NotificationCategory, PreferencesUpdate, SettingsService } from '../services/settings.service';

const CATEGORIES: { id: NotificationCategory; name: string; note: string }[] = [
  { id: 'FINANCE', name: 'Money and banks', note: 'Unusual spending, bills, balances and data sharing' },
  { id: 'GOALS', name: 'Goals', note: 'Milestones and goals falling behind' },
  { id: 'TRIPS', name: 'Trips', note: 'Budgets and funding' },
  { id: 'COMMUNITY', name: 'Community', note: 'Replies, groups and savings circles' },
  { id: 'LENDING', name: 'Lending', note: 'Funding, repayments and due dates' },
];

function Toggle({ name, note, isOn, onChange }: { name: string; note: string; isOn: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4">
      <div>
        <p className="text-sm font-medium">{name}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>
      </div>
      <button type="button" role="switch" aria-checked={isOn} aria-label={name} onClick={onChange} className="text-primary">
        {isOn ? (
          <ToggleRight className="size-8" strokeWidth={1.5} />
        ) : (
          <ToggleLeft className="size-8 text-muted-foreground" strokeWidth={1.5} />
        )}
      </button>
    </div>
  );
}

/** Which notifications to create, and what other members and the assistant may use. */
export function NotificationSettings() {
  const { data, setData, loading, error } = useResource('preferences', SettingsService.getPreferences);
  const [saveError, setSaveError] = useState<string | null>(null);

  const save = async (input: PreferencesUpdate) => {
    setSaveError(null);
    try {
      setData(await SettingsService.updatePreferences(input));
    } catch (err) {
      setSaveError(errorMessage(err));
    }
  };

  if (!data) return <p className="text-sm text-muted-foreground">{loading ? 'Loading your preferences...' : error}</p>;
  const { notifications, privacy } = data;

  return (
    <div className="space-y-6">
      {saveError && <p className="text-sm text-destructive">{saveError}</p>}
      <div className="divide-y divide-border rounded-2xl border border-border bg-background">
        {CATEGORIES.map(({ id, name, note }) => (
          <Toggle
            key={id}
            name={name}
            note={note}
            isOn={notifications.categories[id]}
            onChange={() => save({ notifications: { categories: { [id]: !notifications.categories[id] } } })}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Notifications appear inside ONE. Overdue repayments and security alerts are always shown.
      </p>
      <div className="divide-y divide-border rounded-2xl border border-border bg-background">
        <Toggle
          name="Personal answers"
          note="Let the assistant use your figures when it answers"
          isOn={privacy.personalisedAssistant}
          onChange={() => save({ privacy: { personalisedAssistant: !privacy.personalisedAssistant } })}
        />
        <Toggle
          name="Show me on the leaderboard"
          note="Other members can see your name and reputation"
          isOn={privacy.showOnLeaderboard}
          onChange={() => save({ privacy: { showOnLeaderboard: !privacy.showOnLeaderboard } })}
        />
      </div>
    </div>
  );
}
