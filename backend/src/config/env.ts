import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_JWT_SECRET = 'one_access_secret_key_change_in_production';
const DEFAULT_REFRESH_SECRET = 'one_refresh_secret_key_change_in_production';

const list = (value: string | undefined) =>
  (value || '').split(',').map((v) => v.trim()).filter(Boolean);

/** Reads "9876543210:482913,..." into number and code. Refuses to guess when an entry is wrong. */
export function parseTesters(value: string | undefined): Map<string, string> {
  return new Map(
    list(value).map((entry, i) => {
      const match = /^(?:\+?91)?(\d{10})\s*:\s*(\d{6})$/.exec(entry);
      if (!match) throw new Error(`INVITED_TESTERS entry ${i + 1} must look like 9876543210:482913`);
      return [`+91${match[1]}`, match[2]];
    })
  );
}

/** One sign-in code for every number, so nothing is spent on SMS while testing. */
export function parseTestCode(value: string | undefined): string {
  const code = (value || '').trim();
  if (code && !/^\d{6}$/.test(code)) throw new Error('TEST_LOGIN_CODE must be 6 digits');
  return code;
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';

export const ENV = {
  PORT: process.env.PORT || '5000',
  /** The network address to listen on. Empty means every one; a server behind a proxy uses 127.0.0.1. */
  HOST: process.env.HOST || undefined,
  NODE_ENV,
  IS_PRODUCTION: NODE_ENV === 'production',
  /**
   * Sandbox mode enables simulated SMS, KYC, bank linking, demo data and demo peers.
   * On by default outside production; in production it has to be switched on explicitly.
   */
  SANDBOX_MODE: process.env.SANDBOX_MODE
    ? process.env.SANDBOX_MODE === 'true'
    : NODE_ENV !== 'production',
  CLIENT_URL,
  /** Extra browser origins allowed to call the API, comma separated. */
  EXTRA_CLIENT_URLS: list(process.env.EXTRA_CLIENT_URLS),
  /** Proxies in front of the server. Without it every visitor behind a host's proxy shares one rate limit. */
  TRUST_PROXY_HOPS: parseInt(process.env.TRUST_PROXY_HOPS || '0', 10),
  /** Private testing: with no SMS provider, only these numbers can sign in, each with its own code. */
  INVITED_TESTERS: parseTesters(process.env.INVITED_TESTERS),
  /** Lets any number sign in with this code and shows it on screen. Refused on a public server. */
  TEST_LOGIN_CODE: parseTestCode(process.env.TEST_LOGIN_CODE),
  DATABASE_URL: process.env.DATABASE_URL || '',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  JWT_SECRET: process.env.JWT_SECRET || DEFAULT_JWT_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || DEFAULT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_DAYS: parseInt(process.env.JWT_REFRESH_EXPIRES_DAYS || '30', 10),

  // WebAuthn / FIDO2 Passkey config
  RP_NAME: process.env.RP_NAME || 'ONE Financial Assistant',
  RP_ID: process.env.RP_ID || 'localhost',
  ORIGIN: process.env.ORIGIN || CLIENT_URL,

  // One-time passwords
  /** Fixed OTP accepted in sandbox mode only. Empty disables it. */
  OTP_SANDBOX_CODE: process.env.OTP_SANDBOX_CODE || '',
  OTP_EXPIRES_MINUTES: parseInt(process.env.OTP_EXPIRES_MINUTES || '5', 10),
  OTP_MAX_ATTEMPTS: parseInt(process.env.OTP_MAX_ATTEMPTS || '3', 10),
  OTP_COOLDOWN_SECONDS: parseInt(process.env.OTP_COOLDOWN_SECONDS || '45', 10),
};

/** Stops a production process from starting with missing or publicly known secrets. */
export function assertProductionConfig() {
  if (!ENV.DATABASE_URL) throw new Error('DATABASE_URL is required');
  if (!ENV.IS_PRODUCTION) return;
  if (ENV.JWT_SECRET === DEFAULT_JWT_SECRET || ENV.JWT_REFRESH_SECRET === DEFAULT_REFRESH_SECRET) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be set to private values in production');
  }
  // Both of these tell the sign-in code to whoever asks, so anyone could open any account
  if (!/^http:\/\/localhost(:\d+)?$/.test(ENV.CLIENT_URL)) {
    if (ENV.SANDBOX_MODE) throw new Error('SANDBOX_MODE must be off on a public server');
    if (ENV.TEST_LOGIN_CODE) throw new Error('TEST_LOGIN_CODE must be empty on a public server');
  }
}

/** True when a browser origin may call this API. Any localhost port is allowed in development. */
export function isAllowedOrigin(origin: string): boolean {
  if (origin === ENV.CLIENT_URL || ENV.EXTRA_CLIENT_URLS.includes(origin)) return true;
  return !ENV.IS_PRODUCTION && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}
