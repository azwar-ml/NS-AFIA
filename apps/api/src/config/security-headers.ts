import helmet from 'helmet';

/**
 * Security headers for an API that answers JSON and never serves a page.
 * - Content-Security-Policy: nothing may load and nothing may frame an answer.
 * - X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy: no-referrer.
 * - Strict-Transport-Security only in production, where the host serves HTTPS. Subdomains are left out on purpose:
 *   the website forwards /api to this server, so the header reaches the browser under the website's own address.
 * Helmet's other defaults stay on (for example it removes X-Powered-By).
 */
export function apiSecurityHeaders(production = process.env.NODE_ENV === 'production') {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    hsts: production ? { maxAge: 31536000, includeSubDomains: false } : false,
  });
}
