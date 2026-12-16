import { api } from '@/services/api';

export interface SetupStatus {
  isSandbox: boolean;
  mobileVerified: boolean;
  profileComplete: boolean;
  panVerified: boolean;
  aadhaarVerified: boolean;
  identityVerified: boolean;
  bankLinked: boolean;
  linkedAccounts: number;
  consentActive: boolean;
  mandateActive: boolean;
  passkeyEnabled: boolean;
  financialProfileComplete: boolean;
  preferencesSaved: boolean;
}

export type NotificationCategory = 'FINANCE' | 'GOALS' | 'TRIPS' | 'COMMUNITY' | 'LENDING';

export interface Preferences {
  notifications: { push: boolean; email: boolean; sms: boolean; categories: Record<NotificationCategory, boolean> };
  privacy: { shareAnonymousInsights: boolean; showOnLeaderboard: boolean; personalisedAssistant: boolean };
  permissions: Record<string, boolean>;
}

export interface PreferencesUpdate {
  notifications?: Partial<Omit<Preferences['notifications'], 'categories'>> & {
    categories?: Partial<Preferences['notifications']['categories']>;
  };
  privacy?: Partial<Preferences['privacy']>;
  permissions?: Record<string, boolean>;
}

export interface Mandate {
  id: string;
  provider: 'upi_autopay' | 'emandate';
  status: string;
  maxAmount: number;
}

export interface ReputationProfile {
  score: number;
  max: number;
  title: string;
  percentile: number;
  facets: { label: string; value: number; note: string }[];
  milestones: { id: string; title: string; unlocked: boolean }[];
  history: { id: string; dimension: string; points: number; reason: string; scoreAfter: number; createdAt: string }[];
}

export const SettingsService = {
  getSetupStatus: () => api.get<SetupStatus>('/settings/setup-status'),
  completeSetup: () => api.post<SetupStatus>('/settings/setup-status/complete'),
  getPreferences: () => api.get<Preferences>('/settings/preferences'),
  updatePreferences: (input: PreferencesUpdate) => api.patch<Preferences>('/settings/preferences', input),
  verifyIdentity: (type: 'PAN' | 'AADHAAR', value: string) => api.post('/settings/identity', { type, value }),
  getReputation: () => api.get<ReputationProfile>('/reputation'),

  /** Creates and confirms a sandbox repayment mandate. No real bank mandate is set up. */
  async setupAutopay(provider: Mandate['provider']) {
    const mandate = await api.post<Mandate>('/settings/autopay', { provider });
    return api.post<Mandate>(`/settings/autopay/${mandate.id}/confirm`);
  },
};
