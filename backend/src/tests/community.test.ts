import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../config/database.js';
import { hasContactDetails } from '../modules/community/contact-details.js';
import { makeAdmin, settle, signUp, useApi } from './harness.js';

useApi();

test('posts, replies and helpful votes reach the author once', async () => {
  const [author, reader] = [await signUp('Author'), await signUp('Reader')];
  const post = await author.ok('POST', '/community/posts', {
    topic: 'Goals',
    title: 'How I saved for a laptop',
    excerpt: 'I moved a small amount every Sunday evening.',
  });
  const { reply } = await reader.ok('POST', `/community/posts/${post.id}/replies`, { content: 'This helped, thank you.' });
  await reader.ok('POST', `/community/posts/${post.id}/helpful`);
  await settle();
  const before = await author.ok('GET', '/reputation');
  // Taking the vote back and voting again must not score twice
  await reader.ok('POST', `/community/posts/${post.id}/helpful`);
  await reader.ok('POST', `/community/posts/${post.id}/helpful`);
  await settle();
  const after = await author.ok('GET', '/reputation');
  assert.equal(after.score, before.score);
  assert.ok(after.score > 500);
  const { items } = await author.ok('GET', '/notifications');
  assert.equal(items.filter((n: any) => n.title === 'Reader R. replied to you').length, 1);

  await author.fails(403, 'DELETE', `/community/replies/${reply.id}`);
  await reader.ok('DELETE', `/community/replies/${reply.id}`);
  await reader.fails(404, 'DELETE', `/community/replies/${reply.id}`);
  await reader.fails(403, 'DELETE', `/community/posts/${post.id}`);
  await author.ok('DELETE', `/community/posts/${post.id}`);
});

test('circles can be started, joined and discussed in', async () => {
  const [owner, member] = [await signUp('Owner'), await signUp('Member')];
  const circle = await owner.ok('POST', '/community/circles', {
    name: 'Hill stations on a budget',
    topic: 'Budget travel',
    description: 'Sharing low cost stays and routes.',
  });
  const joined = await member.ok('POST', `/community/circles/${circle.id}/join`);
  assert.equal(joined.isJoined, true);
  await member.ok('POST', `/community/circles/${circle.id}/threads`, { title: 'Best month?', content: 'When is Munnar cheapest?' });
  const [seen] = (await owner.ok('GET', '/community/circles')).filter((c: any) => c.id === circle.id);
  assert.equal(seen.threadsCount, 1);
  assert.equal(seen.memberCount, 2);
});

test('posting needs the community rules', async () => {
  const member = await signUp();
  await prisma.user.update({ where: { id: member.userId }, data: { rulesAcceptedAt: null } });
  const post = { topic: 'Goals', title: 'A first post', excerpt: 'Hello to everyone here.' };
  const refused = await member.fails(403, 'POST', '/community/posts', post);
  assert.equal(refused.body.details.rulesRequired, true);
  await member.ok('POST', '/community/rules/accept');
  await member.ok('POST', '/community/posts', post);
});

test('blocking hides both people from each other', async () => {
  const [one, two] = [await signUp('One'), await signUp('Two')];
  const post = await two.ok('POST', '/community/posts', { topic: 'Goals', title: 'Seen by most', excerpt: 'Something ordinary.' });
  const sees = async (client: typeof one) => (await client.ok('GET', '/community/posts')).some((p: any) => p.id === post.id);
  assert.equal(await sees(one), true);
  await one.ok('POST', `/community/blocks/${two.userId}`);
  assert.equal(await sees(one), false);
  await one.fails(404, 'POST', `/community/posts/${post.id}/replies`, { content: 'Hello' });
  await one.fails(400, 'POST', `/community/blocks/${one.userId}`);
  await one.ok('DELETE', `/community/blocks/${two.userId}`);
  assert.equal(await sees(one), true);
});

test('contact details and links are refused, ordinary amounts are not', () => {
  for (const text of ['Call 98765 43210', '+91-9876543210', 'pay rahul@okaxis', 'join t.me/fast', 'see www.x.in', 'cheap at loans.com']) {
    assert.equal(hasContactDetails(text), true, text);
  }
  for (const text of ['I saved ₹9,87,654 in 2026', 'Rent is 18000.In June it rises', 'order 123456789012 was late', 'e.g. a SIP of 5000']) {
    assert.equal(hasContactDetails(text), false, text);
  }
});

test('three separate reports hide a post until a moderator decides', async () => {
  const [author, admin] = [await signUp('Author'), await signUp('Admin')];
  await makeAdmin(admin);
  const post = await author.ok('POST', '/community/posts', { topic: 'Debt', title: 'Double your money', excerpt: 'Send me money today.' });
  const target = { targetType: 'POST', targetId: post.id, reason: 'SCAM' };
  const reporters = [await signUp(), await signUp(), await signUp()];
  await reporters[0].ok('POST', '/community/reports', target);
  // The same person reporting again does not count twice
  assert.equal((await reporters[0].ok('POST', '/community/reports', target)).isHidden, false);
  await reporters[1].ok('POST', '/community/reports', target);
  assert.equal((await reporters[2].ok('POST', '/community/reports', target)).isHidden, true);
  const isListed = async () => (await author.ok('GET', '/community/posts')).some((p: any) => p.id === post.id);
  assert.equal(await isListed(), false);

  await author.fails(403, 'GET', '/community/reports');
  const row = (await admin.ok('GET', '/community/reports')).find((r: any) => r.targetId === post.id);
  assert.equal(row.count, 3);
  await admin.ok('POST', `/community/reports/${row.reportId}/resolve`, { action: 'DISMISS' });
  assert.equal(await isListed(), true);

  // Removing the member stops new posts as well
  await reporters[0].ok('POST', '/community/reports', { targetType: 'MEMBER', targetId: author.userId, reason: 'SCAM' });
  const member = (await admin.ok('GET', '/community/reports')).find((r: any) => r.targetId === author.userId);
  await admin.ok('POST', `/community/reports/${member.reportId}/resolve`, { action: 'REMOVE' });
  assert.equal(await isListed(), false);
  await author.fails(403, 'POST', '/community/posts', { topic: 'Debt', title: 'Trying again', excerpt: 'Still here with you.' });
});

test('a nickname replaces the real name', async () => {
  const member = await signUp('Kavya');
  await member.ok('PATCH', '/users/profile', { nickname: 'MonsoonSaver' });
  const post = await member.ok('POST', '/community/posts', { topic: 'Goals', title: 'Saving quietly', excerpt: 'A little every week.' });
  assert.equal(post.author, 'MonsoonSaver');
});

test('members can leave the leaderboard', async () => {
  const [hidden, viewer] = [await signUp('Hidden'), await signUp('Viewer')];
  await hidden.ok('PATCH', '/settings/preferences', { privacy: { showOnLeaderboard: false } });
  const board = await viewer.ok('GET', '/community/leaderboard');
  assert.ok(!board.entries.some((e: any) => e.id === hidden.userId));
  assert.equal((await hidden.ok('GET', '/community/leaderboard')).isVisible, false);
});

test('demo members are always labelled', async () => {
  const { posts } = await (await signUp()).ok('GET', '/community/overview');
  const demo = posts.filter((p: any) => p.isDemo);
  assert.ok(demo.length > 0);
  assert.ok(demo.every((p: any) => p.author.includes('(Demo)')));
});
