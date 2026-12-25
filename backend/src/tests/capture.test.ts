import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENV } from '../config/env.js';
import { decide } from '../modules/capture/capture.engine.js';
import { Client, makeAdmin, settle, signUp, useApi } from './harness.js';

useApi();

let sequence = 0;
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
/** An alert the way the Android app reports it. */
const alert = (fields: Record<string, unknown> = {}) => ({
  eventId: `event-${Date.now()}-${sequence++}`,
  channel: 'SMS',
  sender: 'HDFCBK',
  direction: 'DEBIT',
  method: 'UPI',
  amount: 250,
  occurredAt: minutesAgo(60),
  ...fields,
});

async function phone(client: Client): Promise<(...payments: object[]) => Promise<any[]>> {
  const { token } = await client.ok('POST', '/capture/devices', { installId: `install-${client.userId}`, name: 'Test phone' });
  const device = new Client(token);
  return async (...payments) => (await device.ok('POST', '/capture/payments', { payments })).results;
}
const list = (client: Client) => client.ok('GET', '/transactions');

test('a bank SMS and an app alert about one payment become one transaction', async () => {
  const client = await signUp();
  const send = await phone(client);
  const [sms] = await send(alert({ ref: '412345678901', accountHint: '4091' }));
  assert.equal(sms.outcome, 'CREATED');
  const [app] = await send(alert({ channel: 'NOTIFICATION', sender: 'com.phonepe.app', merchant: 'Swiggy', occurredAt: minutesAgo(59) }));
  assert.deepEqual([app.outcome, app.transactionId], ['MERGED', sms.transactionId]);
  const [only, ...others] = await list(client);
  assert.equal(others.length, 0);
  assert.equal(only.merchant, 'Swiggy');
  assert.equal(only.category, 'FOOD');
  assert.equal(only.accountHint, '4091');
});

test('two equal payments a minute apart stay two payments', async () => {
  const client = await signUp();
  const send = await phone(client);
  await send(
    alert({ amount: 20, ref: '400000000001', occurredAt: minutesAgo(30) }),
    alert({ amount: 20, ref: '400000000002', occurredAt: minutesAgo(29) }),
    alert({ amount: 20, channel: 'NOTIFICATION', sender: 'com.google.android.apps.nbu.paisa.user', merchant: 'Tea stall', occurredAt: minutesAgo(30) }),
    alert({ amount: 20, channel: 'NOTIFICATION', sender: 'com.google.android.apps.nbu.paisa.user', merchant: 'Auto', occurredAt: minutesAgo(29) })
  );
  const rows = await list(client);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r: any) => r.merchant).sort(), ['Auto', 'Tea stall']);
});

test('sending the same alert again changes nothing', async () => {
  const client = await signUp();
  const send = await phone(client);
  const payment = alert();
  await send(payment);
  assert.equal((await send(payment))[0].outcome, 'DUPLICATE');
  assert.equal((await list(client)).length, 1);
});

test('NEFT, RTGS and IMPS are recorded in both directions', async () => {
  const client = await signUp();
  const send = await phone(client);
  await send(
    alert({ method: 'NEFT', direction: 'CREDIT', amount: 52000, merchant: 'ACME PVT LTD', ref: 'HDFCN52026122312345' }),
    alert({ method: 'RTGS', amount: 250000, merchant: 'City Motors', ref: 'ICICR42026122300123' }),
    alert({ method: 'IMPS', amount: 1500, ref: '512345678901' })
  );
  const byMethod = Object.fromEntries((await list(client)).map((t: any) => [t.paymentMethod, t]));
  assert.equal(byMethod.NEFT.type, 'INCOME');
  assert.equal(byMethod.RTGS.type, 'EXPENSE');
  assert.equal(byMethod.IMPS.title, 'IMPS transfer');
});

test('a transfer between two own accounts is not spending', async () => {
  const client = await signUp();
  const send = await phone(client);
  await send(
    alert({ method: 'NEFT', amount: 9000, ref: 'SBINN52026122355555', accountHint: '1111', sender: 'SBIINB' }),
    alert({ method: 'NEFT', amount: 9000, ref: 'SBINN52026122355555', accountHint: '2222', direction: 'CREDIT', occurredAt: minutesAgo(20) })
  );
  const [row, ...others] = await list(client);
  assert.equal(others.length, 0);
  assert.deepEqual([row.type, row.category], ['TRANSFER', 'SELF_TRANSFER']);
});

test('a cheque counts once it clears and not when it bounces', async () => {
  const client = await signUp();
  const send = await phone(client);
  const deposit = { method: 'CHEQUE', direction: 'CREDIT', amount: 8000, ref: 'CHQ000123' };
  await send(alert({ ...deposit, status: 'PENDING', occurredAt: minutesAgo(3 * 1440) }));
  assert.equal((await list(client))[0].status, 'PENDING');
  await send(alert({ ...deposit, occurredAt: minutesAgo(1440) }));
  assert.equal((await list(client))[0].status, 'COMPLETED');
  await send(alert({ ...deposit, direction: 'DEBIT', status: 'REVERSED' }));
  const rows = await list(client);
  assert.deepEqual(rows.map((r: any) => r.status), ['REVERSED']);

  // A cheque we wrote, returned unpaid
  await send(alert({ method: 'CHEQUE', amount: 700, ref: 'CHQ000900' }));
  await send(alert({ method: 'CHEQUE', amount: 700, ref: 'CHQ000900', direction: 'CREDIT', status: 'REVERSED', occurredAt: minutesAgo(5) }));
  assert.equal((await list(client)).find((t: any) => t.amount === 700).status, 'REVERSED');
});

test('refunds and failures correct the original payment', async () => {
  const client = await signUp();
  const send = await phone(client);
  await send(
    alert({ amount: 999, merchant: 'Myntra', method: 'CREDIT_CARD', occurredAt: minutesAgo(4000) }),
    alert({ amount: 640, ref: '433333333333', occurredAt: minutesAgo(300) })
  );
  await send(alert({ amount: 999, merchant: 'MYNTRA DESIGNS', direction: 'CREDIT', purpose: 'REFUND', method: 'CREDIT_CARD' }));
  await send(alert({ amount: 640, ref: '433333333333', status: 'FAILED' }));
  const rows = await list(client);
  assert.deepEqual(rows.map((r: any) => [r.amount, r.status]).sort(), [[640, 'FAILED'], [999, 'REFUNDED']]);
  // A declined payment that was never recorded stays out
  assert.equal((await send(alert({ amount: 77, status: 'FAILED' })))[0].outcome, 'IGNORED');
  assert.equal((await client.ok('GET', '/transactions/analytics')).totalExpense, 0);
});

test('card bills and wallet top-ups are not counted twice', async () => {
  const client = await signUp();
  const send = await phone(client);
  await send(
    alert({ amount: 500, merchant: 'Myntra', method: 'CREDIT_CARD', sender: 'ICICIC', occurredAt: minutesAgo(9000) }),
    alert({ amount: 500, method: 'NET_BANKING', occurredAt: minutesAgo(2000) }),
    alert({ amount: 500, method: 'CREDIT_CARD', sender: 'ICICIC', direction: 'CREDIT', purpose: 'CARD_BILL', occurredAt: minutesAgo(1000) }),
    alert({ amount: 300, occurredAt: minutesAgo(50) }),
    alert({ amount: 300, method: 'WALLET', channel: 'NOTIFICATION', sender: 'net.one97.paytm', direction: 'CREDIT', purpose: 'WALLET_TOPUP', occurredAt: minutesAgo(49) })
  );
  const rows = await list(client);
  assert.deepEqual(rows.map((r: any) => r.category).sort(), ['CARD_BILL', 'SHOPPING', 'WALLET_TOPUP']);
  assert.equal((await client.ok('GET', '/transactions/analytics')).totalExpense, 500);
});

test('cash follows withdrawals, spending and counting', async () => {
  const client = await signUp();
  const send = await phone(client);
  await send(
    alert({ amount: 2000, method: 'ATM', purpose: 'CASH_WITHDRAWAL' }),
    alert({ amount: 50, method: 'CASH', channel: 'WIDGET', sender: 'widget' }),
    alert({ amount: 50, method: 'CASH', channel: 'WIDGET', sender: 'widget' })
  );
  await client.ok('POST', '/transactions', { title: 'Vegetables', amount: 200, paymentMethod: 'CASH', source: 'RECEIPT' });
  const cash = await client.ok('GET', '/cash');
  assert.deepEqual([cash.inHand, cash.spentThisMonth], [1700, 300]);
  assert.equal((await client.ok('POST', '/cash/count', { amount: 1650 })).inHand, 1650);
  assert.equal((await client.ok('GET', '/transactions/analytics')).totalExpense, 300);
});

test('foreign payments wait for their rupee amount', async () => {
  const client = await signUp();
  const send = await phone(client);
  const [{ transactionId }] = await send(alert({ amount: 12.99, currency: 'USD', merchant: 'Openshop', method: 'CREDIT_CARD' }));
  await settle();
  const { needsReview } = await client.ok('GET', '/capture/status');
  assert.deepEqual([needsReview[0].originalAmount, needsReview[0].originalCurrency], [12.99, 'USD']);
  assert.ok((await client.ok('GET', '/notifications')).items.some((n: any) => n.title === 'Add the rupee amount'));
  const updated = await client.ok('PATCH', `/transactions/${transactionId}`, { amount: 1120 });
  assert.equal(updated.status, 'COMPLETED');
});

test('balances printed in alerts follow the newest alert', async () => {
  const client = await signUp();
  const send = await phone(client);
  const own = { accountHint: '4091', bank: 'HDFC Bank' };
  await send(alert({ ...own, amount: 10, balance: 900, occurredAt: minutesAgo(5) }), alert({ ...own, amount: 11, balance: 910, occurredAt: minutesAgo(90) }));
  const accounts = await client.ok('GET', '/accounts');
  assert.deepEqual(accounts.map((a: any) => [a.accountNumberMasked, a.balance]), [['XX4091', 900]]);
});

test('a phone token can only send payments', async () => {
  const client = await signUp();
  const { token, deviceId } = await client.ok('POST', '/capture/devices', { installId: 'install-token-test', name: 'Phone' });
  const device = new Client(token);
  await device.fails(401, 'GET', '/transactions');
  await client.fails(401, 'POST', '/capture/payments', { payments: [alert()] });
  await client.ok('DELETE', `/capture/devices/${deviceId}`);
  await device.fails(401, 'POST', '/capture/payments', { payments: [alert()] });
});

test('a phone can disconnect itself, and signing out everywhere disconnects every phone', async () => {
  const client = await signUp();
  const other = await signUp();
  const connect = async (installId: string) =>
    new Client((await client.ok('POST', '/capture/devices', { installId, name: 'Phone' })).token);
  const first = await connect('install-disconnect-1');
  const second = await connect('install-disconnect-2');
  await other.fails(404, 'DELETE', '/capture/devices/install-disconnect-1');
  const { devices } = await client.ok('DELETE', '/capture/devices/install-disconnect-1');
  assert.equal(devices.length, 1);
  await first.fails(401, 'POST', '/capture/payments', { payments: [alert()] });
  await second.ok('POST', '/capture/payments', { payments: [alert()] });
  await client.ok('POST', '/auth/logout-all');
  await second.fails(401, 'POST', '/capture/payments', { payments: [alert()] });
});

test('the assistant answers about one shop and one month', async () => {
  const client = await signUp();
  const send = await phone(client);
  await send(alert({ amount: 420, merchant: 'Zomato' }), alert({ amount: 80, merchant: 'Metro' }));
  const ask = async (content: string) => (await client.ok('POST', '/assistant/messages', { content })).reply.content as string;
  assert.match(await ask('How much did I spend on Zomato this month?'), /₹420 at Zomato/);
  assert.match(await ask('Which subscriptions should I cancel?'), /not seen any payment repeat/);
  const admin = await signUp('Admin');
  await makeAdmin(admin);
  await admin.ok('PUT', '/feature-flags/lending.sandbox', { enabled: false });
  assert.match(await ask('Can I lend ₹500?'), /on hold/);
});

test('old and unrelated payments are never merged', () => {
  const policy = { sameMomentMinutes: 10, bankWindowHours: 36, cardBillDays: 4, referenceDays: 45, maxAgeDays: 90 };
  const known = {
    id: 'a', type: 'EXPENSE' as const, category: 'FOOD', status: 'COMPLETED', date: new Date(Date.now() - 3_600_000),
    merchant: 'Cafe', accountHint: '1111', evidence: [{ sender: 'HDFCBK', ref: null }],
  };
  const seen: any = alert({ channel: 'NOTIFICATION', sender: 'app', occurredAt: new Date().toISOString() });
  assert.deepEqual(decide(seen, [known], policy), { action: 'CREATE' });
  assert.deepEqual(decide({ ...seen, occurredAt: minutesAgo(60), accountHint: '2222' }, [known], policy), { action: 'CREATE' });
  // A bank statement line is matched within a day and a half
  assert.deepEqual(decide({ ...seen, channel: 'BANK' }, [known], policy), { action: 'MERGE', id: 'a' });
});

test('a member whose phone is connected is not asked to link a bank', async () => {
  const client = await signUp();
  const suggested = async () => {
    await settle();
    return (await client.ok('GET', '/recommendations')).map((r: any) => r.type);
  };
  const { deviceId } = await client.ok('POST', '/capture/devices', { installId: 'install-suggestions', name: 'Phone' });
  assert.ok(!(await suggested()).includes('LINK_ACCOUNT'));
  await client.ok('DELETE', `/capture/devices/${deviceId}`);
  assert.ok((await suggested()).includes('LINK_ACCOUNT'));
});

test('a made-up payment is labelled as sample data and refused outside practice mode', async () => {
  const client = await signUp();
  const send = await phone(client);
  const [tried] = await send(alert({ isTest: true, merchant: 'Sharma Stores', accountHint: '4091', bank: 'HDFC Bank', balance: 900 }));
  assert.equal(tried.outcome, 'CREATED');
  // A real payment of the same size a moment later stays separate
  const [real] = await send(alert({ merchant: 'Sharma Stores' }));
  assert.equal(real.outcome, 'CREATED');
  const isDemo = Object.fromEntries((await list(client)).map((t: any) => [t.id, t.isDemo]));
  assert.deepEqual(isDemo, { [tried.transactionId]: true, [real.transactionId]: false });
  assert.equal((await client.ok('GET', '/accounts')).length, 0);

  const { token } = await client.ok('POST', '/capture/devices', { installId: `install-${client.userId}`, name: 'Test phone' });
  ENV.SANDBOX_MODE = false;
  try {
    await new Client(token).fails(400, 'POST', '/capture/payments', { payments: [alert({ isTest: true })] });
  } finally {
    ENV.SANDBOX_MODE = true;
  }
});
