/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Don't bundle Puppeteer/Chromium — they're server-only and break Turbopack resolution
  serverExternalPackages: ['puppeteer-core', '@sparticuz/chromium', 'puppeteer'],
  // Configure for AWS Amplify deployment
  trailingSlash: true,
  // Remove assetPrefix to let AWS Amplify handle asset serving automatically
  // Ensure proper JSX runtime
  experimental: {
    // Optimize navigation performance
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },
  // Optimize page caching for faster navigation
  onDemandEntries: {
    // Period (in ms) where the server will keep pages in the buffer
    maxInactiveAge: 60 * 1000, // Increased from 25s to 60s
    // Number of pages that should be kept simultaneously without being disposed
    pagesBufferLength: 5, // Increased from 2 to 5 for better navigation performance
  },
  // Set empty turbopack config to silence warning (we're using --webpack flag in dev script)
  turbopack: {},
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
