import { api, ApiError } from '@/services/api';
import type { AuthUser, IdentifyResponse, OtpRequestResponse, OtpVerifyResponse } from '../types';

/** Tells the Next.js proxy that a session exists. It is only a hint: the API checks the real session. */
const SIGNED_IN_COOKIE = 'one_signed_in';
/** Shared account behind the "Demo Sign In" button. It works only while the API runs in sandbox mode. */
const DEMO_MOBILE = '+919000000001';

export function markSignedIn(isSignedIn: boolean) {
  document.cookie = `${SIGNED_IN_COOKIE}=${isSignedIn ? 1 : ''}; path=/; max-age=${isSignedIn ? 30 * 86400 : 0}; SameSite=Lax`;
}

export const hasSignedInHint = () => document.cookie.includes(`${SIGNED_IN_COOKIE}=1`);

export class AuthApi {
  static identify(mobileNumber: string) {
    return api.post<IdentifyResponse>('/auth/identify', { mobileNumber });
  }

  static requestOtp(mobileNumber: string) {
    return api.post<OtpRequestResponse>('/auth/otp/request', { mobileNumber });
  }

  static async verifyOtp(mobileNumber: string, otp: string) {
    const result = await api.post<OtpVerifyResponse>('/auth/otp/verify', { mobileNumber, otp });
    markSignedIn(true);
    return result;
  }

  /** Signs in to the demo account through the normal OTP flow and fills it with labelled demo data. */
  static async demoSignIn(): Promise<OtpVerifyResponse> {
    const { devMockOtp } = await this.requestOtp(DEMO_MOBILE);
    if (!devMockOtp) throw new ApiError('Demo sign-in is only available in sandbox mode.', 403);
    const result = await this.verifyOtp(DEMO_MOBILE, devMockOtp);
    if (!result.user.firstName) {
      result.user = await this.updateProfile({ firstName: 'Demo', lastName: 'Member' });
    }
    await api.post('/demo-data/initialize');
    return result;
  }

  static getProfile() {
    return api.get<AuthUser>('/users/profile');
  }

  static updateProfile(input: { firstName?: string; lastName?: string; email?: string }) {
    return api.patch<AuthUser>('/users/profile', input);
  }

  static async deleteAccount() {
    await api.delete('/users/profile', { confirm: 'DELETE' });
    markSignedIn(false);
  }

  static async logout() {
    markSignedIn(false);
    await api.post('/auth/logout');
  }

  static async logoutAll() {
    await api.post('/auth/logout-all');
    markSignedIn(false);
  }
}
