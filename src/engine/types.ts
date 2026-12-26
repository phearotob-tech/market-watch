export interface Bar { t: number; o: number; h: number; l: number; c: number } // t = open time, ms UTC
export type Regime = 'TREND_UP' | 'TREND_DOWN' | 'RANGE' | 'SHOCK' | 'UNKNOWN';
export type Status = 'BUY_WATCH' | 'SELL_WATCH' | 'SHORT_WATCH' | 'STAND_ASIDE' | 'NO_TRADE' | 'INVALIDATED' | 'DATA_STALE';
export type Side = 'buy' | 'sell' | 'short';
export type Sym = 'XAUUSD' | 'BTCUSDT' | 'ETHUSDT' | 'SOLUSDT' | 'BNBUSDT' | 'XRPUSDT';
export const CRYPTO: Sym[] = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT'];

export interface Result {
  symbol: Sym; kind: 'crypto' | 'gold';
  asOf: string; timezone: 'Asia/Phnom_Penh';
  price: number; change15mPct: number | null; change24hPct: number | null;
  regime: Regime; status: Status;
  entryZone: { low: number; high: number; side: Side } | null;
  invalidation: number | null;
  riskZone: { low: number; high: number; reasonCode: string } | null;
  targets: number[];
  riskReward: number | null;
  agreement: number | null;
  reasons: string[]; conflicts: string[];
  plainKhmer: string; plainEnglish: string;
  source: { name: string; fetchedAt: string; barSize: string };
  stale: boolean;
  // extras beyond the required shape
  atr15: number | null;
  dataAt: number; // ms: oldest of last completed 15m close and quote time
  endpoints: string[];
}
