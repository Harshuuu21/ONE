import type { CapacitorConfig } from '@capacitor/cli';

/** Set by `npm run build:mobile`. A plain http address is only for a test server on this computer. */
const isLocalServer = (process.env.NEXT_PUBLIC_API_URL ?? '').startsWith('http://');

const config: CapacitorConfig = {
  appId: 'app.one',
  appName: 'ONE',
  webDir: 'out',
  // The screens and the server must both use http, or both https
  server: { androidScheme: isLocalServer ? 'http' : 'https' },
  // MainActivity leaves room for the bars and the keyboard
  android: { adjustMarginsForEdgeToEdge: 'disable', backgroundColor: '#fbfaf6' },
};

export default config;
