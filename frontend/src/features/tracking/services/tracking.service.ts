import { IS_MOBILE_APP, OneNative, type NativeTracking } from '@/lib/native';
import { api, API_BASE } from '@/services/api';

export interface TrackingStatus {
  /** The server takes made-up payments, so tracking can be tried without a bank. */
  isPractice: boolean;
  devices: { id: string; name: string; lastSeenAt: string | null; createdAt: string }[];
  lastAlertAt: string | null;
  thisMonth: { method: string; count: number }[];
  /** Payments in another currency whose rupee amount is not known yet. */
  needsReview: { id: string; title: string; originalAmount: number; originalCurrency: string; date: string }[];
}

export const TrackingService = {
  getStatus: () => api.get<TrackingStatus>('/capture/status'),
  removePhone: (id: string) => api.delete<TrackingStatus>(`/capture/devices/${id}`),

  /** What this phone may read. Null outside the Android app. */
  getPhone: (): Promise<NativeTracking | null> => (IS_MOBILE_APP ? OneNative.getTracking() : Promise.resolve(null)),

  /** Gives this phone a token that can only send payments, then starts listening. */
  async start(): Promise<NativeTracking> {
    const { installId, name } = await OneNative.getPhone();
    const { token } = await api.post<{ deviceId: string; token: string }>('/capture/devices', { installId, name });
    return OneNative.enableTracking({ token, apiUrl: API_BASE });
  },

  /** Stops listening first, so it works offline too, then takes this phone off the account. */
  async stop(): Promise<void> {
    if (!IS_MOBILE_APP) return;
    await OneNative.disableTracking();
    const { installId } = await OneNative.getPhone();
    await api.delete(`/capture/devices/${installId}`).catch(() => undefined);
  },
};
