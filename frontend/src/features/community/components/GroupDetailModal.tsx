'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Users,
  Heart,
  MessageCircle,
  Send,
  Plus,
  Trash2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { MemberAvatar } from './MemberAvatar';
import type { CreateGroupThreadPayload, InterestGroup } from '../types';

interface GroupDetailModalProps {
  group: InterestGroup | null;
  onClose: () => void;
  onToggleJoin: (groupId: string) => Promise<boolean>;
  onCreateThread: (groupId: string, payload: CreateGroupThreadPayload) => Promise<boolean>;
  onToggleThreadHelpful: (groupId: string, threadId: string) => Promise<boolean>;
  onAddThreadReply: (groupId: string, threadId: string, content: string) => Promise<boolean>;
  onDeleteThread: (groupId: string, threadId: string) => Promise<boolean>;
  actionLoading: string | null;
}

function formatRelativeDate(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function GroupDetailModal({
  group,
  onClose,
  onToggleJoin,
  onCreateThread,
  onToggleThreadHelpful,
  onAddThreadReply,
  onDeleteThread,
  actionLoading,
}: GroupDetailModalProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [threadTitle, setThreadTitle] = useState('');
  const [threadContent, setThreadContent] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  if (!group) return null;

  const isPostingThread = actionLoading === `thread_${group.id}`;
  const isTogglingJoin = actionLoading === `join_group_${group.id}`;

  const handleStartThread = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposerError(null);
    if (threadTitle.trim().length < 3) {
      setComposerError('Please enter a subject of at least 3 characters.');
      return;
    }
    if (threadContent.trim().length < 4) {
      setComposerError('Please enter a message of at least 4 characters.');
      return;
    }
    const isPosted = await onCreateThread(group.id, {
      title: threadTitle.trim(),
      content: threadContent.trim(),
    });
    if (!isPosted) return;
    setThreadTitle('');
    setThreadContent('');
    setComposerOpen(false);
  };

  const toggleExpand = (threadId: string) => {
    setExpandedThreads((prev) => ({ ...prev, [threadId]: !prev[threadId] }));
  };

  const handleReplySubmit = async (e: React.FormEvent, threadId: string) => {
    e.preventDefault();
    const content = (replyDrafts[threadId] || '').trim();
    if (!content) return;
    await onAddThreadReply(group.id, threadId, content);
    setReplyDrafts((prev) => ({ ...prev, [threadId]: '' }));
    setExpandedThreads((prev) => ({ ...prev, [threadId]: true }));
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, y: 12, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.95, y: 12, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-accent-foreground">
                  {group.topic}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Users className="size-3.5" /> {group.memberCount} members
                </span>
                <span className="text-xs text-muted-foreground">· Led by {group.createdBy}</span>
              </div>
              <h2 className="mt-1.5 font-serif text-2xl font-medium text-foreground">
                {group.name}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isTogglingJoin}
                onClick={() => onToggleJoin(group.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  group.isJoined
                    ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'bg-primary text-primary-foreground'
                }`}
              >
                {group.isJoined && <CheckCircle2 className="size-3.5" />}
                <span>{group.isJoined ? 'Joined' : 'Join Group'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-secondary"
                aria-label="Close group room"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <p className="text-sm text-muted-foreground leading-relaxed">{group.description}</p>

            {/* Start Thread Bar */}
            {!composerOpen ? (
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="flex w-full items-center justify-between rounded-2xl border border-dashed border-primary/40 bg-primary/5 px-4 py-3 text-sm font-medium text-primary transition-colors hover:border-primary hover:bg-primary/10"
              >
                <span>Start a discussion in {group.name}...</span>
                <Plus className="size-4" />
              </button>
            ) : (
              <form
                onSubmit={handleStartThread}
                className="rounded-2xl border border-border bg-background/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    New Discussion Topic
                  </p>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                </div>
                <input
                  type="text"
                  value={threadTitle}
                  onChange={(e) => setThreadTitle(e.target.value)}
                  placeholder="Topic title (e.g. Best cashback card for dining, Nifty SIP ratio...)"
                  className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  required
                />
                <textarea
                  rows={3}
                  value={threadContent}
                  onChange={(e) => setThreadContent(e.target.value)}
                  placeholder="Share your thoughts, numbers, or questions with the group..."
                  className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm outline-none focus:border-primary resize-none"
                  required
                />
                {composerError && <p className="text-xs text-destructive">{composerError}</p>}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isPostingThread}
                    className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
                  >
                    <Send className="size-3.5" />
                    <span>{isPostingThread ? 'Posting...' : 'Post Discussion'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Threads List */}
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Discussions ({group.threads?.length || 0})
              </p>

              {!group.threads || group.threads.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center">
                  <p className="text-sm font-medium text-foreground">No discussions yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Start the first topic above to kick off the conversation.
                  </p>
                </div>
              ) : (
                group.threads.map((thread) => {
                  const isExpanded =
                    expandedThreads[thread.id] ?? (thread.replyList?.length || 0) > 0;
                  const isReplying = actionLoading === `thread_reply_${thread.id}`;
                  const draft = replyDrafts[thread.id] || '';

                  return (
                    <div
                      key={thread.id}
                      className="rounded-2xl border border-border bg-background/50 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar name={thread.author} src={thread.avatar} size={34} />
                          <div>
                            <p className="text-xs font-semibold text-foreground">{thread.author}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {thread.reputationTitle} · {formatRelativeDate(thread.createdAt)}
                            </p>
                          </div>
                        </div>
                        {thread.isAuthor && (
                          <button
                            type="button"
                            onClick={() => onDeleteThread(group.id, thread.id)}
                            className="rounded-full p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                            aria-label="Delete thread"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>

                      <div>
                        <h4 className="font-serif text-lg font-medium text-foreground leading-snug">
                          {thread.title}
                        </h4>
                        <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                          {thread.content}
                        </p>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => onToggleThreadHelpful(group.id, thread.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                            thread.isHelpfulByMe
                              ? 'bg-primary/15 text-primary'
                              : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          <Heart
                            className={`size-3.5 ${
                              thread.isHelpfulByMe ? 'fill-primary text-primary' : ''
                            }`}
                          />
                          <span>{thread.helped} helpful</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleExpand(thread.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-card border border-border px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <MessageCircle className="size-3.5" />
                          <span>
                            {thread.replies} {thread.replies === 1 ? 'reply' : 'replies'}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="size-3" />
                          ) : (
                            <ChevronDown className="size-3" />
                          )}
                        </button>
                      </div>

                      {/* Replies & Reply Input */}
                      {isExpanded && (
                        <div className="mt-2 space-y-2.5 border-t border-border/70 pt-3">
                          {(thread.replyList || []).map((rep) => (
                            <div
                              key={rep.id}
                              className="rounded-xl border border-border/60 bg-card px-3.5 py-2.5"
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-2">
                                  <MemberAvatar name={rep.author} size={22} />
                                  <span className="font-semibold text-foreground">{rep.author}</span>
                                  <span className="text-muted-foreground">
                                    · {rep.reputationTitle}
                                  </span>
                                </div>
                                <span className="text-muted-foreground">
                                  {formatRelativeDate(rep.createdAt)}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-foreground/90">
                                {rep.content}
                              </p>
                            </div>
                          ))}

                          <form
                            onSubmit={(e) => handleReplySubmit(e, thread.id)}
                            className="flex items-center gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={draft}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [thread.id]: e.target.value,
                                }))
                              }
                              placeholder="Add a comment to this discussion..."
                              disabled={isReplying}
                              className="flex-1 rounded-full border border-border bg-card px-3.5 py-2 text-xs outline-none focus:border-primary"
                            />
                            <button
                              type="submit"
                              disabled={!draft.trim() || isReplying}
                              className="inline-flex items-center gap-1 rounded-full bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-40"
                            >
                              <Send className="size-3" />
                              <span>{isReplying ? '...' : 'Reply'}</span>
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
