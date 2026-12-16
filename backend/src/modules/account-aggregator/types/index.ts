import { AccountType } from '@prisma/client';

export interface AAProviderMetadata {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string;
  description: string;
  supportedFIPsCount: number;
  isAvailable: boolean;
  isSandbox: boolean;
}

export interface DiscoveredAccount {
  fipId: string;
  bankName: string;
  accountType: AccountType;
  accountNumberMasked: string;
  accountRefNumber: string;
  balance: number;
}
