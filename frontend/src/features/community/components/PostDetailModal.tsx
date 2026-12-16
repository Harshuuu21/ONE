'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Heart, MessageCircle, Send, Trash2 } from 'lucide-react';
import { MemberAvatar } from './MemberAvatar';
import type { CommunityPost } from '../types';

interface PostDetailModalProps {
  post: CommunityPost | null;
  onClose: () => void;
  onToggleHelpful: (postId: string) => Promise<boolean>;
  onAddReply: (postId: string, content: string) => Promise<boolean>;
  onDeletePost: (postId: string) => Promise<boolean>;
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

export function PostDetailModal({
  post,
  onClose,
  onToggleHelpful,
  onAddReply,
  onDeletePost,
  actionLoading,
}: PostDetailModalProps) {
  const [replyText, setReplyText] = useState('');
  const repliesEndRef = useRef<HTMLDivElement | null>(null);
  const prevReplyCountRef = useRef<number>(0);

  useEffect(() => {
    const count = post?.replyList?.length || 0;
    if (count > prevReplyCountRef.current && prevReplyCountRef.current > 0) {
      repliesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    prevReplyCountRef.current = count;
  }, [post?.replyList?.length]);

  if (!post) return null;

  const isReplying = actionLoading === `reply_${post.id}`;

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean) return;
    if (await onAddReply(post.id, clean)) setReplyText('');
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
          className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <div className="flex items-center gap-3">
              <MemberAvatar name={post.author} src={post.avatar} size={40} />
              <div>
                <p className="text-sm font-medium text-foreground">{post.author}</p>
                <p className="text-xs text-muted-foreground">
                  {post.reputationTitle} · {formatRelativeDate(post.createdAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                {post.topic}
              </span>
              {post.isAuthor && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeletePost(post.id);
                    onClose();
                  }}
                  className="rounded-full p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                  aria-label="Delete post"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                aria-label="Close modal"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          {/* Story + Replies */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div>
              <h2 className="font-serif text-2xl font-medium leading-snug text-foreground">
                {post.title}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
                {post.excerpt}
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onToggleHelpful(post.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    post.isHelpfulByMe
                      ? 'border-primary/40 bg-primary/15 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Heart className={`size-3.5 ${post.isHelpfulByMe ? 'fill-primary text-primary' : ''}`} />
                  <span>{post.helped} found this helpful</span>
                </button>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MessageCircle className="size-3.5" />
                  <span>{post.replies} {post.replies === 1 ? 'reply' : 'replies'}</span>
                </span>
              </div>
            </div>

            <div className="border-t border-border pt-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Community Replies ({post.replyList?.length || 0})
              </p>
              {!post.replyList || post.replyList.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  No replies yet. Share your perspective below.
                </p>
              ) : (
                <div className="space-y-3">
                  {post.replyList.map((rep) => (
                    <div key={rep.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <MemberAvatar name={rep.author} size={28} />
                          <span className="text-xs font-semibold text-foreground">{rep.author}</span>
                          <span className="text-[11px] text-muted-foreground">· {rep.reputationTitle}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {formatRelativeDate(rep.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-foreground/90 leading-relaxed">{rep.content}</p>
                    </div>
                  ))}
                  <div ref={repliesEndRef} />
                </div>
              )}
            </div>
          </div>

          {/* Reply Composer */}
          <form onSubmit={handleSubmitReply} className="border-t border-border bg-background/60 p-4">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a helpful reply..."
                disabled={isReplying}
                className="flex-1 rounded-full border border-border bg-card px-4 py-2.5 text-sm outline-none focus:border-primary"
                required
              />
              <button
                type="submit"
                disabled={!replyText.trim() || isReplying}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-40"
              >
                <Send className="size-3.5" />
                <span>{isReplying ? 'Posting...' : 'Reply'}</span>
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
