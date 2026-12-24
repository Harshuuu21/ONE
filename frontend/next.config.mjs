/** `npm run build:mobile` sets this. The Android app carries plain files, so there is no server in it. */
const isMobile = process.env.NEXT_PUBLIC_MOBILE_APP === 'true'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Docker image runs the self-contained server. Local builds do not need it.
  output: isMobile ? 'export' : process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  trailingSlash: isMobile,
  // Files named `*.web.ts` need a server, so only the website gets them
  pageExtensions: isMobile ? ['tsx', 'ts'] : ['web.tsx', 'web.ts', 'tsx', 'ts'],
  images: {
    unoptimized: true,
  },
}

export default nextConfig
