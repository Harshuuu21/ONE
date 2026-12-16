import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../config/database.js';
import { linkBank, settle, signUp, signUpWithBank, useApi } from './harness.js';

useApi();

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

test('a new member sees empty results, never invented ones', async () => {
  const client = await signUp();
  assert.deepEqual(await client.ok('GET', '/goals'), []);
  assert.deepEqual(await client.ok('GET', '/trips'), []);
  assert.deepEqual((await client.ok('GET', '/banks/linked')).accounts, []);
  assert.equal(await client.ok('GET', '/demo-data/summary'), null);
  const picture = await client.ok('GET', '/intelligence');
  assert.equal(picture.dataSource, 'NONE');
  assert.equal(picture.health.score, null);
  const briefing = await client.ok('GET', '/dashboard/briefing');
  assert.equal(briefing.safeToSpend, null);
  assert.equal(briefing.topGoal, null);
});

test('linking, consent and sync fill every screen', async () => {
  const client = await signUp();
  const { accounts, consent } = await linkBank(client);

  const linked = await client.ok('GET', '/banks/linked');
  assert.equal(linked.accountsCount, 2);
  assert.ok(linked.accounts[0].lastSyncedAt);
  assert.equal((await client.ok('GET', `/consents/${consent.consentId}`)).status, 'APPROVED');

  const rows = await prisma.transaction.findMany({ where: { userId: client.userId } });
  assert.ok(rows.length > 50);
  assert.ok(rows.every((r) => r.isDemo && r.linkedBankAccountId === accounts[0].id));

  const picture = await client.ok('GET', '/intelligence');
  assert.equal(picture.dataSource, 'DEMO');
  assert.equal(picture.liquidBalance, linked.totalBalance);
  assert.ok(picture.health.score > 0);

  const briefing = await client.ok('GET', '/dashboard/briefing');
  assert.equal(typeof briefing.safeToSpend, 'number');
  assert.ok(briefing.insights.length > 0);
  assert.ok((await client.ok('GET', '/dashboard/calendar')).length > 0);
  const reports = await client.ok('GET', '/dashboard/reports?months=3');
  assert.equal(reports.history.length, 3);
  const journey = await client.ok('GET', '/dashboard/journey');
  assert.equal(journey.points.at(-1).value, linked.totalBalance);

  const { items, unreadCount } = await client.ok('GET', '/notifications');
  assert.ok(items.some((n: any) => n.title === 'Data sharing is on'));
  assert.ok(unreadCount > 0);
  await client.ok('POST', '/notifications/read-all');
  assert.equal((await client.ok('GET', '/notifications')).unreadCount, 0);

  assert.equal((await client.ok('GET', '/intelligence/snapshots?period=MONTHLY')).length, 1);
});

test('bank data cannot be read without consent, and revoking stops it', async () => {
  const client = await signUp();
  await client.fails(403, 'POST', '/banks/sync');
  const { consent } = await linkBank(client);
  await client.ok('POST', '/banks/sync');
  await client.ok('POST', `/consents/${consent.consentId}/revoke`, {});
  await client.fails(403, 'POST', '/banks/sync');
});

test('a balance or account the client makes up is ignored or refused', async () => {
  const client = await signUp();
  const found = await client.ok('POST', '/banks/discover', { providerId: 'SAHAMATI_MOCK' });
  const { accounts } = await client.ok('POST', '/banks/accounts/link', {
    providerId: 'SAHAMATI_MOCK',
    accounts: [{ accountRefNumber: found[0].accountRefNumber, balance: 99_999_999, bankName: 'Fake' }],
  });
  assert.equal(accounts[0].balance, found[0].balance);
  assert.equal(accounts[0].bankName, found[0].bankName);
  await client.fails(400, 'POST', '/banks/accounts/link', {
    providerId: 'SAHAMATI_MOCK',
    accounts: [{ accountRefNumber: 'SANDBOX_invented' }],
  });
});

test('an aggregator that is not connected says so', async () => {
  const client = await signUp();
  const providers = await client.ok('GET', '/aa/providers');
  assert.deepEqual(providers.filter((p: any) => p.isAvailable).map((p: any) => p.isSandbox), [true]);
  await client.fails(503, 'POST', '/aa/connections/initiate', { providerId: 'SETU' });
});

test('removing an account takes it out of the balance', async () => {
  const client = await signUp();
  const { accounts } = await linkBank(client);
  await client.ok('DELETE', `/banks/accounts/${accounts[1].id}`);
  const linked = await client.ok('GET', '/banks/linked');
  assert.equal(linked.accountsCount, 1);
  assert.equal((await client.ok('GET', '/intelligence')).liquidBalance, linked.totalBalance);
  await client.fails(404, 'DELETE', `/banks/accounts/${accounts[1].id}`);
});

test('a payment is categorised, corrected and remembered', async () => {
  const client = await signUp();
  const first = await client.ok('POST', '/transactions', { title: 'Blue Tokai Corner', amount: 350 });
  const corrected = await client.ok('PATCH', `/spending/transactions/${first.id}/category`, {
    newCategory: 'ENTERTAINMENT',
    rememberMerchantMapping: true,
  });
  assert.equal(corrected.finalCategory, 'ENTERTAINMENT');
  assert.equal(corrected.merchantMappingCreated, true);
  const second = await client.ok('POST', '/transactions', { title: 'Blue Tokai Corner', amount: 420 });
  assert.equal(second.category, 'ENTERTAINMENT');

  const mappings = await client.ok('GET', '/spending/merchant-mappings');
  assert.equal(mappings.length, 1);
  await client.ok('DELETE', `/spending/merchant-mappings/${mappings[0].id}`);

  const distribution = await client.ok('GET', '/spending/distribution?period=THIS_MONTH');
  assert.equal(distribution.totalNetSpend, 770);
  assert.equal(distribution.isDemo, false);
  assert.equal((await client.ok('GET', '/spending/transactions?category=ENTERTAINMENT')).total, 2);
});

test('a transaction can be edited and deleted', async () => {
  const client = await signUp();
  const row = await client.ok('POST', '/transactions', { title: 'Chai', amount: 20, type: 'EXPENSE' });
  await client.ok('PATCH', `/transactions/${row.id}`, { amount: 30 });
  assert.equal((await prisma.transaction.findUniqueOrThrow({ where: { id: row.id } })).amount.toNumber(), 30);
  await client.ok('GET', '/transactions?search=chai');
  await client.ok('DELETE', `/transactions/${row.id}`);
  await client.fails(404, 'DELETE', `/transactions/${row.id}`);
  await client.fails(400, 'POST', '/transactions', { title: 'Bad', amount: -5 });
});

test('regenerating demo data keeps what the member added', async () => {
  const client = await signUpWithBank();
  const mine = await client.ok('POST', '/transactions', { title: 'My own payment', amount: 99 });
  const goal = await client.ok('POST', '/goals', { title: 'My own goal', targetAmount: 9000 });
  await client.ok('POST', '/demo-data/reset', { confirmReset: true });
  await client.ok('POST', '/goals/regenerate');
  await client.ok('POST', '/spending/demo/regenerate', {});
  assert.ok(await prisma.transaction.findUnique({ where: { id: mine.id } }));
  assert.ok(await prisma.goal.findUnique({ where: { id: goal.id } }));

  await settle();
  const linked = await client.ok('GET', '/banks/linked');
  const profile = await prisma.demoDataProfile.findUniqueOrThrow({ where: { userId: client.userId } });
  assert.equal(linked.accounts[0].balance, Number(profile.closingBalance));
});

test('removing demo data gives the bank its own balance back', async () => {
  const client = await signUp();
  const { accounts } = await linkBank(client, 1);
  const balance = async () => (await client.ok('GET', '/banks/linked')).totalBalance;
  assert.notEqual(await balance(), accounts[0].balance);
  await client.ok('DELETE', '/demo-data');
  assert.equal(await balance(), accounts[0].balance);
});

test('creating demo data several times at once makes one dataset', async () => {
  const client = await signUp();
  await Promise.all([1, 2, 3].map(() => client.ok('POST', '/demo-data/initialize', {})));
  const { recordCounts } = await client.ok('GET', '/demo-data/status');
  assert.ok(recordCounts.transactions < 170);
  assert.ok(recordCounts.goals <= 4);
});

test('contributions finish a goal and survive concurrency', async () => {
  const client = await signUp();
  const goal = await client.ok('POST', '/goals', { title: 'Bicycle', targetAmount: 1000 });
  await Promise.all([1, 2, 3, 4].map(() => client.ok('POST', `/goals/${goal.id}/contribute`, { amount: 100 })));
  assert.equal((await client.ok('GET', `/goals/${goal.id}`)).saved, 400);
  const done = await client.ok('POST', `/goals/${goal.id}/contribute`, { amount: 600 });
  assert.equal(done.isCompleted, true);
  await settle();
  const { items } = await client.ok('GET', '/notifications');
  assert.equal(items.filter((n: any) => n.title === 'You reached Bicycle').length, 1);
  assert.ok((await client.ok('GET', '/reputation')).score > 500);
});

test('retrying with the same idempotency key contributes once', async () => {
  const client = await signUp();
  const goal = await client.ok('POST', '/goals', { title: 'Camera', targetAmount: 5000 });
  const key = { 'Idempotency-Key': `contribute-${goal.id}` };
  await client.ok('POST', `/goals/${goal.id}/contribute`, { amount: 500 }, key);
  await client.ok('POST', `/goals/${goal.id}/contribute`, { amount: 500 }, key);
  assert.equal((await client.ok('GET', `/goals/${goal.id}`)).saved, 500);
  const reused = await client.request('POST', `/goals/${goal.id}/contribute`, { amount: 900 }, key);
  assert.equal(reused.status, 409);
});

test('a trip gets a planning decision and can be funded and spent from', async () => {
  const client = await signUpWithBank();
  const trip = await client.ok('POST', '/trips', {
    destination: 'Goa',
    budget: 20000,
    startDate: inDays(60),
    endDate: inDays(64),
  });
  assert.ok(['YES', 'CAUTION', 'NO'].includes(trip.decision.decision));
  assert.ok(trip.decision.policyVersion.startsWith('planning@'));
  assert.equal(trip.days, 5);
  await client.ok('POST', `/trips/${trip.id}/fund`, { amount: 5000 });
  await client.ok('POST', `/trips/${trip.id}/expenses`, { label: trip.breakdown[0].label, amount: 1500 });
  const [saved] = await client.ok('GET', '/trips');
  assert.equal(saved.saved, 5000);
  assert.equal(saved.spent, 1500);
  assert.ok((await client.ok('GET', '/trips/suggestions?budget=30000')).length > 0);
  await client.fails(400, 'POST', '/trips', {
    destination: 'Goa',
    budget: 100,
    startDate: inDays(9),
    endDate: inDays(2),
  });
  await client.ok('DELETE', `/trips/${trip.id}`);
});

test('the assistant answers with engine figures and marks demo data', async () => {
  const client = await signUpWithBank();
  const ask = async (content: string) => (await client.ok('POST', '/assistant/messages', { content })).reply;

  const balance = await ask('What is my balance?');
  assert.equal(balance.intent, 'BALANCE');
  assert.match(balance.content, /demo data/);
  const safe = await ask('How much can I safely spend on dining this weekend?');
  assert.equal(safe.intent, 'SAFE_TO_SPEND');
  assert.equal((await ask('Can I afford to lend ₹200 in the community pool?')).intent, 'LEND');
  const questions = [
    'My goals?', 'Any trips?', 'What do I owe?', 'What is due?', 'My reputation', 'Any advice?',
    'Emergency fund?', 'Where does my money go?', 'Give me a summary', 'hello',
  ];
  for (const question of questions) assert.ok((await ask(question)).content.length > 10, question);
  assert.equal((await client.ok('GET', '/assistant/messages')).length, 26);

  await client.ok('PATCH', '/settings/preferences', { privacy: { personalisedAssistant: false } });
  assert.match((await ask('What is my balance?')).content, /Personal answers are off/);
});

test('search finds only the member’s own records', async () => {
  const client = await signUp();
  await client.ok('POST', '/goals', { title: 'Zanzibar fund', targetAmount: 1000 });
  assert.equal((await client.ok('GET', '/search?q=zanzibar'))[0].type, 'GOAL');
  const other = await signUp('Vik');
  assert.deepEqual(await other.ok('GET', '/search?q=zanzibar'), []);
  await client.fails(400, 'GET', '/search?q=a');
});

test('members cannot see or change each other’s records', async () => {
  const [owner, other] = [await signUpWithBank(), await signUp('Vik')];
  const goal = await owner.ok('POST', '/goals', { title: 'Private', targetAmount: 1000 });
  const trip = await owner.ok('POST', '/trips', { destination: 'Leh', budget: 1000 });
  const tx = await owner.ok('POST', '/transactions', { title: 'Private', amount: 10 });
  const { accounts } = await owner.ok('GET', '/banks/linked');
  const [consent] = await owner.ok('GET', '/consents');
  const [note] = (await owner.ok('GET', '/notifications')).items;
  await other.fails(404, 'GET', `/goals/${goal.id}`);
  await other.fails(404, 'POST', `/goals/${goal.id}/contribute`, { amount: 10 });
  await other.fails(404, 'DELETE', `/goals/${goal.id}`);
  await other.fails(404, 'PATCH', `/trips/${trip.id}`, { budget: 5 });
  await other.fails(404, 'DELETE', `/transactions/${tx.id}`);
  await other.fails(404, 'PATCH', `/spending/transactions/${tx.id}/category`, { newCategory: 'FOOD' });
  await other.fails(404, 'DELETE', `/banks/accounts/${accounts[0].id}`);
  await other.fails(404, 'GET', `/consents/${consent.id}`);
  await other.fails(404, 'POST', `/consents/${consent.id}/revoke`, {});
  await other.fails(404, 'POST', `/notifications/${note.id}/read`);
  await other.fails(400, 'POST', '/consents/request', {
    providerId: 'SAHAMATI_MOCK',
    accountIds: [accounts[0].id],
  });
});

test('identity checks keep only masked values', async () => {
  const client = await signUp();
  await client.fails(400, 'POST', '/settings/identity', { type: 'PAN', value: 'nope' });
  await client.ok('POST', '/settings/identity', { type: 'PAN', value: 'ABCDE1234F' });
  await client.ok('POST', '/settings/identity', { type: 'AADHAAR', value: '2345 6789 0124' });
  const rows = await prisma.kycVerification.findMany({ where: { userId: client.userId } });
  assert.ok(rows.every((r) => /^X+\w{4}$/.test(r.maskedValue ?? '') && r.status === 'VERIFIED_SANDBOX'));
  const status = await client.ok('GET', '/settings/setup-status');
  assert.equal(status.identityVerified, true);
  assert.equal(status.bankLinked, false);
});

test('onboarding saves progress and creates the goals the member entered once', async () => {
  const client = await signUp();
  await client.ok('PUT', '/financial-identity/profile', { occupation: 'FREELANCER', onboardingStep: 2 });
  assert.equal((await client.ok('GET', '/financial-identity/profile')).onboardingStep, 2);
  const input = {
    occupation: 'FREELANCER',
    monthlyIncomeMin: 50000,
    monthlyIncomeMax: 70000,
    financialGoals: [{ name: 'New workstation', targetAmount: 90000, currentSavings: 10000, priority: 'HIGH' }],
    interests: ['Tax planning'],
  };
  const result = await client.ok('POST', '/financial-identity/complete', input);
  assert.equal(result.classification.suggestedPersona, 'FREELANCER');
  await client.ok('POST', '/financial-identity/complete', input);
  const own = (await client.ok('GET', '/goals')).filter((g: any) => !g.isDemo);
  assert.deepEqual(own.map((g: any) => g.title), ['New workstation']);
});
