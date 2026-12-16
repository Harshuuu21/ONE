import { createHash } from 'node:crypto';
import { ENV } from '../../../../config/env.js';
import { AAProviderMetadata, DiscoveredAccount } from '../../types/index.js';
import { AAProvider } from '../interfaces/aa-provider.interface.js';

const BANKS = [
  { fipId: 'FIP_HDFC', bankName: 'HDFC Bank', accountType: 'SAVINGS', min: 60_000, max: 180_000 },
  { fipId: 'FIP_ICICI', bankName: 'ICICI Bank', accountType: 'SAVINGS', min: 40_000, max: 150_000 },
  { fipId: 'FIP_SBI', bankName: 'State Bank of India', accountType: 'SAVINGS', min: 25_000, max: 90_000 },
  { fipId: 'FIP_AXIS', bankName: 'Axis Bank', accountType: 'CHECKING', min: 15_000, max: 70_000 },
] as const;

/** Invented accounts for development. The same member always gets the same accounts and balances. */
export class SandboxAAProvider implements AAProvider {
  readonly metadata: AAProviderMetadata = {
    id: 'SAHAMATI_MOCK',
    name: 'ONE Account Aggregator Sandbox',
    shortName: 'AA Sandbox',
    logoUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100&auto=format&fit=crop&q=80',
    description: 'Simulated banks and balances for trying the linking and consent flow. No real bank is contacted.',
    supportedFIPsCount: BANKS.length,
    isAvailable: ENV.SANDBOX_MODE,
    isSandbox: true,
  };

  gatewayUrl(params: Record<string, string>) {
    return `${ENV.CLIENT_URL}/aa-gateway?${new URLSearchParams({ providerId: this.metadata.id, ...params })}`;
  }

  async discoverAccounts(userId: string): Promise<DiscoveredAccount[]> {
    return BANKS.map(({ min, max, ...bank }) => {
      const seed = createHash('sha256').update(`${userId}:${bank.fipId}`).digest();
      const digits = String(seed.readUInt16BE(0) % 10_000).padStart(4, '0');
      return {
        ...bank,
        accountNumberMasked: `XXXXXXXX${digits}`,
        accountRefNumber: `SANDBOX_${seed.toString('hex').slice(0, 16)}`,
        balance: min + (seed.readUInt32BE(2) % (max - min)),
      };
    });
  }
}
