import { api } from '@/services/api';
import { FinancialProfile, OnboardingCompletionResponse } from '../types';

export const FinancialIdentityApi = {
  getProfile: () => api.get<FinancialProfile>('/financial-identity/profile'),
  updateProfile: (input: Partial<FinancialProfile>) => api.put<FinancialProfile>('/financial-identity/profile', input),
  completeOnboarding: (input: FinancialProfile) =>
    api.post<OnboardingCompletionResponse>('/financial-identity/complete', input),
};
