/** Shared by the preview layout (server) and the preview shell (browser). Sample people only: none of them is a real account. */
import { planName } from '@ns-afia/plan-rules';
import type { PlanId } from '@ns-afia/plan-rules';
import { SAMPLE_ADMIN } from '@/components/app-pages/sample-data';

export type PreviewKind = 'free' | 'investor' | 'admin';
export const PREVIEW_KINDS: PreviewKind[] = ['free', 'investor', 'admin'];

const PEOPLE: Record<PreviewKind, { name: string; email: string; role: 'USER' | 'ADMIN' | 'SUPERADMIN'; plan: PlanId }> = {
  free: { name: 'Sample Reader', email: 'reader@example.com', role: 'USER', plan: 'FREE' },
  investor: { name: 'Sample Investor', email: 'investor@example.com', role: 'USER', plan: 'PRO' },
  // The same person as the first row of the sample users list, so the top bar, the account menu and the Users page agree.
  admin: { name: SAMPLE_ADMIN.name ?? 'Sample Owner', email: SAMPLE_ADMIN.email, role: SAMPLE_ADMIN.role, plan: SAMPLE_ADMIN.tier },
};

export function samplePerson(kind: PreviewKind) {
  const person = PEOPLE[kind];
  return { ...person, planName: planName(person.plan) };
}

/**
 * Where a link of the real app goes inside a preview.
 * The home goes to the preview's own home, public pages stay as they are, and any other page opens only when the
 * preview has it: /market-overview is /preview/free/market-overview, /admin/users is /preview/admin/users.
 * Null means "show it as plain text".
 */
export function previewHref(kind: PreviewKind, pages: string[], href: string): string | null {
  if (href === (kind === 'admin' ? '/admin' : '/dashboard')) return `/preview/${kind}`;
  if (href === '/research' || href.startsWith('/research/') || href === '/pricing') return href;
  const rest = kind === 'admin' && href.startsWith('/admin/') ? href.slice('/admin'.length) : href;
  const candidate = `/preview/${kind}${rest}`;
  return pages.includes(candidate) ? candidate : null;
}
