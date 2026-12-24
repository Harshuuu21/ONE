import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { assertProductionConfig, ENV, parseTesters } from '../config/env.js';
import { Client, newMobile, useApi } from './harness.js';

useApi();

const invited = newMobile();
const saved = { ...ENV };
before(() => {
  ENV.SANDBOX_MODE = false;
  ENV.INVITED_TESTERS = parseTesters(`${invited}:048213`);
});
after(() => void Object.assign(ENV, saved));

test('an invited number signs in with its own code, which is never sent back', async () => {
  const client = new Client();
  const reply = await client.ok('POST', '/auth/otp/request', { mobileNumber: invited });
  assert.equal(reply.usesInviteCode, true);
  assert.equal(JSON.stringify(reply).includes('048213'), false);
  await client.fails(400, 'POST', '/auth/otp/verify', { mobileNumber: invited, otp: '048214' });
  const { user } = await client.ok('POST', '/auth/otp/verify', { mobileNumber: invited, otp: '048213' });
  assert.equal(user.isMobileVerified, true);
});

test('other numbers cannot sign in, even with a valid invite code', async () => {
  const client = new Client();
  const mobileNumber = newMobile();
  await client.fails(403, 'POST', '/auth/otp/request', { mobileNumber });
  await client.fails(400, 'POST', '/auth/otp/verify', { mobileNumber, otp: '048213' });
});

test('guessing an invite code runs out of attempts', async () => {
  const client = new Client();
  await client.ok('POST', '/auth/otp/request', { mobileNumber: invited });
  for (let i = 0; i < 3; i++) await client.fails(400, 'POST', '/auth/otp/verify', { mobileNumber: invited, otp: '111111' });
  await client.fails(400, 'POST', '/auth/otp/verify', { mobileNumber: invited, otp: '048213' });
});

test('a badly written invite list stops the server', () => {
  for (const value of ['9876543210', '9876543210:12345', '98765:123456']) assert.throws(() => parseTesters(value));
  assert.deepEqual([...parseTesters(' +919876543210:123456 , ')], [['+919876543210', '123456']]);
});

test('a public server refuses to start in sandbox mode', () => {
  const production = { IS_PRODUCTION: true, JWT_SECRET: 'private-a', JWT_REFRESH_SECRET: 'private-b' };
  Object.assign(ENV, production, { SANDBOX_MODE: true, CLIENT_URL: 'https://localhost' });
  assert.throws(assertProductionConfig, /SANDBOX_MODE/);
  ENV.SANDBOX_MODE = false;
  assert.doesNotThrow(assertProductionConfig);
});
