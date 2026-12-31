/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Next 16 otherwise writes its own AGENTS.md here; this project maintains its own instructions.
  agentRules: false,
  experimental: { agentUpgrade: false },
  ...(process.env.NEXT_DIST_DIR && { distDir: process.env.NEXT_DIST_DIR }),
  // Pages rendered on request (dashboards, previews) read the research articles from disk, so ship them with the server.
  outputFileTracingIncludes: { '/*': ['./content/research/**/*'], '/**/*': ['./content/research/**/*'] },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.psx.com.pk',
      },
    ],
  },
  // Site and API share one address, so the SameSite=Lax sign-in cookie works. `next build` fixes this value.
  rewrites: async () => process.env.API_ORIGIN
    ? [{ source: '/api/:path*', destination: `${process.env.API_ORIGIN}/:path*` }]
    : [],
  // Old addresses. These run before the middleware, so a signed-out visitor is then asked to sign in for the new page.
  redirects: async () => [
    { source: '/terminal', destination: '/dashboard', permanent: true },
    { source: '/health', destination: '/admin/system', permanent: true },
  ],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        {
          key: 'X-Content-Type-Options',
          value: 'nosniff',
        },
        {
          key: 'X-Frame-Options',
          value: 'SAMEORIGIN',
        },
      ],
    },
  ],
};

module.exports = nextConfig;
