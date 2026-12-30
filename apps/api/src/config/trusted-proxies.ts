/**
 * Exact number of proxies between the visitor and this API, from TRUST_PROXY_HOPS.
 * 0 = visitors connect directly. 1 = only the Next.js /api forward (local, Compose). A hosted site adds
 * one for each load balancer. Too low counts all visitors as one; too high lets a visitor fake an address.
 */
export function trustedProxyHops(value = process.env.TRUST_PROXY_HOPS): number {
  const hops = Number(value || 0);
  if (!Number.isInteger(hops) || hops < 0 || hops > 5) {
    throw new Error('TRUST_PROXY_HOPS must be a whole number from 0 to 5');
  }
  return hops;
}
