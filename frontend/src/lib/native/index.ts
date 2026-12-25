import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/** True in the Android app. Fixed at build time, so the web build carries none of the phone screens. */
export const IS_MOBILE_APP = process.env.NEXT_PUBLIC_MOBILE_APP === 'true';

export interface NativeSession {
  accessToken: string;
  refreshToken: string;
}

export interface NativeTracking {
  /** The member turned tracking on in this app. */
  isEnabled: boolean;
  canReadSms: boolean;
  canReadNotifications: boolean;
  /** Payments found on this phone and still waiting to be sent. */
  waiting: number;
}

export interface ScannedReceipt {
  amount: number | null;
  merchant: string | null;
  /** YYYY-MM-DD */
  date: string | null;
}

/** The Android half of ONE. See `android/app/src/main/java/app/one/OneNativePlugin.java`. */
interface OneNativePlugin {
  getSession(): Promise<Partial<NativeSession>>;
  setSession(session: NativeSession): Promise<void>;
  clearSession(): Promise<void>;

  /** Matches the phone's own bars to the app's theme. */
  setTheme(input: { isDark: boolean }): Promise<void>;

  getPhone(): Promise<{ installId: string; name: string }>;
  getTracking(): Promise<NativeTracking>;
  requestSms(): Promise<NativeTracking>;
  /** Opens the phone's own settings page. The member turns the switch on there. */
  openNotificationAccess(): Promise<void>;
  enableTracking(input: { token: string; apiUrl: string }): Promise<NativeTracking>;
  disableTracking(): Promise<NativeTracking>;
  /** Handles a made-up bank message like one that just arrived. */
  tryMessage(input: { sender: string; text: string }): Promise<{ wasFound: boolean }>;

  /** Reads a photo on the phone. The photo is deleted afterwards and never leaves the phone. */
  readReceipt(input: { path: string }): Promise<ScannedReceipt>;
  /** What the home-screen widget or a shortcut asked the app to open, if anything. */
  takeLaunchAction(): Promise<{ action: 'cash' | 'scan' | null }>;

  addListener(event: 'synced' | 'launchAction', listener: () => void): Promise<PluginListenerHandle>;
}

export const OneNative = registerPlugin<OneNativePlugin>('OneNative');
