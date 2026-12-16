import { BadRequestError, ServiceUnavailableError } from '../../../../shared/errors/index.js';
import { AAProviderMetadata } from '../../types/index.js';
import { AAProvider } from '../interfaces/aa-provider.interface.js';
import { SandboxAAProvider } from './sandbox.provider.js';

const IMPLEMENTED: AAProvider[] = [new SandboxAAProvider()];

const NOT_CONNECTED = 'Not connected yet. It needs a registered financial information user and API credentials.';

/** Licensed aggregators ONE could connect to once it is registered with them. */
const PLANNED: AAProviderMetadata[] = [
  {
    id: 'SETU',
    name: 'Setu Account Aggregator',
    shortName: 'Setu',
    logoUrl: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?w=100&auto=format&fit=crop&q=80',
    description: NOT_CONNECTED,
    supportedFIPsCount: 0,
    isAvailable: false,
    isSandbox: false,
  },
  {
    id: 'ONEMONEY',
    name: 'OneMoney Account Aggregator',
    shortName: 'OneMoney',
    logoUrl: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=100&auto=format&fit=crop&q=80',
    description: NOT_CONNECTED,
    supportedFIPsCount: 0,
    isAvailable: false,
    isSandbox: false,
  },
];

export class AAProviderFactory {
  static list(): AAProviderMetadata[] {
    return [...IMPLEMENTED.map((p) => p.metadata), ...PLANNED];
  }

  /** Returns a provider that can be used right now; never falls back to a simulated one. */
  static get(providerId: string): AAProvider {
    const id = providerId.trim().toUpperCase();
    const provider = IMPLEMENTED.find((p) => p.metadata.id === id);
    if (provider?.metadata.isAvailable) return provider;
    const known = this.list().find((p) => p.id === id);
    if (!known) throw new BadRequestError('Unknown Account Aggregator');
    throw new ServiceUnavailableError(`${known.name} is not available`);
  }
}
