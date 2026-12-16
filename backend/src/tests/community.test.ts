import assert from 'node:assert/strict';
import { test } from 'node:test';
import { settle, signUp, useApi } from './harness.js';

useApi();

test('posts, replies and helpful votes reach the author once', async () => {
  const [author, reader] = [await signUp('Author'), await signUp('Reader')];
  const post = await author.ok('POST', '/community/posts', {
    topic: 'Goals',
    title: 'How I saved for a laptop',
    excerpt: 'I moved a small amount every Sunday evening.',
  });
  await reader.ok('POST', `/community/posts/${post.id}/replies`, { content: 'This helped, thank you.' });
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

  await reader.fails(403, 'DELETE', `/community/posts/${post.id}`);
  await author.ok('DELETE', `/community/posts/${post.id}`);
});

test('groups can be started, joined and discussed in', async () => {
  const [owner, member] = [await signUp('Owner'), await signUp('Member')];
  const group = await owner.ok('POST', '/community/groups', {
    name: 'Hill stations on a budget',
    topic: 'Travel',
    description: 'Sharing low cost stays and routes.',
  });
  const joined = await member.ok('POST', `/community/groups/${group.id}/join`);
  assert.equal(joined.isJoined, true);
  await member.ok('POST', `/community/groups/${group.id}/threads`, { title: 'Best month?', content: 'When is Munnar cheapest?' });
  const [seen] = (await owner.ok('GET', '/community/groups')).filter((g: any) => g.id === group.id);
  assert.ok(seen);
});

test('circles count pledges and demo circles stay private', async () => {
  const [owner, member] = [await signUp('Owner'), await signUp('Member')];
  const circle = await owner.ok('POST', '/community/circles', {
    name: 'Festival fund',
    description: 'Saving together for Diwali gifts.',
    sharedGoal: 'Gifts',
    targetAmount: 10000,
  });
  await member.ok('POST', `/community/circles/${circle.id}/join`);
  await Promise.all([1, 2, 3].map(() => member.ok('POST', `/community/circles/${circle.id}/contribute`, { amount: 500 })));
  const [seen] = (await owner.ok('GET', '/community/circles')).filter((c: any) => c.id === circle.id);
  assert.equal(seen.totalContributions, 1500);

  await owner.ok('POST', '/demo-data/initialize', {});
  const own = (await owner.ok('GET', '/community/circles')).filter((c: any) => c.isDemo).map((c: any) => c.id);
  const others = (await member.ok('GET', '/community/circles')).map((c: any) => c.id);
  assert.ok(own.length > 0);
  assert.ok(own.every((id: string) => !others.includes(id)));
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
