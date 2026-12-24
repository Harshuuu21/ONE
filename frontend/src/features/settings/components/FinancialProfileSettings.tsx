'use client';

import { useState } from 'react';
import { FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/controls';
import { FinancialIdentityApi } from '@/features/onboarding/services/financialIdentityApi';
import type { FinancialProfile, OccupationType } from '@/features/onboarding/types';
import { useResource } from '@/hooks/useResource';
import { errorMessage } from '@/services/api';

const OCCUPATIONS: Record<OccupationType, string> = {
  WORKING_PROFESSIONAL: 'Working',
  STUDENT: 'Student',
  FREELANCER: 'Freelancer',
  BUSINESS_OWNER: 'Business owner',
  ENTREPRENEUR: 'Founder',
  HOMEMAKER: 'Homemaker',
  RETIRED: 'Retired',
  OTHER: 'Something else',
};
const INCOME_RANGES = ['0-25000', '25000-50000', '50000-100000', '100000-200000', '200000-500000'];
const rangeLabel = (range: string) =>
  range
    .split('-')
    .map((n) => `₹${Number(n).toLocaleString('en-IN')}`)
    .join(' to ');

export function FinancialProfileSettings() {
  const { data, error } = useResource('financial-profile', FinancialIdentityApi.getProfile);
  if (!data) return <p className="text-sm text-muted-foreground">{error ?? 'Loading...'}</p>;
  return <ProfileForm profile={data} />;
}

function ProfileForm({ profile }: { profile: FinancialProfile }) {
  const [occupation, setOccupation] = useState<OccupationType>(profile.occupation || 'WORKING_PROFESSIONAL');
  const [details, setDetails] = useState(profile.occupationDetails ?? '');
  const [range, setRange] = useState(profile.monthlyIncomeRange ?? '');
  const [interests, setInterests] = useState((profile.interests ?? []).join(', '));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await FinancialIdentityApi.updateProfile({
        occupation,
        occupationDetails: details.trim(),
        monthlyIncomeRange: range,
        interests: interests
          .split(',')
          .map((i) => i.trim())
          .filter(Boolean),
      });
      setMessage({ text: 'Saved.', isError: false });
    } catch (err) {
      setMessage({ text: errorMessage(err), isError: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 rounded-3xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">All of this is optional. It makes suggestions fit you better.</p>
      <label className="block">
        <span className={LABEL}>What do you do?</span>
        <select value={occupation} onChange={(e) => setOccupation(e.target.value as OccupationType)} className={FIELD}>
          {Object.entries(OCCUPATIONS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={LABEL}>More about it</span>
        <input
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Teacher, B.Tech student, tailor"
          maxLength={120}
          className={FIELD}
        />
      </label>
      <label className="block">
        <span className={LABEL}>Money coming in each month</span>
        <select value={range} onChange={(e) => setRange(e.target.value)} className={FIELD}>
          <option value="">Rather not say</option>
          {[...new Set([range, ...INCOME_RANGES])].filter(Boolean).map((r) => (
            <option key={r} value={r}>
              {/^\d+-\d+$/.test(r) ? rangeLabel(r) : r}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={LABEL}>Interests, separated by commas</span>
        <input
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
          placeholder="Travel, first home, clearing debt"
          maxLength={200}
          className={FIELD}
        />
      </label>
      <button disabled={saving} className={PRIMARY_BUTTON}>
        {saving ? 'Saving...' : 'Save'}
      </button>
      {message && (
        <p role="status" className={`text-sm ${message.isError ? 'text-destructive' : 'text-primary'}`}>
          {message.text}
        </p>
      )}
    </form>
  );
}
