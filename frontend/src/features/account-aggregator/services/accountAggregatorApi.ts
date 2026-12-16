import { api } from '@/services/api';
import { AAConnection, AAInitiationResult, AAProvider } from '../types';

export const AccountAggregatorApi = {
  getProviders: () => api.get<AAProvider[]>('/aa/providers'),
  initiateConnection: (providerId: string) => api.post<AAInitiationResult>('/aa/connections/initiate', { providerId }),
  listConnections: () => api.get<AAConnection[]>('/aa/connections'),
  cancelConnection: (id: string, reason?: string) => api.post(`/aa/connections/${id}/cancel`, { reason }),
};
