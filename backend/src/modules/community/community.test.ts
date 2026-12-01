import assert from 'node:assert/strict';
import { CommunityService } from './community.service.js';

async function runCommunityTests() {
  console.log('=== STARTING COMMUNITY MODULE UNIT TESTS ===\n');

  const userA = 'user_comm_alpha_' + Math.random().toString(36).slice(2, 8);
  const userB = 'user_comm_beta_' + Math.random().toString(36).slice(2, 8);

  // 1. Overview retrieval
  console.log('1. Testing community overview...');
  const overview = await CommunityService.getOverview(userA);
  assert.ok(overview.posts.length >= 3, 'Should return seeded discussion posts');
  assert.ok(overview.lendingRequests.length >= 2, 'Should return lending requests');
  assert.ok(overview.circles.length >= 2, 'Should return user savings circles');
  assert.ok(overview.leaderboard.entries.length >= 5, 'Should return leaderboard entries');
  console.log('  ✓ Overview returned all 4 sections cleanly.');

  // 2. Create discussion post, toggle helpful, add reply, delete
  console.log('2. Testing discussion post lifecycle...');
  const createdPost = await CommunityService.createPost(userA, {
    topic: 'Goals',
    title: 'Automating SIP transfers on salary day',
    excerpt: 'Splitting salary immediately into emergency and travel buckets prevented lifestyle creep.',
  });
  assert.equal(createdPost.isAuthor, true);
  assert.equal(createdPost.helped, 1);

  const afterUnlike = await CommunityService.toggleHelpful(userA, createdPost.id);
  assert.equal(afterUnlike.isHelpfulByMe, false);
  assert.equal(afterUnlike.helped, 0);

  const afterReply = await CommunityService.addReply(userB, createdPost.id, {
    content: 'Automated payday routing is a game changer.',
  });
  assert.equal(afterReply.post.replies, 1);

  // ABAC guard: userB cannot delete userA's post
  let forbiddenCaught = false;
  try {
    await CommunityService.deletePost(userB, createdPost.id);
  } catch {
    forbiddenCaught = true;
  }
  assert.equal(forbiddenCaught, true, 'Non-author should be blocked from deleting post');

  await CommunityService.deletePost(userA, createdPost.id);
  const postsAfterDelete = await CommunityService.listPosts(userA);
  assert.ok(!postsAfterDelete.some((p) => p.id === createdPost.id), 'Deleted post should be removed');
  console.log('  ✓ Post create, vote toggle, reply, ABAC guard, and delete passed.');

  // 3. Peer lending request & contribution
  console.log('3. Testing peer lending pool...');
  const borrowReq = await CommunityService.createRequest(userA, {
    reason: 'Studio monitor calibration kit',
    story: 'Need calibration gear for client work, repaying in 3 monthly installments.',
    amount: 10000,
    termMonths: 3,
    interestRate: 4.0,
  });
  assert.equal(borrowReq.funded, 0);
  assert.equal(borrowReq.isOwnRequest, true);

  const backedReq = await CommunityService.contribute(borrowReq.id, { amount: 4000 }, userB);
  assert.equal(backedReq.funded, 4000);
  assert.equal(backedReq.status, 'PENDING');

  const summaryB = CommunityService.getLendingSummary(userB);
  assert.ok(summaryB.totalBacked >= 22500, 'Lending summary should reflect backed amount');

  await CommunityService.cancelRequest(userA, borrowReq.id);
  console.log('  ✓ Lending request creation, backing, summary update, and cancellation passed.');

  // 4. Savings circles join & contribute
  console.log('4. Testing savings circles...');
  const newCircle = await CommunityService.createCircle(userA, {
    name: 'Weekend Founders Reserve',
    category: 'Savings',
    description: 'Micro-saving circle for independent product builders.',
    sharedGoal: 'Annual Software & Cloud Credit Buffer',
    targetAmount: 100000,
  });
  assert.equal(newCircle.totalContributions, 0);

  const updatedCircle = await CommunityService.contributeToCircle(userA, newCircle.id, {
    amount: 10000,
    note: 'Initial March tranche',
  });
  assert.equal(updatedCircle.totalContributions, 10000);
  assert.equal(updatedCircle.progress, 10);
  console.log('  ✓ Circle creation and contribution math passed.');

  // 5. Leaderboard live score
  console.log('5. Testing live leaderboard...');
  const lb = await CommunityService.getLeaderboard(userA);
  assert.ok(lb.entries.some((e) => e.isCurrentUser), 'Leaderboard should include current user');
  assert.ok(lb.myScore > 824, 'User reputation score should increase from contributions');
  console.log(`  ✓ Leaderboard updated live (Rank #${lb.myRank}, Score ${lb.myScore}).`);

  console.log('\n=== ALL 5 COMMUNITY MODULE TESTS PASSED! ===');
}

runCommunityTests().catch((err) => {
  console.error('Community tests failed:', err);
  process.exit(1);
});
