import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { api } from '@/services/api';
import type { AuthTokens, AuthUser } from '../types';
import { startSession } from '@/services/session';

/** Runs the browser's passkey prompt and explains a cancelled one in plain words. */
async function prompt<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if ((error as Error).name === 'NotAllowedError') throw new Error('The passkey request was cancelled or timed out.');
    throw error;
  }
}

export class PasskeyApi {
  static isSupported(): boolean {
    return typeof window !== 'undefined' && browserSupportsWebAuthn();
  }

  static async registerPasskey(deviceName?: string) {
    if (!this.isSupported()) throw new Error('This browser or device does not support passkeys.');
    const optionsJSON = await api.post<PublicKeyCredentialCreationOptionsJSON>('/auth/passkey/register/options');
    const response = await prompt(() => startRegistration({ optionsJSON }));
    return api.post<{ success: boolean }>('/auth/passkey/register/verify', { response, deviceName });
  }

  static async loginWithPasskey(mobileNumber?: string): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    if (!this.isSupported()) throw new Error('This browser or device does not support passkeys.');
    const optionsJSON = await api.post<PublicKeyCredentialRequestOptionsJSON>('/auth/passkey/login/options', { mobileNumber });
    const response = await prompt(() => startAuthentication({ optionsJSON }));
    const result = await api.post<{ user: AuthUser; tokens: AuthTokens }>('/auth/passkey/login/verify', { response });
    await startSession(result.tokens);
    return result;
  }
}
