/** @type {import('next').NextConfig} */
const nextConfig = {
  // The Docker image runs the self-contained server. Local builds do not need it.
  output: process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  images: {
    unoptimized: true,
  },
}

export default nextConfig
