/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Configure for AWS Amplify deployment
  trailingSlash: true,
  // Remove assetPrefix to let AWS Amplify handle asset serving automatically
  // Ensure proper JSX runtime
  experimental: {
    esmExternals: 'loose',
    // Optimize navigation performance
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },
  // Reduce prefetching to improve navigation speed
  onDemandEntries: {
    // Period (in ms) where the server will keep pages in the buffer
    maxInactiveAge: 25 * 1000,
    // Number of pages that should be kept simultaneously without being disposed
    pagesBufferLength: 2,
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      }
    }
    return config
  },
}

export default nextConfig
