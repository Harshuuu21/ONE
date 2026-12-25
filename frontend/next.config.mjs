/** `npm run build:mobile` sets this. The Android app carries plain files, so there is no server in it. */
const isMobile = process.env.NEXT_PUBLIC_MOBILE_APP === 'true'

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Docker image runs the self-contained server. Local builds do not need it.
  output: isMobile ? 'export' : process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  trailingSlash: isMobile,
  // Files named `*.web.ts` need a server, so only the website gets them
  pageExtensions: isMobile ? ['tsx', 'ts'] : ['web.tsx', 'web.ts', 'tsx', 'ts'],
  poweredByHeader: false,
  ...(!isMobile && { headers: async () => [{ source: '/:path*', headers: SECURITY_HEADERS }] }),
  // One address for the website and the API, so its cookies stay first-party
  ...(process.env.API_PROXY_URL && {
    rewrites: async () => [{ source: '/api/:path*', destination: `${process.env.API_PROXY_URL}/api/:path*` }],
  }),
  images: {
    unoptimized: true,
  },
}

export default nextConfig
