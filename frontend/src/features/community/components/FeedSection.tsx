'use client';

import { motion } from 'motion/react';
import { MessageCircle, Heart, Search, Plus, Trash2, ArrowRight } from 'lucide-react';
import { MemberAvatar } from './MemberAvatar';
import type { CommunityPost, CommunityTopic } from '../types';

const TOPICS: CommunityTopic[] = ['All', 'Mindset', 'Goals', 'Community', 'Trips', 'Debt'];

interface FeedSectionProps {
  posts: CommunityPost[];
  topicFilter: CommunityTopic;
  onTopicChange: (topic: CommunityTopic) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectPost: (post: CommunityPost) => void;
  onToggleHelpful: (postId: string) => void;
  onDeletePost: (postId: string) => void;
  onOpenCreate: () => void;
}

export function FeedSection({
  posts,
  topicFilter,
  onTopicChange,
  searchQuery,
  onSearchChange,
  onSelectPost,
  onToggleHelpful,
  onDeletePost,
  onOpenCreate,
}: FeedSectionProps) {
  return (
    <div className="space-y-5">
      {/* Search & Share CTA */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search discussions, authors, or topics..."
            className="w-full rounded-full border border-border bg-card py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-primary"
          />
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-95 shrink-0"
        >
          <Plus className="size-4" />
          <span>Share Story</span>
        </button>
      </div>

      {/* Topic Pills */}
      <div className="flex flex-wrap gap-2">
        {TOPICS.map((t) => {
          const isSelected = topicFilter === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => onTopicChange(t)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                isSelected
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-card text-muted-foreground hover:text-foreground'
              }`}
            >
              {t}
            </button>
          );
        })}
      </div>

      {/* Posts List */}
      {posts.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card/50 p-10 text-center">
          <p className="font-serif text-lg font-medium text-foreground">
            No discussions match this filter
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try clearing your search or share the first story under {topicFilter}.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {topicFilter !== 'All' && (
              <button
                type="button"
                onClick={() => {
                  onTopicChange('All');
                  onSearchChange('');
                }}
                className="rounded-full border border-border px-4 py-2 text-xs font-medium text-foreground hover:bg-secondary"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCreate}
              className="rounded-full bg-primary px-4 py-2 text-xs font-medium text-primary-foreground"
            >
              Share Story
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {posts.map((c, i) => (
            <motion.article
              key={c.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.05, 0.25), duration: 0.35 }}
              onClick={() => onSelectPost(c)}
              className="group cursor-pointer rounded-3xl border border-border bg-card p-6 transition-colors hover:border-primary/40"
            >
              <div className="flex items-center gap-3">
                <MemberAvatar name={c.author} src={c.avatar} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">{c.author}</p>
                  <p className="text-xs text-muted-foreground">{c.reputationTitle}</p>
                </div>
                <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                  {c.topic}
                </span>
                {c.isAuthor && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeletePost(c.id);
                    }}
                    className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                    title="Delete post"
                    aria-label="Delete post"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>

              <h3 className="mt-4 font-serif text-xl font-medium leading-snug tracking-tight text-balance">
                {c.title}
              </h3>
              <p className="mt-2 leading-relaxed text-muted-foreground text-pretty line-clamp-3">
                {c.excerpt}
              </p>

              {c.replyList && c.replyList.length > 0 && (
                <div className="mt-3.5 rounded-2xl border border-border/60 bg-background/60 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-foreground">
                    {c.replyList[c.replyList.length - 1].author}:{' '}
                  </span>
                  <span className="text-muted-foreground line-clamp-1">
                    {c.replyList[c.replyList.length - 1].content}
                  </span>
                </div>
              )}

              <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPost(c);
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                >
                  <MessageCircle className="size-4" />
                  <span>{c.replies} {c.replies === 1 ? 'reply' : 'replies'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleHelpful(c.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    c.isHelpfulByMe
                      ? 'bg-primary/15 text-primary'
                      : 'hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  <Heart className={`size-3.5 ${c.isHelpfulByMe ? 'fill-primary text-primary' : ''}`} />
                  <span>{c.helped} helpful</span>
                </button>

                <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary opacity-80 group-hover:opacity-100 transition-opacity">
                  <span>Read & reply</span>
                  <ArrowRight className="size-3.5" />
                </span>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  );
}
