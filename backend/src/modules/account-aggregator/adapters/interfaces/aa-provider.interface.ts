import { AAProviderMetadata, DiscoveredAccount } from '../../types/index.js';

/**
 * What ONE needs from an Account Aggregator. A licensed provider is added by implementing
 * this interface (with signed requests and verified callbacks) and registering it in the factory.
 * PINs and OTPs are entered on the provider's own page and never pass through ONE.
 */
export interface AAProvider {
  readonly metadata: AAProviderMetadata;
  /** Page where the member reviews a linking or consent request. */
  gatewayUrl(params: Record<string, string>): string;
  discoverAccounts(userId: string): Promise<DiscoveredAccount[]>;
}
