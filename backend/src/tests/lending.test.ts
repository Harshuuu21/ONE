import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../config/database.js';
import { LendingService } from '../modules/lending/lending.service.js';
import { Client, makeAdmin, settle, signUp, signUpBorrower, useApi } from './harness.js';

let admin: Client;
const setDemoPeers = (enabled: boolean) => admin.ok('PUT', '/feature-flags/lending.demo-peers', { enabled });

useApi(async () => {
  admin = await signUp('Admin');
  await makeAdmin(admin);
  await admin.ok('PUT', '/feature-flags/lending.sandbox', { enabled: true }); // On hold by default
});

const ask = (client: Client, amount = 3000, termMonths = 3) =>
  client.ok('POST', '/lending', { reason: 'Course fee', story: 'A short course for a new job.', amount, termMonths });

/** A loan funded by two members and accepted by the borrower. */
async function activeLoan() {
  await setDemoPeers(false);
  const [borrower, first, second] = [await signUpBorrower('Borrower'), await signUp('First'), await signUp('Second')];
  const request = await ask(borrower);
  await first.ok('POST', `/lending/${request.id}/contribute`, { amount: 1000 });
  await second.ok('POST', `/lending/${request.id}/contribute`, { amount: 2000 });
  await borrower.ok('POST', `/lending/${request.id}/accept`);
  await settle();
  return { borrower, first, second, id: request.id as string };
}

test('demo members fund a request so one person can try the whole flow', async () => {
  await setDemoPeers(true);
  const client = await signUpBorrower();
  const request = await ask(client, 4000);
  assert.equal(request.stage, 'MATCHING');
  await settle();
  assert.equal((await client.ok('GET', `/lending/${request.id}`)).stage, 'AGREEMENT_PENDING');
  const accepted = await client.ok('POST', `/lending/${request.id}/accept`);
  assert.equal(accepted.stage, 'ACTIVE');
  for (let i = 0; i < 3; i++) {
    await client.ok('POST', `/lending/${request.id}/repay`, { idempotencyKey: `repay-${request.id}-${i}` });
  }
  const done = await client.ok('GET', `/lending/${request.id}`);
  assert.equal(done.stage, 'COMPLETED');
  assert.ok(done.history.length >= 6);
  await settle();
  assert.ok((await client.ok('GET', '/reputation')).score > 500);
});

test('repayments are shared between lenders to the paisa', async () => {
  const { borrower, first, second, id } = await activeLoan();
  for (let i = 0; i < 3; i++) {
    await borrower.ok('POST', `/lending/${id}/repay`, { idempotencyKey: `full-${id}-${i}` });
  }
  const { agreement } = await borrower.ok('GET', `/lending/${id}`);
  const [a, b] = [await first.ok('GET', `/lending/${id}`), await second.ok('GET', `/lending/${id}`)];
  assert.equal(Math.round((a.myRepaid + b.myRepaid) * 100), Math.round(agreement.totalRepayable * 100));
  assert.ok(Math.abs(b.myRepaid - a.myRepaid * 2) < 0.05);
  assert.ok(agreement.totalRepayable > 3000);
});

test('a repeated repayment is taken once', async () => {
  const { borrower, id } = await activeLoan();
  const pay = () => borrower.ok('POST', `/lending/${id}/repay`, { idempotencyKey: `same-key-${id}` });
  await Promise.all([pay(), pay(), pay()]);
  assert.equal(await prisma.lendingRepayment.count({ where: { requestId: id } }), 1);
});

test('two lenders at once cannot fund more than was asked', async () => {
  await setDemoPeers(false);
  const borrower = await signUpBorrower();
  const request = await ask(borrower, 2000);
  const lenders = await Promise.all([1, 2, 3].map(() => signUp()));
  await Promise.all(lenders.map((l) => l.request('POST', `/lending/${request.id}/contribute`, { amount: 1500 })));
  const row = await prisma.lendingRequest.findUniqueOrThrow({
    where: { id: request.id },
    include: { contributions: true },
  });
  assert.equal(Number(row.fundedAmount), 2000);
  assert.equal(row.contributions.reduce((total, c) => total + Number(c.amount), 0), 2000);
});

test('borrowing needs a verified identity, a linked bank and AutoPay', async () => {
  const client = await signUp();
  const refused = await client.fails(422, 'POST', '/lending', { reason: 'Course fee', amount: 1000, termMonths: 2 });
  assert.match(refused.body.message, /identity.*bank.*AutoPay/i);
  const limit = await client.ok('GET', '/lending/limit');
  assert.equal(limit.eligible, false);
  assert.equal(limit.creditLimit, 0);
});

test('policy limits are enforced and the refusal is recorded', async () => {
  await setDemoPeers(false);
  const client = await signUpBorrower();
  const refused = await client.fails(422, 'POST', '/lending', {
    reason: 'Too much',
    story: 'More than the limit without data.',
    amount: 45000,
    termMonths: 3,
  });
  assert.match(refused.body.message, /₹|limit|more/i);
  assert.equal(await prisma.lendingRequest.count({ where: { userId: client.userId, status: 'REJECTED' } }), 1);

  const request = await ask(client);
  await client.fails(422, 'POST', '/lending', { reason: 'A second one', amount: 1000, termMonths: 2 });
  const own = await client.request('POST', `/lending/${request.id}/contribute`, { amount: 500 });
  assert.ok(own.status >= 400);
  await client.fails(409, 'POST', `/lending/${request.id}/accept`);
  await client.ok('DELETE', `/lending/${request.id}`);
});

test('outsiders see a listed request but not its private details', async () => {
  const { id } = await activeLoan();
  await (await signUp()).fails(404, 'GET', `/lending/${id}`);
  await setDemoPeers(false);
  const borrower = await signUpBorrower();
  const request = await ask(borrower);
  const seen = await (await signUp()).ok('GET', `/lending/${request.id}`);
  assert.equal(seen.riskBand, undefined);
  assert.equal(seen.decision, undefined);
  assert.deepEqual(seen.history, []);
});

test('late installments become overdue, then default, and lower reputation', async () => {
  const { borrower, id } = await activeLoan();
  await prisma.$executeRaw`UPDATE lending_installments SET "dueDate" = now() - interval '10 days' WHERE "requestId" = ${id} AND number = 1`;
  await LendingService.processOverdue();
  await LendingService.processOverdue();
  await settle();
  const { items } = await borrower.ok('GET', '/notifications');
  assert.equal(items.filter((n: any) => n.title === 'A repayment is overdue').length, 1);

  await prisma.$executeRaw`UPDATE lending_installments SET "dueDate" = now() - interval '90 days' WHERE "requestId" = ${id} AND number = 1`;
  await LendingService.processOverdue();
  await settle();
  assert.equal((await borrower.ok('GET', `/lending/${id}`)).stage, 'DEFAULTED');
  await borrower.fails(422, 'POST', '/lending', { reason: 'Another', amount: 1000, termMonths: 2 });
});

test('a dispute pauses repayment until an administrator resolves it', async () => {
  const { borrower, first, id } = await activeLoan();
  await first.ok('POST', `/lending/${id}/dispute`, { reason: 'The borrower asked to pause this.' });
  await borrower.fails(409, 'POST', `/lending/${id}/repay`, { idempotencyKey: `disputed-${id}` });
  await borrower.fails(403, 'POST', `/lending/${id}/resolve`, { outcome: 'RESUME', note: 'Resolved by me' });
  await admin.ok('POST', `/lending/${id}/resolve`, { outcome: 'RESUME', note: 'Both sides agreed' });
  await borrower.ok('POST', `/lending/${id}/repay`, { idempotencyKey: `resumed-${id}` });
});

test('switching the lending flag off closes the feature', async () => {
  await admin.ok('PUT', '/feature-flags/lending.sandbox', { enabled: false });
  const client = await signUp();
  await client.fails(503, 'POST', '/lending', { reason: 'Course fee', amount: 1000, termMonths: 2 });
  await admin.ok('PUT', '/feature-flags/lending.sandbox', { enabled: true });
});
