import { api } from '@/services/api';
import { ConsentRecord, RequestConsentParams, RequestConsentResponse } from '../types';

export const ConsentApi = {
  listConsents: () => api.get<ConsentRecord[]>('/consents'),
  getConsent: (idOrHandle: string) => api.get<ConsentRecord>(`/consents/${idOrHandle}`),
  requestConsent: (params: RequestConsentParams) => api.post<RequestConsentResponse>('/consents/request', params),
  approveConsent: (idOrHandle: string) => api.post<ConsentRecord>(`/consents/${idOrHandle}/approve`),
  rejectConsent: (idOrHandle: string) => api.post<ConsentRecord>(`/consents/${idOrHandle}/reject`),
  revokeConsent: (id: string, reason?: string) => api.post<ConsentRecord>(`/consents/${id}/revoke`, { reason }),
};
