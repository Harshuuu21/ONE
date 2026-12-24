import { TrackingService } from '@/features/tracking/services/tracking.service';
import { api, ApiError } from '@/services/api';
import { endSession, refreshBody, startSession } from '@/services/session';
import { IS_MOBILE_APP, OneNative } from '@/lib/native';
import type { AuthUser, IdentifyResponse, OtpRequestResponse, OtpVerifyResponse } from '../types';

/** Shared account behind the "Demo Sign In" button. It works only while the API runs in sandbox mode. */
const DEMO_MOBILE = '+919000000001';

export interface ProfileUpdate {
  firstName?: string;
  lastName?: string;
  email?: string;
  nickname?: string | null;
  acceptTerms?: true;
}

/** The next person on this phone must not have their payments sent to the last one's account. */
async function leaveThisPhone() {
  if (IS_MOBILE_APP) await OneNative.disableTracking();
  await endSession();
}

export class AuthApi {
  static identify(mobileNumber: string) {
    return api.post<IdentifyResponse>('/auth/identify', { mobileNumber });
  }

  static requestOtp(mobileNumber: string) {
    return api.post<OtpRequestResponse>('/auth/otp/request', { mobileNumber });
  }

  static async verifyOtp(mobileNumber: string, otp: string) {
    const result = await api.post<OtpVerifyResponse>('/auth/otp/verify', { mobileNumber, otp });
    await startSession(result.tokens);
    return result;
  }

  /** Signs in to the demo account through the normal OTP flow and fills it with labelled demo data. */
  static async demoSignIn(): Promise<OtpVerifyResponse> {
    const { devMockOtp } = await this.requestOtp(DEMO_MOBILE);
    if (!devMockOtp) throw new ApiError('Demo sign-in is only available in sandbox mode.', 403);
    const result = await this.verifyOtp(DEMO_MOBILE, devMockOtp);
    if (!result.user.firstName || !result.user.termsAcceptedAt) {
      result.user = await this.updateProfile({ firstName: 'Demo', lastName: 'Member', acceptTerms: true });
    }
    await api.post('/demo-data/initialize');
    return result;
  }

  static getProfile() {
    return api.get<AuthUser>('/users/profile');
  }

  static updateProfile(input: ProfileUpdate) {
    return api.patch<AuthUser>('/users/profile', input);
  }

  static async deleteAccount() {
    await api.delete('/users/profile', { confirm: 'DELETE' });
    await leaveThisPhone();
  }

  static async logout() {
    // Needs the session, so it comes first
    await TrackingService.stop();
    try {
      await api.post('/auth/logout', refreshBody());
    } finally {
      await endSession();
    }
  }

  static async logoutAll() {
    await api.post('/auth/logout-all');
    await leaveThisPhone();
  }
}
