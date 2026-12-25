import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../config/database.js';
import { ENV } from '../config/env.js';
import { Client, makeAdmin, newMobile, signUp, useApi } from './harness.js';

useApi();

const PRIVATE = [
  '/users/profile', '/settings/preferences', '/aa/providers', '/banks/linked', '/consents', '/accounts',
  '/transactions', '/categorization/categories', '/spending/distribution', '/demo-data/status',
  '/financial-identity/profile', '/intelligence', '/planning', '/recommendations', '/reputation',
  '/dashboard/briefing', '/goals', '/trips', '/community/overview', '/lending', '/assistant/messages',
  '/search?q=rent', '/notifications', '/feature-flags', '/policies', '/admin/events',
];

async function requestCode(client: Client) {
  const mobileNumber = newMobile();
  const { devMockOtp } = await client.ok('POST', '/auth/otp/request', { mobileNumber });
  return { mobileNumber, otp: devMockOtp as string, wrong: devMockOtp === '000000' ? '111111' : '000000' };
}

test('every private endpoint refuses a request without a session', async () => {
  for (const path of PRIVATE) await new Client().fails(401, 'GET', path);
});

test('a code signs in once and a wrong code is refused', async () => {
  const client = new Client();
  const { mobileNumber, otp, wrong } = await requestCode(client);
  await client.fails(400, 'POST', '/auth/otp/verify', { mobileNumber, otp: wrong });
  const session = await client.ok('POST', '/auth/otp/verify', { mobileNumber, otp });
  assert.equal(session.user.isMobileVerified, true);
  await client.fails(400, 'POST', '/auth/otp/verify', { mobileNumber, otp });
});

test('a code stops working after too many wrong attempts', async () => {
  const client = new Client();
  const { mobileNumber, otp, wrong } = await requestCode(client);
  for (let i = 0; i < 3; i++) await client.request('POST', '/auth/otp/verify', { mobileNumber, otp: wrong });
  assert.ok((await client.request('POST', '/auth/otp/verify', { mobileNumber, otp })).status >= 400);
});

test('refresh tokens rotate, and reusing an old one ends the session', async () => {
  const client = new Client();
  const { mobileNumber, otp } = await requestCode(client);
  const { tokens } = await client.ok('POST', '/auth/otp/verify', { mobileNumber, otp });
  const next = await client.ok('POST', '/auth/refresh', { refreshToken: tokens.refreshToken });
  assert.notEqual(next.refreshToken, tokens.refreshToken);
  // Two tabs refreshing together is not an attack, so reuse only counts after a short grace period
  await prisma.$executeRaw`UPDATE user_sessions SET "updatedAt" = "updatedAt" - interval '5 minutes' WHERE "isRevoked"`;
  await client.fails(401, 'POST', '/auth/refresh', { refreshToken: tokens.refreshToken });
  await new Client(next.accessToken).fails(401, 'GET', '/users/profile');
});

test('signing out everywhere ends the access token at once', async () => {
  const client = await signUp();
  await client.ok('POST', '/auth/logout-all');
  await client.fails(401, 'GET', '/users/profile');
});

test('a member cannot change their own role or reputation', async () => {
  const client = await signUp();
  await client.ok('PATCH', '/users/profile', { firstName: 'Asha', role: 'ADMIN', reputationScore: 1000 });
  const row = await prisma.user.findUniqueOrThrow({ where: { id: client.userId } });
  assert.equal(row.role, 'USER');
  assert.equal(row.reputationScore, 500);
});

test('admin endpoints need the admin role, which applies without a new login', async () => {
  const client = await signUp();
  for (const path of ['/policies', '/admin/events', '/feature-flags']) await client.fails(403, 'GET', path);
  await makeAdmin(client);
  await client.ok('GET', '/policies');
});

test('deleting an account removes its data and ends its session', async () => {
  const client = await signUp();
  await client.ok('POST', '/goals', { title: 'Laptop', targetAmount: 50000 }, { 'Idempotency-Key': 'laptop-goal-1' });
  const { mobileNumber } = await prisma.user.findUniqueOrThrow({ where: { id: client.userId } });
  const digits = mobileNumber!.slice(3);
  const signInRecords = (event?: string) =>
    prisma.authenticationAuditLog.count({ where: { mobileNumber: { endsWith: digits }, event } });
  // Asking for too many codes in an hour is refused, and the refusal is recorded too
  await prisma.otpVerification.createMany({
    data: Array.from({ length: 10 }, () => ({ mobileNumber: mobileNumber!, otpHash: 'used', isUsed: true, expiresAt: new Date() })),
  });
  await new Client().fails(429, 'POST', '/auth/otp/request', { mobileNumber: digits });
  assert.ok((await signInRecords('OTP_REQUEST_FAILED')) > 0);
  await prisma.passkeyChallenge.create({
    data: { userId: client.userId, challenge: `left-${client.userId}`, type: 'REGISTRATION', expiresAt: new Date() },
  });
  await client.fails(400, 'DELETE', '/users/profile', { confirm: 'yes' });
  await client.ok('DELETE', '/users/profile', { confirm: 'DELETE' });
  await client.fails(401, 'GET', '/users/profile');
  assert.equal(await prisma.goal.count({ where: { userId: client.userId } }), 0);
  assert.equal(await prisma.idempotencyRecord.count({ where: { userId: client.userId } }), 0);
  assert.equal(await prisma.passkeyChallenge.count({ where: { userId: client.userId } }), 0);
  assert.equal(await signInRecords(), 0);
});

test('errors carry a correlation id and hide internals', async () => {
  const result = await new Client().request('GET', '/nope', undefined, { 'X-Correlation-Id': 'trace-12345678' });
  assert.equal(result.status, 404);
  assert.equal(result.headers.get('x-correlation-id'), 'trace-12345678');
  assert.equal(result.body.correlationId, 'trace-12345678');
  assert.equal(result.body.stack, undefined);
});

test('health checks report the database', async () => {
  assert.equal((await new Client().request('GET', '/health/live')).status, 200);
  assert.equal((await new Client().request('GET', '/health/ready')).body.checks.database, true);
});

test('a fixed practice code signs in any number, again and again', async () => {
  const saved = { ...ENV };
  Object.assign(ENV, { OTP_SANDBOX_CODE: '123456', OTP_COOLDOWN_SECONDS: 45 });
  try {
    const mobileNumber = newMobile();
    for (let i = 0; i < 12; i++) {
      const client = new Client();
      const reply = await client.ok('POST', '/auth/otp/request', { mobileNumber });
      assert.deepEqual([reply.devMockOtp, reply.cooldownSeconds], ['123456', 0]);
      await client.ok('POST', '/auth/otp/verify', { mobileNumber, otp: '123456' });
    }
  } finally {
    Object.assign(ENV, saved);
  }
});
