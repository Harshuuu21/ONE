import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../config/database.js';
import { clearOldRecords } from '../events/scheduler.js';
import { EventBus } from '../shared/events/event-bus.js';
import { Client, makeAdmin, settle, signUp, useApi } from './harness.js';

let admin: Client;
let isBroken = true;
let handled = 0;

useApi(async () => {
  EventBus.on('test.unreliable', ['post.created'], async () => {
    if (isBroken) throw new Error('Temporarily broken');
    handled++;
  });
  admin = await signUp('Admin');
  await makeAdmin(admin);
});

const makeDue = () => prisma.eventDelivery.updateMany({ where: { status: 'PENDING' }, data: { nextAttemptAt: new Date(0) } });

test('old login codes are cleared and current ones stay', async () => {
  const code = (days: number) => ({ mobileNumber: '9000000001', otpHash: 'x', expiresAt: new Date(Date.now() + days * 86_400_000) });
  await prisma.otpVerification.deleteMany({ where: { mobileNumber: '9000000001' } });
  await prisma.otpVerification.createMany({ data: [code(-3), code(1)] });
  await clearOldRecords();
  assert.equal(await prisma.otpVerification.count({ where: { mobileNumber: '9000000001' } }), 1);
});

test('a failing handler is retried, parked after three attempts and can be replayed', async () => {
  const member = await signUp();
  const post = await member.ok('POST', '/community/posts', {
    topic: 'Debt',
    title: 'Paying the smallest first',
    excerpt: 'It kept me motivated to finish.',
  });
  for (let i = 0; i < 4; i++) {
    await settle();
    await makeDue();
  }
  const event = await prisma.domainEvent.findFirstOrThrow({ where: { aggregateId: post.id }, include: { deliveries: true } });
  const delivery = event.deliveries.find((d) => d.handler === 'test.unreliable')!;
  assert.equal(delivery.status, 'DEAD');
  assert.equal(delivery.attempts, 3);
  // The other handlers of the same event were not affected
  assert.ok(event.deliveries.filter((d) => d.id !== delivery.id).every((d) => d.status === 'SUCCEEDED'));

  await member.fails(403, 'POST', `/admin/events/deliveries/${delivery.id}/replay`);
  isBroken = false;
  await admin.ok('POST', `/admin/events/deliveries/${delivery.id}/replay`);
  await settle();
  assert.equal(handled, 1);
  await admin.fails(409, 'POST', `/admin/events/deliveries/${delivery.id}/replay`);
  const audit = await admin.ok('GET', '/admin/audit?action=EVENT_REPLAYED');
  assert.equal(audit[0].resourceId, delivery.id);
});

test('an event is stored only when its change is', async () => {
  const before = await prisma.domainEvent.count();
  await assert.rejects(
    EventBus.transaction(async (tx) => {
      await EventBus.publish(tx, { type: 'goal.created', userId: admin.userId });
      throw new Error('Rolled back');
    })
  );
  assert.equal(await prisma.domainEvent.count(), before);
});

test('policies are validated, versioned and audited', async () => {
  const [current] = (await admin.ok('GET', '/policies')).filter((p: any) => p.key === 'planning');
  await admin.fails(400, 'POST', '/policies/planning', { config: { budget: {} }, changeNote: 'A broken change' });
  const next = await admin.ok('POST', '/policies/planning', { config: current.config, changeNote: 'Same rules, new version' });
  assert.equal(next.version, current.version + 1);
  assert.equal((await admin.ok('GET', '/planning')).budget.policyVersion, `planning@${next.version}`);
  assert.ok((await admin.ok('GET', '/policies/planning')).length >= 2);
});

test('the whole request can be followed by its correlation id', async () => {
  const member = await signUp();
  const id = `trace-${Date.now()}`;
  await member.ok('POST', '/goals', { title: 'Traced', targetAmount: 100 }, { 'X-Correlation-Id': id });
  const events = await admin.ok('GET', `/admin/events?correlationId=${id}`);
  assert.equal(events[0].type, 'goal.created');
});
