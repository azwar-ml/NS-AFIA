import { PLAN_IDS, planName, type PlanId } from '@ns-afia/plan-rules';
import type { User } from '@/types/api';

export type Role = User['role'];
export const ROLES: Role[] = ['USER', 'ADMIN', 'SUPERADMIN'];

const ROLE_NAMES: Record<Role, string> = { USER: 'Member', ADMIN: 'Administrator', SUPERADMIN: 'Super administrator' };
export const roleName = (role: Role) => ROLE_NAMES[role] ?? role;

/** Plan names come from the shared rules package, never typed by hand. */
export const planLabel = (plan: string) => (PLAN_IDS.includes(plan as PlanId) ? planName(plan as PlanId) : plan);
export { PLAN_IDS };
export type { PlanId };

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' });
const DATE_TIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Karachi',
});

/** A date in Pakistan time. Fixed locale and time zone, so the server and the browser write the same text. */
export function formatDate(value: string | Date | null | undefined, withTime = false): string {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return withTime ? `${DATE_TIME.format(date)} PKT` : DATE.format(date);
}
