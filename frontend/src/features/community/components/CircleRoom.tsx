'use client';

import { useState } from 'react';
import { Check, Flag, Plus } from 'lucide-react';
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/controls';
import { Sheet } from '@/components/ui/sheet';
import type { CommunityState } from '../hooks/useCommunity';
import { Discussion } from './Discussion';

/** The discussions inside one circle. */
export function CircleRoom({ community }: { community: CommunityState }) {
  const { selectedCircle: circle, actionLoading } = community;
  return (
    <Sheet
      isOpen={circle !== null}
      onClose={() => community.selectCircle(null)}
      title={circle?.name ?? ''}
      subtitle={circle && `${circle.topic === circle.name ? '' : `${circle.topic} · `}${circle.memberCount} ${circle.memberCount === 1 ? 'member' : 'members'}`}
      isTall
    >
      {circle && (
        <div key={circle.id} className="space-y-5">
          <p className="text-sm leading-relaxed text-muted-foreground">{circle.description}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={actionLoading === `join_${circle.id}`}
              onClick={() => community.toggleJoin(circle.id)}
              className={circle.isJoined ? SECONDARY_BUTTON : PRIMARY_BUTTON}
            >
              {circle.isJoined ? <Check className="size-4" /> : <Plus className="size-4" />}
              {circle.isJoined ? 'Joined' : 'Join circle'}
            </button>
            {!circle.isCreator && (
              <button
                type="button"
                onClick={() => community.setSafetyTarget({ type: 'CIRCLE', id: circle.id })}
                className={SECONDARY_BUTTON}
              >
                <Flag className="size-4" /> Report
              </button>
            )}
          </div>

          <NewThread
            isPosting={actionLoading === `thread_${circle.id}`}
            onPost={(title, content) => community.createThread(circle.id, { title, content })}
          />

          {circle.threads.length === 0 && (
            <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Nobody has asked anything yet. Yours can be the first.
            </p>
          )}
          {circle.threads.map((thread) => (
            <div key={thread.id} className="rounded-3xl border border-border bg-background p-4">
              <Discussion
                post={thread}
                onHelpful={(id) => community.toggleThreadHelpful(circle.id, id)}
                onReply={(id, content) => community.addThreadReply(circle.id, id, content)}
                onDelete={(id) => community.deleteThread(circle.id, id)}
                onDeleteReply={community.deleteReply}
                onSafety={community.setSafetyTarget}
                actionLoading={actionLoading}
              />
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}

function NewThread({
  isPosting,
  onPost,
}: {
  isPosting: boolean;
  onPost: (title: string, content: string) => Promise<boolean>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!(await onPost(title.trim(), content.trim()))) return;
    setTitle('');
    setContent('');
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-border bg-background px-4 text-left text-sm text-muted-foreground hover:border-primary/40"
      >
        <Plus className="size-4 text-primary" /> Ask or share something
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-3xl border border-border bg-background p-4">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title"
        aria-label="Title"
        minLength={3}
        maxLength={140}
        required
        autoFocus
        className={`${FIELD} bg-card`}
      />
      <textarea
        rows={3}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="What do you want to ask or share?"
        aria-label="Message"
        minLength={4}
        maxLength={1500}
        required
        className={`${FIELD} resize-none bg-card`}
      />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setIsOpen(false)} className={SECONDARY_BUTTON}>
          Cancel
        </button>
        <button disabled={isPosting} className={PRIMARY_BUTTON}>
          {isPosting ? 'Posting...' : 'Post'}
        </button>
      </div>
    </form>
  );
}
