import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { ForbiddenError, NotFoundError } from '../../shared/errors/index.js';
import { displayName } from '../../shared/utils/display-name.js';
import { FeatureFlagService } from '../feature-flags/feature-flag.service.js';
import { CreateGroupInput, CreateGroupThreadInput, CreatePostInput } from './community.schema.js';

const author = {
  select: { id: true, firstName: true, lastName: true, isDemo: true, avatarUrl: true, reputationTitle: true },
} as const;

const postInclude = {
  author,
  votes: { select: { userId: true } },
  replies: { include: { author }, orderBy: { createdAt: 'asc' as const } },
} satisfies Prisma.CommunityPostInclude;

const groupInclude = {
  creator: author,
  members: { select: { userId: true } },
  posts: { include: postInclude, orderBy: { createdAt: 'desc' as const }, take: 50 },
} satisfies Prisma.InterestGroupInclude;

type Post = Prisma.CommunityPostGetPayload<{ include: typeof postInclude }>;
type Group = Prisma.InterestGroupGetPayload<{ include: typeof groupInclude }>;

const serializeReply = (r: Post['replies'][number]) => ({
  id: r.id,
  authorId: r.authorId,
  author: displayName(r.author),
  reputationTitle: r.author.reputationTitle,
  content: r.content,
  createdAt: r.createdAt,
});

const serializePost = (p: Post, viewerId: string) => ({
  id: p.id,
  authorId: p.authorId,
  author: displayName(p.author),
  avatar: p.author.avatarUrl,
  reputationTitle: p.author.reputationTitle,
  topic: p.topic,
  title: p.title,
  excerpt: p.content, // Name used by feed posts
  content: p.content, // Name used by group threads
  replies: p.replies.length,
  helped: p.votes.length,
  isHelpfulByMe: p.votes.some((v) => v.userId === viewerId),
  isAuthor: p.authorId === viewerId,
  isDemo: p.isDemo,
  replyList: p.replies.map(serializeReply),
  createdAt: p.createdAt,
});

const serializeGroup = (g: Group, viewerId: string) => ({
  id: g.id,
  name: g.name,
  topic: g.topic,
  description: g.description,
  createdBy: g.creator ? displayName(g.creator) : 'ONE',
  memberCount: g.members.length,
  isJoined: g.members.some((m) => m.userId === viewerId),
  isDemo: g.isDemo,
  threadsCount: g.posts.length,
  threads: g.posts.map((p) => serializePost(p, viewerId)),
  createdAt: g.createdAt,
});

const containing = (search?: string) =>
  search?.trim() ? { contains: search.trim(), mode: 'insensitive' as const } : undefined;

/** Feed posts and group threads. Both are posts; a thread simply belongs to a group. */
export class DiscussionService {
  static async listPosts(viewerId: string, topic?: string, search?: string) {
    const text = containing(search);
    const rows = await prisma.communityPost.findMany({
      where: {
        groupId: null,
        topic: topic && topic !== 'All' ? topic : undefined,
        OR: text && [{ title: text }, { content: text }],
      },
      include: postInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((p) => serializePost(p, viewerId));
  }

  static async createPost(userId: string, input: CreatePostInput) {
    const post = await this.savePost(userId, { topic: input.topic, title: input.title, content: input.excerpt });
    return serializePost(post, userId);
  }

  private static async savePost(
    userId: string,
    data: { topic: string; title: string; content: string; groupId?: string }
  ): Promise<Post> {
    await FeatureFlagService.assertEnabled('community.posting');
    return EventBus.transaction(async (tx) => {
      const post = await tx.communityPost.create({ data: { ...data, authorId: userId }, include: postInclude });
      await EventBus.publish(tx, {
        type: 'post.created',
        userId,
        aggregateId: post.id,
        payload: { title: post.title },
      });
      return post;
    });
  }

  /** `groupId` must match, so a thread cannot be reached through the feed or another group. */
  private static async findPost(postId: string, groupId: string | null): Promise<Post> {
    const post = await prisma.communityPost.findFirst({ where: { id: postId, groupId }, include: postInclude });
    if (!post) throw new NotFoundError(groupId ? 'Thread not found' : 'Post not found');
    return post;
  }

  static async toggleHelpful(userId: string, postId: string, groupId: string | null = null) {
    const post = await this.findPost(postId, groupId);
    await EventBus.transaction(async (tx) => {
      const removed = await tx.postVote.deleteMany({ where: { postId, userId } });
      if (removed.count > 0) return;
      await tx.postVote.createMany({ data: [{ postId, userId }], skipDuplicates: true });
      if (post.authorId === userId) return;
      await EventBus.publish(tx, {
        type: 'post.helpful',
        userId: post.authorId,
        aggregateId: postId,
        payload: { title: post.title, voterId: userId },
      });
    });
    return serializePost(await this.findPost(postId, groupId), userId);
  }

  static async addReply(userId: string, postId: string, content: string, groupId: string | null = null) {
    await FeatureFlagService.assertEnabled('community.posting');
    const post = await this.findPost(postId, groupId);
    const reply = await EventBus.transaction(async (tx) => {
      const row = await tx.communityReply.create({
        data: { postId, authorId: userId, content },
        include: { author },
      });
      await EventBus.publish(tx, {
        type: 'post.replied',
        userId,
        aggregateId: postId,
        payload: {
          replyId: row.id,
          title: post.title,
          postAuthorId: post.authorId,
          replier: displayName(row.author),
        },
      });
      return row;
    });
    return { post: serializePost(await this.findPost(postId, groupId), userId), reply: serializeReply(reply) };
  }

  static async deletePost(userId: string, postId: string, groupId: string | null = null) {
    const post = await this.findPost(postId, groupId);
    if (post.authorId !== userId) throw new ForbiddenError('You can only delete your own posts');
    await prisma.communityPost.delete({ where: { id: postId } });
    return { id: postId };
  }

  // --- Groups --------------------------------------------------------------

  static async listGroups(viewerId: string, topic?: string, search?: string) {
    const text = containing(search);
    const rows = await prisma.interestGroup.findMany({
      where: {
        topic: topic && topic !== 'All' && topic !== 'Joined' ? topic : undefined,
        members: topic === 'Joined' ? { some: { userId: viewerId } } : undefined,
        OR: text && [{ name: text }, { description: text }],
      },
      include: groupInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((g) => serializeGroup(g, viewerId));
  }

  private static async findGroup(id: string): Promise<Group> {
    const group = await prisma.interestGroup.findUnique({ where: { id }, include: groupInclude });
    if (!group) throw new NotFoundError('Group not found');
    return group;
  }

  private static async viewGroup(id: string, viewerId: string) {
    return serializeGroup(await this.findGroup(id), viewerId);
  }

  static async createGroup(userId: string, input: CreateGroupInput) {
    const { id } = await EventBus.transaction(async (tx) => {
      const row = await tx.interestGroup.create({
        data: { ...input, creatorId: userId, members: { create: { userId } } },
      });
      await EventBus.publish(tx, {
        type: 'group.created',
        userId,
        aggregateId: row.id,
        payload: { name: row.name },
      });
      return row;
    });
    return this.viewGroup(id, userId);
  }

  static async toggleJoinGroup(userId: string, groupId: string) {
    const group = await this.findGroup(groupId);
    await EventBus.transaction(async (tx) => {
      const left = await tx.groupMember.deleteMany({ where: { groupId, userId } });
      if (left.count > 0) return;
      await tx.groupMember.createMany({ data: [{ groupId, userId }], skipDuplicates: true });
      await EventBus.publish(tx, {
        type: 'group.joined',
        userId,
        aggregateId: groupId,
        payload: { name: group.name },
      });
    });
    return this.viewGroup(groupId, userId);
  }

  /** Posting in a group also joins it. */
  static async createThread(userId: string, groupId: string, input: CreateGroupThreadInput) {
    const group = await this.findGroup(groupId);
    const post = await this.savePost(userId, { ...input, topic: group.topic, groupId });
    await prisma.groupMember.createMany({ data: [{ groupId, userId }], skipDuplicates: true });
    return { group: await this.viewGroup(groupId, userId), thread: serializePost(post, userId) };
  }

  static async toggleThreadHelpful(userId: string, groupId: string, threadId: string) {
    const thread = await this.toggleHelpful(userId, threadId, groupId);
    return { group: await this.viewGroup(groupId, userId), thread };
  }

  static async addThreadReply(userId: string, groupId: string, threadId: string, content: string) {
    const { post, reply } = await this.addReply(userId, threadId, content, groupId);
    return { group: await this.viewGroup(groupId, userId), thread: post, reply };
  }

  static async deleteThread(userId: string, groupId: string, threadId: string) {
    await this.deletePost(userId, threadId, groupId);
    return this.viewGroup(groupId, userId);
  }
}
