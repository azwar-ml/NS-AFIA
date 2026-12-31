/** Small display helpers for the research section. No server-only import: safe in client components. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-08-06" becomes "6 Aug 2026". Text that is not an ISO date is returned unchanged. */
export function formatResearchDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return iso;
  return `${Number(match[3])} ${month} ${match[1]}`;
}

/** 7 becomes "7 min read". */
export function readingTimeLabel(minutes: number): string {
  const whole = Math.max(1, Math.round(minutes));
  return `${whole} min read`;
}

/**
 * The "data as of" value is kept as the article states it, for example
 * "2026-08-12 22:50 PKT" or "2026-08-31 post-close PKT". Only the leading
 * date is reformatted: "12 Aug 2026, 22:50 PKT".
 */
export function formatDataAsOf(value: string): string {
  const text = value.trim();
  const match = /^(\d{4}-\d{2}-\d{2})(.*)$/.exec(text);
  if (!match) return text;
  const rest = match[2].trim();
  const date = formatResearchDate(match[1]);
  return rest ? `${date}, ${rest}` : date;
}
