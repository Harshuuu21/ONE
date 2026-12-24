import assert from 'node:assert/strict';
import { once } from 'node:events';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { after, before } from 'node:test';
import { createApp } from '../app.js';
import { bootstrap } from '../bootstrap.js';
import { prisma } from '../config/database.js';
import { EventBus } from '../shared/events/event-bus.js';

let baseUrl = '';
let sequence = 0;

/** Windows can hand out a port that `fetch` refuses to call, such as 6000, so a few are tried. */
async function listen(triesLeft = 5): Promise<Server> {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/health/live`);
    return server;
  } catch (error) {
    server.close();
    if (triesLeft <= 1) throw error;
    return listen(triesLeft - 1);
  }
}

/** Starts the real app on a free port for one test file, then runs `setup`. */
export function useApi(setup?: () => Promise<void>) {
  let server: Server;
  before(async () => {
    if (!process.env.DATABASE_URL?.includes('_test')) throw new Error('Run the tests with "npm test"');
    await bootstrap();
    server = await listen();
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await setup?.();
  });
  after(async () => {
    await EventBus.drain();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });
}

/** Delivers every event published so far, including the ones handlers publish. */
export const settle = () => EventBus.drain();

export interface ApiResult {
  status: number;
  data: any;
  headers: Headers;
  body: any;
}

export class Client {
  userId = '';
  mobileNumber = '';

  constructor(public token = '') {}

  async request(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {}
  ): Promise<ApiResult> {
    const response = await fetch(baseUrl + (path.startsWith('/health') ? path : `/api${path}`), {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json: any = await response.json();
    return { status: response.status, data: json.data, headers: response.headers, body: json };
  }

  /** Sends a request and fails the test unless it succeeds. Returns the data. */
  async ok(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<any> {
    const result = await this.request(method, path, body, headers);
    assert.ok(result.status < 300, `${method} ${path} answered ${result.status}: ${JSON.stringify(result.body)}`);
    return result.data;
  }

  async fails(status: number, method: string, path: string, body?: unknown): Promise<ApiResult> {
    const result = await this.request(method, path, body);
    assert.equal(result.status, status, `${method} ${path} answered ${result.status}: ${JSON.stringify(result.body)}`);
    assert.equal(result.body.success, false);
    return result;
  }
}

export const newMobile = () => `9${String(Date.now()).slice(-7)}${String(sequence++ % 100).padStart(2, '0')}`;

/** Signs up a new member through the real OTP flow. */
export async function signUp(firstName = 'Asha'): Promise<Client> {
  const client = new Client();
  client.mobileNumber = newMobile();
  const { devMockOtp } = await client.ok('POST', '/auth/otp/request', { mobileNumber: client.mobileNumber });
  const session = await client.ok('POST', '/auth/otp/verify', {
    mobileNumber: client.mobileNumber,
    otp: devMockOtp,
  });
  client.token = session.tokens.accessToken;
  client.userId = session.user.id;
  await client.ok('PATCH', '/users/profile', { firstName, lastName: 'Rao', acceptTerms: true });
  await client.ok('POST', '/community/rules/accept');
  return client;
}

/** Links sandbox accounts, approves a consent and waits for the first synchronisation. */
export async function linkBank(client: Client, count = 2) {
  const providerId = 'SAHAMATI_MOCK';
  const session = await client.ok('POST', '/aa/connections/initiate', { providerId });
  const found = await client.ok('POST', '/banks/discover', { providerId, correlationId: session.sessionId });
  const { accounts } = await client.ok('POST', '/banks/accounts/link', {
    providerId,
    correlationId: session.correlationId,
    accounts: found.slice(0, count).map((a: any) => ({ accountRefNumber: a.accountRefNumber })),
  });
  const consent = await client.ok('POST', '/consents/request', {
    providerId,
    accountIds: accounts.map((a: any) => a.id),
  });
  await client.ok('POST', `/consents/${consent.consentId}/approve`);
  await settle();
  return { accounts, consent };
}

export async function signUpWithBank(firstName?: string): Promise<Client> {
  const client = await signUp(firstName);
  await linkBank(client);
  return client;
}

/** A member who has finished every check needed to borrow. Records are placeholders, not real identifiers. */
export async function signUpBorrower(firstName?: string): Promise<Client> {
  const client = await signUp(firstName);
  const userId = client.userId;
  await prisma.kycVerification.createMany({
    data: ['PAN', 'AADHAAR'].map((type) => ({ userId, type, maskedValue: 'XXXX', status: 'VERIFIED_SANDBOX' })),
  });
  await prisma.linkedBankAccount.create({
    data: { userId, fipId: 'FIP_TEST', bankName: 'Test Bank', accountNumberMasked: 'XXXX', accountRefNumber: 'test' },
  });
  await prisma.autopayMandate.create({ data: { userId, provider: 'upi_autopay', status: 'ACTIVE' } });
  return client;
}

export async function makeAdmin(client: Client) {
  await prisma.user.update({ where: { id: client.userId }, data: { role: 'ADMIN' } });
}
