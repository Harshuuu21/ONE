import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { createLogger } from '../../shared/utils/logger.js';
import { num } from '../../shared/utils/money.js';
import { LendingService } from '../lending/lending.service.js';
import { PolicyService } from '../policies/policy.service.js';
import { reputationScore, reputationTitle } from '../reputation/reputation.engine.js';
import { DEMO_CIRCLES, DEMO_LOANS, DEMO_PEERS, DEMO_POSTS, DemoPost } from './demo-community.content.js';

const log = createLogger('demo-community');

const peerId = (key: string) => `demo-peer-${key}`;
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);

/** Simulated members, so the community can be tried in a sandbox with a single real user. */
export class DemoCommunityService {
  /** Adds the demo members and their content once. Existing rows are left alone. */
  static async ensure() {
    const [peer, circle] = await Promise.all([
      prisma.user.findUnique({ where: { id: peerId(DEMO_PEERS[0].key) } }),
      prisma.circle.findFirst({ where: { isDemo: true } }),
    ]);
    if (peer && circle) return;
    await prisma.$transaction(
      async (tx) => {
        if (!peer) {
          await this.addPeers(tx);
          await this.addPosts(tx);
          await this.addLoans(tx);
        }
        await this.addCircles(tx);
      },
      { timeout: 30_000 }
    );
    log.info('Demo community added');
  }

  private static async addPeers(tx: Prisma.TransactionClient) {
    const { config, version } = await PolicyService.get('reputation');
    for (const { key, dimensions, ...person } of DEMO_PEERS) {
      const score = reputationScore(dimensions, config);
      await tx.user.create({
        data: {
          id: peerId(key),
          ...person,
          isDemo: true,
          reputationScore: score,
          reputationTitle: reputationTitle(score),
          reputationProfile: { create: { ...dimensions, score, policyVersion: version } },
        },
      });
    }
  }

  private static savePost(tx: Prisma.TransactionClient, post: DemoPost, index: number, topic: string, circleId?: string) {
    return tx.communityPost.create({
      data: {
        id: post.id,
        authorId: peerId(post.author),
        circleId,
        topic,
        title: post.title,
        content: post.content,
        isDemo: true,
        createdAt: hoursAgo(post.hoursAgo),
        replies: {
          create: post.replies.map((r) => ({
            id: r.id,
            authorId: peerId(r.author),
            content: r.content,
            createdAt: hoursAgo(r.hoursAgo),
          })),
        },
        votes: {
          create: DEMO_PEERS.filter((p) => p.key !== post.author)
            .slice(0, 5 - (index % 4))
            .map((p) => ({ userId: peerId(p.key) })),
        },
      },
    });
  }

  private static async addPosts(tx: Prisma.TransactionClient) {
    for (const [i, post] of DEMO_POSTS.entries()) await this.savePost(tx, post, i, post.topic ?? 'Community');
  }

  private static async addCircles(tx: Prisma.TransactionClient) {
    for (const circle of DEMO_CIRCLES) {
      await tx.circle.create({
        data: {
          id: circle.id,
          name: circle.name,
          topic: circle.topic,
          description: circle.description,
          creatorId: peerId(circle.creator),
          isDemo: true,
          createdAt: hoursAgo(circle.hoursAgo),
          members: { create: DEMO_PEERS.map((p) => ({ userId: peerId(p.key) })) },
        },
      });
      for (const [i, thread] of circle.threads.entries()) {
        await this.savePost(tx, thread, i, circle.topic, circle.id);
      }
    }
  }

  private static async addLoans(tx: Prisma.TransactionClient) {
    const { config, version } = await PolicyService.get('lending');
    for (const loan of DEMO_LOANS) {
      const backers = DEMO_PEERS.filter((p) => p.key !== loan.borrower).slice(0, 3);
      const share = Math.floor(loan.funded / backers.length);
      await tx.lendingRequest.create({
        data: {
          id: loan.id,
          userId: peerId(loan.borrower),
          reason: loan.reason,
          story: loan.story,
          amount: loan.amount,
          fundedAmount: loan.funded,
          termMonths: loan.termMonths,
          interestRate: config.annualRate.LOW,
          status: 'MATCHING',
          riskBand: 'LOW',
          policyVersion: version,
          isDemo: true,
          createdAt: hoursAgo(loan.hoursAgo),
          contributions: {
            create: backers.map((p, i) => ({
              lenderId: peerId(p.key),
              amount: i === 0 ? loan.funded - share * (backers.length - 1) : share,
            })),
          },
        },
      });
    }
  }

  /** Demo members fund what is left of a real member's sandbox request. */
  static async fundRequest(requestId: string) {
    const request = await prisma.lendingRequest.findUnique({ where: { id: requestId }, include: { user: true } });
    if (!request || request.user.isDemo) return;
    const portions = [0.4, 0.35, 1]; // The last member covers whatever remains
    for (const [i, portion] of portions.entries()) {
      const current = await prisma.lendingRequest.findUniqueOrThrow({ where: { id: requestId } });
      if (current.status !== 'MATCHING') return;
      const remaining = num(current.amount) - num(current.fundedAmount);
      const amount = portion === 1 ? remaining : Math.max(100, Math.round(num(current.amount) * portion));
      await LendingService.contribute(peerId(DEMO_PEERS[i].key), requestId, amount);
    }
  }

  /** A demo borrower accepts a funded agreement straight away. */
  static async acceptAgreement(requestId: string) {
    const request = await prisma.lendingRequest.findUnique({ where: { id: requestId }, include: { user: true } });
    if (request?.user.isDemo && request.status === 'AGREEMENT_PENDING') {
      await LendingService.accept(request.userId, requestId);
    }
  }
}
