import type { AdminAccount, APILog, ContactInquiry, ScraperLog, SystemHealth } from '@/types/api';

/*
 * Sample data for the /preview pages only. Every person is invented and every address ends in example.com.
 * Nothing here is read by a signed-in page.
 */

const people: [string, AdminAccount['role'], AdminAccount['tier'], boolean, boolean][] = [
  ['Sample Owner', 'SUPERADMIN', 'INSTITUTIONAL', true, true],
  ['Sample Admin', 'ADMIN', 'PRO', true, false],
  ['Example Reader One', 'USER', 'FREE', true, false],
  ['Example Reader Two', 'USER', 'FREE', false, false],
  ['Example Investor One', 'USER', 'PRO', true, true],
  ['Example Investor Two', 'USER', 'PRO', true, false],
  ['Example Analyst One', 'USER', 'INSTITUTIONAL', true, false],
  ['Example Analyst Two', 'USER', 'INSTITUTIONAL', true, true],
  ['Example Student', 'USER', 'FREE', false, false],
  ['Example Researcher', 'USER', 'FREE', true, false],
  ['Example Trustee', 'USER', 'PRO', true, false],
  ['Example Teacher', 'USER', 'FREE', true, true],
  ['Example Accountant', 'USER', 'PRO', false, false],
  ['Example Reviewer', 'ADMIN', 'FREE', true, false],
  ['Example Reader Three', 'USER', 'FREE', true, false],
  ['Example Reader Four', 'USER', 'FREE', false, false],
  ['Example Investor Three', 'USER', 'PRO', true, false],
  ['Example Reader Five', 'USER', 'FREE', true, true],
];

export const SAMPLE_ACCOUNTS: AdminAccount[] = people.map(([name, role, tier, verified, google], index) => {
  const day = String(1 + ((index * 3) % 27)).padStart(2, '0');
  const month = String(1 + (index % 12)).padStart(2, '0');
  const createdAt = `2026-${month}-${day}T06:00:00.000Z`;
  return {
    id: `sample-${index + 1}`,
    name,
    email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
    role, tier, createdAt,
    emailVerifiedAt: verified ? createdAt : null,
    googleConnected: google,
  };
});

/** The person "signed in" on the admin preview pages. */
export const SAMPLE_ADMIN = SAMPLE_ACCOUNTS[0];

export const SAMPLE_INQUIRIES: ContactInquiry[] = [
  { id: 'sample-inquiry-1', type: 'Investor', name: 'Example Investor One', email: 'example.investor.one@example.com', organization: null,
    message: 'When will the Investor plan open? I would like to follow a few companies.', createdAt: '2026-12-20T05:30:00.000Z' },
  { id: 'sample-inquiry-2', type: 'Enterprise', name: 'Example Analyst One', email: 'example.analyst.one@example.com', organization: 'Example Research Ltd',
    message: 'We are a small research team. Can several people share one workspace?', createdAt: '2026-12-18T09:10:00.000Z' },
  { id: 'sample-inquiry-3', type: 'General', name: 'Example Student', email: 'example.student@example.com', organization: 'Example University',
    message: 'Where do the screening limits come from? I want to cite the source in my project.', createdAt: '2026-12-11T12:45:00.000Z' },
];

export const SAMPLE_HEALTH: SystemHealth = {
  status: 'HEALTHY',
  timestamp: '2026-12-31T05:00:00.000Z',
  database: 'CONNECTED',
  gemini: { status: 'NOT_CHECKED', message: 'Configured; provider availability not checked' },
  services: { dataEngine: 'LIVE_FEED_UNAVAILABLE', intelligence: 'PROVIDER_NOT_CHECKED', shariah: 'LOADED' },
};

export const SAMPLE_SCRAPER_LOGS: ScraperLog[] = [
  { id: 'sample-run-1', source: 'psx-dps', status: 'SUCCESS', recordsFetched: 100, startTime: '2026-12-31T04:30:00.000Z', duration: 4200 },
  { id: 'sample-run-2', source: 'psx-dps', status: 'FAILED', recordsFetched: 0, startTime: '2026-12-30T04:30:00.000Z', duration: 8000, error: 'The source did not answer in time.' },
  { id: 'sample-run-3', source: 'psx-dps', status: 'SUCCESS', recordsFetched: 100, startTime: '2026-12-29T04:30:00.000Z', duration: 3900 },
];

export const SAMPLE_API_LOGS: APILog[] = [
  { id: 'sample-call-1', endpoint: '/api/auth/session', method: 'GET', statusCode: 200, latency: 18, timestamp: '2026-12-31T04:59:40.000Z' },
  { id: 'sample-call-2', endpoint: '/api/admin/accounts', method: 'GET', statusCode: 200, latency: 42, timestamp: '2026-12-31T04:59:12.000Z' },
  { id: 'sample-call-3', endpoint: '/api/auth/login', method: 'POST', statusCode: 401, latency: 95, timestamp: '2026-12-31T04:58:03.000Z' },
  { id: 'sample-call-4', endpoint: '/api/health', method: 'GET', statusCode: 200, latency: 9, timestamp: '2026-12-31T04:57:30.000Z' },
];
