'use client';

import { Sheet } from '@/components/ui/sheet';
import type { CommunityState } from '../hooks/useCommunity';
import { Discussion } from './Discussion';

export function PostDetailModal({ community }: { community: CommunityState }) {
  const { selectedPost: post, selectPost } = community;
  return (
    <Sheet isOpen={post !== null} onClose={() => selectPost(null)} title="Post" subtitle={post?.topic} isTall>
      {post && (
        <Discussion
          post={post}
          onHelpful={community.toggleHelpful}
          onReply={community.addReply}
          onDelete={community.deletePost}
          onDeleteReply={community.deleteReply}
          onSafety={community.setSafetyTarget}
          actionLoading={community.actionLoading}
        />
      )}
    </Sheet>
  );
}
