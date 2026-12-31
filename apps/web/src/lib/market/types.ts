/** Shared types for the daily KSE-100 table. The numbers come from PSX; none are invented. */

export interface MarketRow {
  symbol: string;
  name: string;
  /** Previous close (PSX calls it LDCP), in rupees. */
  previousClose: number;
  /** Price at the time of reading, in rupees. */
  price: number;
  /** Change in rupees against the previous close. */
  change: number;
  /** Change in percent against the previous close. */
  changePercent: number;
  /** Weight in the KSE-100 index, in percent. */
  indexWeight: number;
  /** Shares traded. */
  volume: number;
  /** Free float in million shares: the PSX column FREEFLOAT (M). */
  freeFloatMillions: number;
  /**
   * Free-float market value in million rupees: the PSX column MARKET CAP (M).
   * PSX works it out as the price times the free-float shares, so it is not the value of the whole company.
   */
  marketCapMillions: number;
  /** https://dps.psx.com.pk/company/SYMBOL */
  psxUrl: string;
}

/** A company shown without prices, used when no checked data is available. */
export interface MarketName {
  symbol: string;
  name: string;
  psxUrl: string;
}

export type MarketSnapshot =
  | {
      status: 'ok';
      /** The top companies by index weight, largest first. */
      rows: MarketRow[];
      /** When PSX was read, ISO 8601 in UTC. */
      readAt: string;
      /** The same moment for people, for example "31 Dec 2026, 10:02 PKT". */
      readAtLabel: string;
      /** Karachi trading day the reading belongs to, yyyy-mm-dd. */
      tradingDay: string;
      /** True when today's reading failed and an earlier good result is shown. */
      stale: boolean;
      sourceUrl: string;
    }
  | {
      status: 'unavailable';
      /** The 15 fallback companies, names and PSX links only. */
      names: MarketName[];
      /** Which step of the last reading failed, for example "request: ETIMEDOUT". For diagnosis, not for readers. */
      reason: string;
      sourceUrl: string;
    };
