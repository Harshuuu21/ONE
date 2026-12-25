'use client';

import { useState } from 'react';
import { chip, FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/controls';
import { FormError } from '@/components/ui/form-error';
import { Sheet } from '@/components/ui/sheet';
import { errorMessage } from '@/services/api';
import type { CommunityState } from '../hooks/useCommunity';
import type { CreatePostPayload } from '../types';

const TOPICS: CreatePostPayload['topic'][] = ['Mindset', 'Goals', 'Community', 'Trips', 'Debt'];

export function CreatePostModal({ community }: { community: CommunityState }) {
  const [topic, setTopic] = useState<CreatePostPayload['topic']>('Goals');
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      await community.createPost({ topic, title: title.trim(), excerpt: excerpt.trim() });
      setTitle('');
      setExcerpt('');
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Sheet
      isOpen={community.isCreatePostOpen}
      onClose={community.closeCreatePost}
      title="Share with everyone"
      subtitle="A lesson, a small win, or a question. Leave out account numbers and balances."
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {TOPICS.map((t) => (
            <button key={t} type="button" onClick={() => setTopic(t)} className={chip(topic === t)}>
              {t}
            </button>
          ))}
        </div>
        <label className="block">
          <span className={LABEL}>Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="How I built a small emergency fund"
            minLength={4}
            maxLength={140}
            required
            className={FIELD}
          />
        </label>
        <label className="block">
          <span className={LABEL}>Your story</span>
          <textarea
            rows={5}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="What worked, and what would you tell someone starting today?"
            minLength={10}
            maxLength={1500}
            required
            className={`${FIELD} resize-none`}
          />
        </label>
        <FormError message={error} />
        <button disabled={community.actionLoading === 'create_post'} className={`${PRIMARY_BUTTON} w-full`}>
          {community.actionLoading === 'create_post' ? 'Posting...' : 'Post'}
        </button>
      </form>
    </Sheet>
  );
}
