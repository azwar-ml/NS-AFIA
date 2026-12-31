/** Site paths for the market pages. No imports, so client components can use it. */

/** The NS-AFIA page of one company, for example /markets/UBL. */
export const companyPath = (symbol: string) => `/markets/${encodeURIComponent(symbol)}`;
