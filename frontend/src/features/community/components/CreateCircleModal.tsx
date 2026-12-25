'use client';

import { useState } from 'react';
import { chip, FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { errorMessage } from '@/services/api';
import type { CommunityState } from '../hooks/useCommunity';
import { CIRCLE_TOPICS, type CircleTopic } from '../types';

export function CreateCircleModal({ community }: { community: CommunityState }) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState<CircleTopic>('Everyday saving');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await community.createCircle({ name: name.trim(), topic, description: description.trim() });
      setName('');
      setDescription('');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Sheet
      isOpen={community.isCreateCircleOpen}
      onClose={community.closeCreateCircle}
      title="Start a circle"
      subtitle="Bring together people who care about the same thing."
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <p className={LABEL}>Topic</p>
          <div className="flex flex-wrap gap-2">
            {CIRCLE_TOPICS.map((t) => (
              <button key={t} type="button" onClick={() => setTopic(t)} className={chip(topic === t)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className={LABEL}>Name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="First job, first savings"
            minLength={3}
            maxLength={80}
            required
            className={FIELD}
          />
        </label>
        <label className="block">
          <span className={LABEL}>What will people talk about?</span>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Making a first salary last the month, rent, and small savings."
            minLength={8}
            maxLength={400}
            required
            className={`${FIELD} resize-none`}
          />
        </label>
        <FormError message={error} />
        <button disabled={community.actionLoading === 'create_circle'} className={`${PRIMARY_BUTTON} w-full`}>
          {community.actionLoading === 'create_circle' ? 'Creating...' : 'Create circle'}
        </button>
      </form>
    </Sheet>
  );
}
