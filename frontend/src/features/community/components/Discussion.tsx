'use client';

import { useState } from 'react';
import { Ellipsis, Heart, Send, Trash2 } from 'lucide-react';
import { ConfirmDelete } from '@/components/ui/confirm-delete';
import { FIELD } from '@/components/ui/controls';
import { useAuth } from '@/hooks/useAuth';
import { timeAgo } from '@/lib/utils/date';
import type { CommunityPost, SafetyTarget } from '../types';
import { MemberAvatar } from './MemberAvatar';

const ICON_BUTTON =
  'flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground';

interface DiscussionProps {
  post: CommunityPost;
  onHelpful: (id: string) => void;
  /** Resolves to whether the reply was posted, so an unsent one stays in the box. */
  onReply: (id: string, content: string) => Promise<boolean>;
  onDelete: (id: string) => void;
  onDeleteReply: (id: string) => void;
  onSafety: (target: SafetyTarget) => void;
  actionLoading: string | null;
}

/** One post with its replies. Used for the feed and for discussions inside circles. */
export function Discussion({ post, onHelpful, onReply, onDelete, onDeleteReply, onSafety, actionLoading }: DiscussionProps) {
  const { user } = useAuth();
  const [draft, setDraft] = useState('');
  /** The post or reply the member is about to delete. */
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const isReplying = actionLoading === `reply_${post.id}`;

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    const content = draft.trim();
    if (content && (await onReply(post.id, content))) setDraft('');
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        <MemberAvatar name={post.author} src={post.avatar} size={40} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{post.author}</p>
          <p className="text-xs text-muted-foreground">
            {timeAgo(post.createdAt)}
            {post.isDemo &&' · Demo'}
          </p>
        </div>
        {post.isAuthor ? (
          <button type="button" onClick={() => setDeletingId(post.id)} aria-label="Delete post" className={ICON_BUTTON}>
            <Trash2 className="size-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSafety({ type: 'POST', id: post.id, author: { id: post.authorId, name: post.author } })}
            aria-label={`Report or block ${post.author}`}
            className={ICON_BUTTON}
          >
            <Ellipsis className="size-4" />
          </button>
        )}
      </div>

      {deletingId === post.id && (
        <div className="mt-3">
          <ConfirmDelete
            question="Delete this post and its replies for good?"
            busy={actionLoading === `delete_${post.id}`}
            onKeep={() => setDeletingId(null)}
            onDelete={() => onDelete(post.id)}
          />
        </div>
      )}

      <h3 className="mt-3 font-serif text-lg font-medium leading-snug">{post.title}</h3>
      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{post.content}</p>

      <button
        type="button"
        onClick={() => onHelpful(post.id)}
        aria-pressed={post.isHelpfulByMe}
        className={`mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
          post.isHelpfulByMe ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border text-muted-foreground'
        }`}
      >
        <Heart className={`size-3.5 ${post.isHelpfulByMe ? 'fill-current' : ''}`} />
        Helpful · {post.helped}
      </button>

      <div className="mt-4 space-y-3 border-t border-border pt-4">
        {post.replyList.map((reply) => deletingId === reply.id ? (
          <ConfirmDelete
            key={reply.id}
            question="Delete your reply for good?"
            busy={actionLoading === `delete_${reply.id}`}
            onKeep={() => setDeletingId(null)}
            onDelete={() => onDeleteReply(reply.id)}
          />
        ) : (
          <div key={reply.id} className="flex gap-2.5">
            <MemberAvatar name={reply.author} size={30} />
            <div className="min-w-0 flex-1 rounded-2xl bg-secondary/60 px-3.5 py-2.5">
              <p className="text-xs">
                <span className="font-semibold">{reply.author}</span>
                <span className="text-muted-foreground"> · {timeAgo(reply.createdAt)}</span>
              </p>
              <p className="mt-0.5 text-sm leading-relaxed">{reply.content}</p>
            </div>
            {reply.authorId === user?.id ? (
              <button type="button" onClick={() => setDeletingId(reply.id)} aria-label="Delete your reply" className={ICON_BUTTON}>
                <Trash2 className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSafety({ type: 'REPLY', id: reply.id, author: { id: reply.authorId, name: reply.author } })}
                aria-label={`Report or block ${reply.author}`}
                className={ICON_BUTTON}
              >
                <Ellipsis className="size-4" />
              </button>
            )}
          </div>
        ))}
        <form onSubmit={send} className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a reply"
            aria-label={`Reply to ${post.title}`}
            maxLength={600}
            className={FIELD}
          />
          <button
            type="submit"
            disabled={!draft.trim() || isReplying}
            aria-label="Send reply"
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-40"
          >
            <Send className="size-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
