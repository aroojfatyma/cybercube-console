/** @type {import('next').NextConfig} */
const nextConfig = {
  // Redirect legacy root-level CubeSight (EASM) routes to /cubesight/* for URL consistency
  async redirects() {
    return [
      { source: '/assets', destination: '/cubesight/assets', permanent: true },
      { source: '/assets/:path*', destination: '/cubesight/assets/:path*', permanent: true },
      { source: '/technologies', destination: '/cubesight/technologies', permanent: true },
      { source: '/technologies/:path*', destination: '/cubesight/technologies/:path*', permanent: true },
      { source: '/issues', destination: '/cubesight/findings', permanent: true },
      { source: '/issues/:path*', destination: '/cubesight/findings/:path*', permanent: true },
      { source: '/risk-profile', destination: '/cubesight/risk-profile', permanent: true },
      { source: '/risk-profile/:path*', destination: '/cubesight/risk-profile/:path*', permanent: true },
      { source: '/remediation', destination: '/cubesight/remediation', permanent: true },
      { source: '/remediation/:path*', destination: '/cubesight/remediation/:path*', permanent: true },
      { source: '/monitoring', destination: '/cubesight/uptime-monitoring', permanent: true },
      { source: '/monitoring/:path*', destination: '/cubesight/uptime-monitoring/:path*', permanent: true },
      { source: '/dns', destination: '/cubesight/dns-monitoring', permanent: true },
      { source: '/dns/:path*', destination: '/cubesight/dns-monitoring/:path*', permanent: true },
      { source: '/defacement', destination: '/cubesight/defacement-monitoring', permanent: true },
      { source: '/defacement/:path*', destination: '/cubesight/defacement-monitoring/:path*', permanent: true },
      { source: '/emerging-risks', destination: '/cubesight/emerging-risks', permanent: true },
      { source: '/emerging-risks/:path*', destination: '/cubesight/emerging-risks/:path*', permanent: true },
      { source: '/vendor-risk', destination: '/cubesight/vendor-risk', permanent: true },
      { source: '/vendor-risk/:path*', destination: '/cubesight/vendor-risk/:path*', permanent: true },
      { source: '/compliance', destination: '/cubesight/compliance', permanent: true },
      { source: '/compliance/:path*', destination: '/cubesight/compliance/:path*', permanent: true },
      { source: '/reports', destination: '/cubesight/risk-reports', permanent: true },
      { source: '/reports/:path*', destination: '/cubesight/risk-reports/:path*', permanent: true },
      { source: '/reporting', destination: '/cubesight/reporting', permanent: true },
      { source: '/reporting/:path*', destination: '/cubesight/reporting/:path*', permanent: true },
    ]
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // Do not block production builds on ESLint (lint stays available via npm run lint)
  eslint: {
    ignoreDuringBuilds: true,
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
  // Client stub for Node built-ins when using Turbopack (`next build` default). `next dev --webpack` still uses webpack below.
  turbopack: {
    resolveAlias: {
      fs: { browser: './lib/node-browser-stub.js' },
      net: { browser: './lib/node-browser-stub.js' },
      tls: { browser: './lib/node-browser-stub.js' },
    },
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
