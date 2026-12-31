/**
 * The walkthrough video may live on another secure address (NEXT_PUBLIC_WALKTHROUGH_VIDEO_URL).
 * Then that one address is added to the places a video may come from.
 */
function walkthroughVideoOrigin() {
  const address = (process.env.NEXT_PUBLIC_WALKTHROUGH_VIDEO_URL ?? '').trim();
  if (!address.startsWith('https://')) return '';
  try {
    return new URL(address).origin;
  } catch {
    return '';
  }
}

/**
 * Content-Security-Policy for the website: everything comes from the site's own address.
 * - Next.js puts page data in inline scripts and components set inline styles, so both need 'unsafe-inline'.
 * - Fonts, the hero video and images are files of this site. Images may also be data: or blob: addresses.
 * - The browser calls /api on this same address, so connect-src stays 'self'.
 * - The development server also needs 'unsafe-eval' and a WebSocket for reloading.
 */
function contentSecurityPolicy() {
  const development = process.env.NODE_ENV !== 'production';
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `media-src 'self' ${walkthroughVideoOrigin()}`.trim(),
    `connect-src 'self'${development ? ' ws: wss:' : ''}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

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
        {
          key: 'Referrer-Policy',
          value: 'strict-origin-when-cross-origin',
        },
        {
          // The site uses none of these device features, so no page and no embedded frame may ask for them.
          key: 'Permissions-Policy',
          value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
        },
        {
          // REPORT-ONLY: the browser writes each violation in its console and blocks nothing.
          // It stays report-only until every page has been checked on the live site with no violation.
          // Only then rename the key to Content-Security-Policy.
          key: 'Content-Security-Policy-Report-Only',
          value: contentSecurityPolicy(),
        },
      ],
    },
  ],
};

module.exports = nextConfig;
