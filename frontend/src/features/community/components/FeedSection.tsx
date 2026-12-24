'use client';

import { useState } from 'react';
import { Heart, MessageCircle, Plus, Search } from 'lucide-react';
import { chip, CHIP_ROW, FIELD, PRIMARY_BUTTON } from '@/components/ui/controls';
import { timeAgo } from '@/lib/utils/date';
import type { CommunityState } from '../hooks/useCommunity';
import type { CommunityPost, CommunityTopic } from '../types';
import { MemberAvatar } from './MemberAvatar';

const TOPICS: CommunityTopic[] = ['All', 'Mindset', 'Goals', 'Community', 'Trips', 'Debt'];

export function FeedSection({ posts, community }: { posts: CommunityPost[]; community: CommunityState }) {
  const [topic, setTopic] = useState<CommunityTopic>('All');
  const [search, setSearch] = useState('');

  const query = search.trim().toLowerCase();
  const shown = posts.filter(
    (p) =>
      (topic === 'All' || p.topic === topic) &&
      (!query || `${p.title} ${p.content} ${p.author}`.toLowerCase().includes(query))
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search posts"
            aria-label="Search posts"
            className={`${FIELD} rounded-full bg-card pl-11`}
          />
        </div>
        <button type="button" onClick={community.openCreatePost} className={PRIMARY_BUTTON}>
          <Plus className="size-4" /> Post
        </button>
      </div>

      <div className={CHIP_ROW}>
        {TOPICS.map((t) => (
          <button key={t} type="button" onClick={() => setTopic(t)} className={chip(topic === t)}>
            {t}
          </button>
        ))}
      </div>

      {shown.length === 0 && (
        <p className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {posts.length === 0 ? 'No posts yet. Share the first one.' : 'Nothing matches your search.'}
        </p>
      )}

      <ul className="grid grid-cols-1 gap-3">
        {shown.map((post) => (
          <li key={post.id} className="relative rounded-3xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <MemberAvatar name={post.author} src={post.avatar} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{post.author}</p>
                <p className="text-xs text-muted-foreground">
                  {post.topic} · {timeAgo(post.createdAt)}
                  {post.isDemo &&' · Demo'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => community.selectPost(post.id)}
              className="mt-3 block text-left font-serif text-lg font-medium leading-snug after:absolute after:inset-0 after:rounded-3xl"
            >
              {post.title}
            </button>
            <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{post.content}</p>
            <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MessageCircle className="size-4" />
                {post.replies} {post.replies === 1 ? 'reply' : 'replies'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart className={`size-4 ${post.isHelpfulByMe ? 'fill-primary text-primary' : ''}`} />
                {post.helped} helpful
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
