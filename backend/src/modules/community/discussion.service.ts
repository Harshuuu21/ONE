import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { EventBus } from '../../shared/events/event-bus.js';
import { ForbiddenError, NotFoundError } from '../../shared/errors/index.js';
import { displayName } from '../../shared/utils/display-name.js';
import { FeatureFlagService } from '../feature-flags/feature-flag.service.js';
import { SafetyService } from './safety.service.js';
import { CreateCircleInput, CreateCircleThreadInput, CreatePostInput } from './community.schema.js';

const author = {
  select: {
    id: true, firstName: true, lastName: true, nickname: true, isDemo: true, avatarUrl: true, reputationTitle: true,
  },
} as const;

/** Leaves out hidden content and everyone on the other side of a block. */
const visible = (blocked: string[]) => ({ hiddenAt: null, authorId: { notIn: blocked } });

const postInclude = (blocked: string[]) =>
  ({
    author,
    votes: { select: { userId: true } },
    replies: { where: visible(blocked), include: { author }, orderBy: { createdAt: 'asc' as const } },
  }) satisfies Prisma.CommunityPostInclude;

const circleInclude = (blocked: string[]) =>
  ({
    creator: author,
    members: { select: { userId: true } },
    posts: {
      where: visible(blocked),
      include: postInclude(blocked),
      orderBy: { createdAt: 'desc' as const },
      take: 50,
    },
  }) satisfies Prisma.CircleInclude;

type Post = Prisma.CommunityPostGetPayload<{ include: ReturnType<typeof postInclude> }>;
type Circle = Prisma.CircleGetPayload<{ include: ReturnType<typeof circleInclude> }>;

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
  content: p.content, // Name used by circle threads
  replies: p.replies.length,
  helped: p.votes.length,
  isHelpfulByMe: p.votes.some((v) => v.userId === viewerId),
  isAuthor: p.authorId === viewerId,
  isDemo: p.isDemo,
  replyList: p.replies.map(serializeReply),
  createdAt: p.createdAt,
});

const serializeCircle = (c: Circle, viewerId: string) => ({
  id: c.id,
  name: c.name,
  topic: c.topic,
  description: c.description,
  createdBy: c.creator ? displayName(c.creator) : 'ONE',
  isCreator: c.creatorId === viewerId,
  memberCount: c.members.length,
  isJoined: c.members.some((m) => m.userId === viewerId),
  isDemo: c.isDemo,
  threadsCount: c.posts.length,
  threads: c.posts.map((p) => serializePost(p, viewerId)),
  createdAt: c.createdAt,
});

const containing = (search?: string) =>
  search?.trim() ? { contains: search.trim(), mode: 'insensitive' as const } : undefined;

/** Feed posts and circle threads. Both are posts; a thread simply belongs to a circle. */
export class DiscussionService {
  static async listPosts(viewerId: string, topic?: string, search?: string) {
    const text = containing(search);
    const blocked = await SafetyService.blockedIds(viewerId);
    const rows = await prisma.communityPost.findMany({
      where: {
        ...visible(blocked),
        circleId: null,
        topic: topic && topic !== 'All' ? topic : undefined,
        OR: text && [{ title: text }, { content: text }],
      },
      include: postInclude(blocked),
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
    data: { topic: string; title: string; content: string; circleId?: string }
  ): Promise<Post> {
    await this.assertCanPost(userId);
    return EventBus.transaction(async (tx) => {
      const post = await tx.communityPost.create({ data: { ...data, authorId: userId }, include: postInclude([]) });
      await EventBus.publish(tx, {
        type: 'post.created',
        userId,
        aggregateId: post.id,
        payload: { title: post.title },
      });
      return post;
    });
  }

  private static async assertCanPost(userId: string) {
    await FeatureFlagService.assertEnabled('community.posting');
    await SafetyService.assertCanPost(userId);
  }

  /** `circleId` must match, so a thread cannot be reached through the feed or another circle. */
  private static async findPost(viewerId: string, postId: string, circleId: string | null): Promise<Post> {
    const blocked = await SafetyService.blockedIds(viewerId);
    const post = await prisma.communityPost.findFirst({
      where: { id: postId, circleId, ...visible(blocked) },
      include: postInclude(blocked),
    });
    if (!post) throw new NotFoundError(circleId ? 'Thread not found' : 'Post not found');
    return post;
  }

  static async toggleHelpful(userId: string, postId: string, circleId: string | null = null) {
    const post = await this.findPost(userId, postId, circleId);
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
    return serializePost(await this.findPost(userId, postId, circleId), userId);
  }

  static async addReply(userId: string, postId: string, content: string, circleId: string | null = null) {
    await this.assertCanPost(userId);
    const post = await this.findPost(userId, postId, circleId);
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
    return { post: serializePost(await this.findPost(userId, postId, circleId), userId), reply: serializeReply(reply) };
  }

  static async deletePost(userId: string, postId: string, circleId: string | null = null) {
    const post = await this.findPost(userId, postId, circleId);
    if (post.authorId !== userId) throw new ForbiddenError('You can only delete your own posts');
    await prisma.communityPost.delete({ where: { id: postId } });
    return { id: postId };
  }

  /** Works for replies in the feed and inside circles. */
  static async deleteReply(userId: string, replyId: string) {
    const reply = await prisma.communityReply.findUnique({ where: { id: replyId }, select: { authorId: true } });
    if (!reply) throw new NotFoundError('Reply not found');
    if (reply.authorId !== userId) throw new ForbiddenError('You can only delete your own replies');
    await prisma.communityReply.delete({ where: { id: replyId } });
    return { id: replyId };
  }

  // --- Circles -------------------------------------------------------------

  static async listCircles(viewerId: string, topic?: string, search?: string) {
    const text = containing(search);
    const blocked = await SafetyService.blockedIds(viewerId);
    const rows = await prisma.circle.findMany({
      where: {
        hiddenAt: null,
        OR: [{ creatorId: null }, { creatorId: { notIn: blocked } }],
        topic: topic && topic !== 'All' && topic !== 'Joined' ? topic : undefined,
        members: topic === 'Joined' ? { some: { userId: viewerId } } : undefined,
        AND: text && { OR: [{ name: text }, { description: text }] },
      },
      include: circleInclude(blocked),
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((c) => serializeCircle(c, viewerId));
  }

  private static async findCircle(id: string, viewerId: string): Promise<Circle> {
    const blocked = await SafetyService.blockedIds(viewerId);
    const circle = await prisma.circle.findFirst({ where: { id, hiddenAt: null }, include: circleInclude(blocked) });
    if (!circle) throw new NotFoundError('Circle not found');
    return circle;
  }

  private static async viewCircle(id: string, viewerId: string) {
    return serializeCircle(await this.findCircle(id, viewerId), viewerId);
  }

  static async createCircle(userId: string, input: CreateCircleInput) {
    await this.assertCanPost(userId);
    const { id } = await EventBus.transaction(async (tx) => {
      const row = await tx.circle.create({
        data: { ...input, creatorId: userId, members: { create: { userId } } },
      });
      await EventBus.publish(tx, {
        type: 'circle.created',
        userId,
        aggregateId: row.id,
        payload: { name: row.name },
      });
      return row;
    });
    return this.viewCircle(id, userId);
  }

  static async toggleJoinCircle(userId: string, circleId: string) {
    const circle = await this.findCircle(circleId, userId);
    await EventBus.transaction(async (tx) => {
      const left = await tx.circleMember.deleteMany({ where: { circleId, userId } });
      if (left.count > 0) return;
      await tx.circleMember.createMany({ data: [{ circleId, userId }], skipDuplicates: true });
      await EventBus.publish(tx, {
        type: 'circle.joined',
        userId,
        aggregateId: circleId,
        payload: { name: circle.name },
      });
    });
    return this.viewCircle(circleId, userId);
  }

  /** Posting in a circle also joins it. */
  static async createThread(userId: string, circleId: string, input: CreateCircleThreadInput) {
    const circle = await this.findCircle(circleId, userId);
    const post = await this.savePost(userId, { ...input, topic: circle.topic, circleId });
    await prisma.circleMember.createMany({ data: [{ circleId, userId }], skipDuplicates: true });
    return { circle: await this.viewCircle(circleId, userId), thread: serializePost(post, userId) };
  }

  static async toggleThreadHelpful(userId: string, circleId: string, threadId: string) {
    const thread = await this.toggleHelpful(userId, threadId, circleId);
    return { circle: await this.viewCircle(circleId, userId), thread };
  }

  static async addThreadReply(userId: string, circleId: string, threadId: string, content: string) {
    const { post, reply } = await this.addReply(userId, threadId, content, circleId);
    return { circle: await this.viewCircle(circleId, userId), thread: post, reply };
  }

  static async deleteThread(userId: string, circleId: string, threadId: string) {
    await this.deletePost(userId, threadId, circleId);
    return this.viewCircle(circleId, userId);
  }
}
