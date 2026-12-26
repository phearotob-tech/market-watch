import { atr, ema, percentileRank, rsi, swings } from './indicators';
import { completed, D1, H1, H4, M15 } from './bars';
import { narrate } from './narrate';
import type { Bar, Regime, Result, Side, Status, Sym } from './types';

export const STALE_MS = 20 * 60_000;
// Tunable constants. The brief did not fix these numbers.
const FLAT_ATR = 0.5;      // 4H |EMA20-EMA50| below this many ATR = RANGE
const DISAGREE_ATR = 0.5;  // 15m EMA20 this far under EMA50 = fights the 4H trend

export interface Input {
  symbol: Sym; kind: 'crypto' | 'gold';
  m15: Bar[]; h1: Bar[]; h4: Bar[]; d1: Bar[]; // may include the forming bar
  price: number; quoteAt: number; change24hPct: number | null;
  sourceStale: boolean; fetchedAt: number; sourceName: string; endpoints: string[];
  notes?: string[]; blocked?: string; // blocked = conflict code that forces STAND_ASIDE
}
export interface Options { now: number; showShorts: boolean; previous?: Result | null }

const last = <T,>(a: T[]) => a[a.length - 1];
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Mirror prices so the short side reuses the long rules exactly. */
const mirror = (b: Bar[]): Bar[] => b.map(x => ({ t: x.t, o: -x.o, h: -x.l, l: -x.h, c: -x.c }));

function regimeOf(h4: Bar[]): Regime {
  if (h4.length < 50) return 'UNKNOWN';
  const c = h4.map(x => x.c), e20 = last(ema(c, 20)), e50 = last(ema(c, 50)), a = last(atr(h4));
  if (Math.abs(e20 - e50) < FLAT_ATR * a) return 'RANGE';
  const s = swings(h4);
  const [h0, h1] = s.highs.slice(-2), [l0, l1] = s.lows.slice(-2);
  const lhll = h1 < h0 && l1 < l0, hhhl = h1 > h0 && l1 > l0;
  if (last(c) > e50 && e20 > e50 && !lhll) return 'TREND_UP';
  if (last(c) < e50 && e20 < e50 && !hhhl) return 'TREND_DOWN';
  return 'RANGE';
}
function dailyBias(d1: Bar[]): 'up' | 'down' | 'mixed' | 'limited' {
  if (d1.length < 50) return 'limited';
  const c = d1.map(x => x.c), e20 = last(ema(c, 20)), e50 = last(ema(c, 50));
  return last(c) > e50 && e20 > e50 ? 'up' : last(c) < e50 && e20 < e50 ? 'down' : 'mixed';
}

interface Side15 {
  status: 'WATCH' | 'STAND_ASIDE' | 'NO_TRADE';
  zone?: { low: number; high: number }; invalidation?: number; targets?: number[]; rr?: number;
  reasons: string[]; conflicts: string[]; agreement: number; counter: boolean;
}

/** Long-side rules. For shorts the caller passes mirrored bars and price. */
function longSetup(m15: Bar[], h1: Bar[], price: number, regime: Regime, daily: string): Side15 {
  const c = m15.map(x => x.c), e20 = last(ema(c, 20)), e50 = last(ema(c, 50)), a = last(atr(m15));
  const r = rsi(c), r0 = last(r), rPrev = r[r.length - 2], a1 = last(atr(h1));
  const reasons: string[] = [], conflicts: string[] = [];
  const counter = daily === 'down';
  if (counter) conflicts.push('COUNTER_TREND');
  const notChasing = price - e20 <= 1.2 * a;
  notChasing ? reasons.push('PULLBACK') : conflicts.push('CHASING');
  const rsiOk = r0 <= 70 && ((r0 >= 38 && r0 <= 62) || (rPrev < 40 && r0 > rPrev));
  rsiOk ? reasons.push('RSI_OK') : conflicts.push('RSI_OUT');

  const lows1 = swings(h1).lows.slice(-12).filter(l => l - 0.25 * a1 <= price);
  const demand = lows1.length ? Math.max(...lows1) : null;
  let zone: { low: number; high: number } | undefined;
  if (demand !== null) {
    const low = Math.max(Math.min(e20, e50), demand - 0.25 * a1);
    const high = Math.min(Math.max(e20, e50), demand + 0.5 * a1);
    if (high > low) zone = { low, high };
  }
  zone ? reasons.push('ZONE_OVERLAP') : conflicts.push('NO_ZONE');

  let invalidation: number | undefined, targets: number[] = [], rr: number | undefined;
  if (zone) {
    const sl = swings(m15).lows.slice(-20).filter(l => l <= zone!.high);
    invalidation = Math.min(zone.low, sl.length ? Math.max(...sl) : zone.low) - 0.3 * a;
    targets = [...new Set(swings(h1).highs.filter(h => h > zone!.high && h > price))].sort((x, y) => x - y).slice(0, 2);
    const mid = (zone.low + zone.high) / 2;
    if (targets.length) rr = (targets[0] - mid) / (mid - invalidation);
    if (rr === undefined) conflicts.push('NO_TARGET');
    else (rr >= 1.5 ? reasons : conflicts).push(rr >= 1.5 ? 'RR_OK' : 'RR_LOW');
  }
  const checks = [regime === 'TREND_UP', daily === 'up', notChasing, !!zone, rsiOk, (rr ?? 0) >= 1.5];
  const agreement = Math.round((100 * checks.filter(Boolean).length) / checks.length);
  const base = { reasons, conflicts, agreement, counter };

  if (e50 - e20 > DISAGREE_ATR * a && last(c) < e50) { conflicts.push('TF_DISAGREE'); return { status: 'STAND_ASIDE', ...base }; }
  if (!zone || !notChasing || !rsiOk || (rr ?? 0) < 1.5) return { status: 'NO_TRADE', ...base };
  if (price <= invalidation!) { conflicts.push('BELOW_INVALIDATION'); return { status: 'NO_TRADE', ...base }; }
  return { status: 'WATCH', zone, invalidation, targets, rr, ...base };
}

export function analyze(input: Input, opt: Options): Result {
  const { now } = opt;
  const m15 = completed(input.m15, M15, now), h1 = completed(input.h1, H1, now);
  const h4 = completed(input.h4, H4, now), d1 = completed(input.d1, D1, now);
  const barClose = m15.length ? last(m15).t + M15 : 0;
  const dataAt = Math.min(barClose, input.quoteAt);
  const stale = input.sourceStale || now - dataAt > STALE_MS;
  const res: Result = {
    symbol: input.symbol, kind: input.kind, asOf: new Date(now).toISOString(), timezone: 'Asia/Phnom_Penh',
    price: input.price,
    change15mPct: m15.length > 1 ? r2((last(m15).c / m15[m15.length - 2].c - 1) * 100) : null,
    change24hPct: input.change24hPct,
    regime: 'UNKNOWN', status: 'STAND_ASIDE', entryZone: null, invalidation: null, riskZone: null,
    targets: [], riskReward: null, agreement: null, reasons: [], conflicts: [...(input.notes ?? [])],
    plainKhmer: '', plainEnglish: '',
    source: { name: input.sourceName, fetchedAt: new Date(input.fetchedAt).toISOString(), barSize: '15m' },
    stale, atr15: null, dataAt, endpoints: input.endpoints,
  };
  const done = (status: Status) => { res.status = status; return narrate(res); };
  if (stale) { res.conflicts.push('STALE'); return done('DATA_STALE'); }

  res.regime = regimeOf(h4);
  const a = m15.length > 14 ? last(atr(m15)) : NaN;
  res.atr15 = Number.isFinite(a) ? a : null;
  let shock = false;
  if (m15.length > 15) {
    const atrs = atr(m15), prevAtr = atrs[atrs.length - 2];
    shock = last(m15).h - last(m15).l > 2.5 * prevAtr || percentileRank(atrs, 200) >= 90;
    if (atrs.filter(Number.isFinite).length < 200) res.conflicts.push('ATR_SHORT_HISTORY');
  }

  // Did the previous watch idea break?
  const p = opt.previous;
  if (p?.invalidation != null && ['BUY_WATCH', 'SELL_WATCH', 'SHORT_WATCH'].includes(p.status)) {
    const long = p.status === 'BUY_WATCH';
    const since = input.m15.filter(b => b.t + M15 > Date.parse(p.asOf));
    const extreme = long ? Math.min(input.price, ...since.map(b => b.l)) : Math.max(input.price, ...since.map(b => b.h));
    if (long ? extreme <= p.invalidation : extreme >= p.invalidation) {
      if (shock) res.regime = 'SHOCK';
      res.invalidation = p.invalidation; res.conflicts.push('BROKE_INVALIDATION');
      return done('INVALIDATED');
    }
  }
  if (shock) { res.regime = 'SHOCK'; res.conflicts.push('SHOCK'); return done('STAND_ASIDE'); }
  if (input.blocked) { res.conflicts.push(input.blocked); return done('STAND_ASIDE'); }
  if (res.regime === 'UNKNOWN' || m15.length < 60 || h1.length < 20) { res.conflicts.push('NOT_ENOUGH_DATA'); return done('STAND_ASIDE'); }

  const daily = dailyBias(d1);
  res.conflicts.push(...(daily === 'limited' ? ['DAILY_LIMITED'] : []));
  if (d1.length >= 50 && d1.length < 200) res.conflicts.push('NO_EMA200');
  res.reasons.push(`REGIME_${res.regime}`, `DAILY_${daily.toUpperCase()}`);
  if (d1.length >= 200) res.reasons.push(input.price > last(ema(d1.map(x => x.c), 200)) ? 'ABOVE_EMA200' : 'BELOW_EMA200');

  const cap = (n: number, counter: boolean) => Math.min(n, counter ? 40 : 100, res.regime === 'RANGE' ? 45 : 100);
  const setWatch = (side: Side, low: number, high: number, inv: number) => {
    res.entryZone = { low, high, side };
    res.invalidation = inv;
    res.riskZone = side === 'buy'
      ? { low: inv, high: low, reasonCode: 'BELOW_ENTRY' }
      : { low: high, high: inv, reasonCode: 'ABOVE_ZONE' };
  };

  // Exit-long watch
  const c = m15.map(x => x.c), e20 = last(ema(c, 20)), r0 = last(rsi(c));
  if (res.regime === 'TREND_UP' || res.regime === 'RANGE') {
    const supplies = [h1, h4].flatMap(b => {
      const at = last(atr(b));
      return swings(b).highs.slice(-12).map(h => ({ low: h - 0.5 * at, high: h + 0.25 * at }));
    });
    const inSupply = supplies.filter(s => input.price >= s.low && input.price <= s.high).sort((x, y) => x.low - y.low)[0];
    const stretched = r0 > 72 && input.price - e20 > 1.5 * a;
    if (inSupply || stretched) {
      const band = inSupply ?? supplies.filter(s => s.high >= input.price).sort((x, y) => x.low - y.low)[0];
      if (inSupply) res.reasons.push('IN_SUPPLY');
      if (stretched) res.reasons.push('STRETCHED');
      if (!band) { res.conflicts.push('NO_ZONE'); return done('NO_TRADE'); }
      setWatch('sell', band.low, band.high, band.high + 0.3 * a);
      const checks = [!!inSupply, r0 > 72, input.price - e20 > 1.5 * a, daily !== 'up'];
      res.agreement = cap(Math.round((100 * checks.filter(Boolean).length) / checks.length), false);
      return done('SELL_WATCH');
    }
  }

  if (res.regime === 'TREND_UP') {
    const s = longSetup(m15, h1, input.price, res.regime, daily);
    res.reasons.push(...s.reasons); res.conflicts.push(...s.conflicts);
    res.agreement = cap(s.agreement, s.counter);
    if (s.status !== 'WATCH') return done(s.status);
    setWatch('buy', s.zone!.low, s.zone!.high, s.invalidation!);
    res.targets = s.targets!; res.riskReward = r2(s.rr!);
    return done('BUY_WATCH');
  }

  if (res.regime === 'TREND_DOWN' && opt.showShorts) {
    const flip = daily === 'up' ? 'down' : daily === 'down' ? 'up' : daily;
    const s = longSetup(mirror(m15), mirror(h1), -input.price, 'TREND_UP', flip);
    res.reasons.push(...s.reasons); res.conflicts.push(...s.conflicts, 'SHORT_RISK');
    res.agreement = cap(s.agreement, s.counter);
    if (s.status !== 'WATCH') return done(s.status);
    const low = -s.zone!.high, high = -s.zone!.low, inv = -s.invalidation!;
    res.entryZone = { low, high, side: 'short' };
    res.invalidation = inv;
    res.riskZone = { low: high, high: inv, reasonCode: 'ABOVE_ENTRY' };
    res.targets = s.targets!.map(x => -x); res.riskReward = r2(s.rr!);
    return done('SHORT_WATCH');
  }

  res.conflicts.push(res.regime === 'RANGE' ? 'RANGE_NO_ZONE' : 'DOWNTREND_NO_LONG');
  return done('STAND_ASIDE');
}

/** Strip every actionable number. Used for old or cached results. */
export function expire(r: Result, now: number, force = false): Result {
  if (r.stale || (!force && now - r.dataAt <= STALE_MS)) return r;
  return narrate({ ...r, stale: true, status: 'DATA_STALE', entryZone: null, invalidation: null, riskZone: null,
    targets: [], riskReward: null, agreement: null, reasons: [], conflicts: ['STALE'] });
}
