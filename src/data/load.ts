import { aggregate, completed, H1, H4, M15, samplesTo15m } from '../engine/bars';
import { analyze, expire, type Input } from '../engine/analyze';
import { CRYPTO, type Bar, type Result, type Sym } from '../engine/types';

export interface Raw { data: any; fetchedAt: number; endpoint: string }
export type Fetcher = (key: string) => Promise<Raw>;

export const httpFetcher: Fetcher = async key => {
  const r = await fetch(`/api/raw?key=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(20_000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.error) throw new Error(j?.error ?? `HTTP ${r.status}`);
  return j;
};

function num(x: unknown): number {
  const n = typeof x === 'string' && x.trim() !== '' ? Number(x) : x;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error('bad number in provider data');
  return n;
}
const list = (d: any): any[] => {
  const a = Array.isArray(d) ? d : d?.candles ?? d?.points ?? d?.data ?? d?.bars;
  if (!Array.isArray(a)) throw new Error('unexpected provider format');
  return a;
};
export const klines = (d: any): Bar[] => list(d).map(k => ({ t: num(k[0]), o: num(k[1]), h: num(k[2]), l: num(k[3]), c: num(k[4]) }));
// Rows with null prices are skipped, never filled.
export const candles = (d: any): Bar[] => list(d).filter(k => k.o != null && k.h != null && k.l != null && k.c != null)
  .map(k => ({ t: num(k.t) * 1000, o: num(k.o), h: num(k.h), l: num(k.l), c: num(k.c) }));

export async function loadCrypto(sym: Sym, f: Fetcher): Promise<Input> {
  const [m15, h1, h4, d1, tick] = await Promise.all(['15m', '1h', '4h', '1d', '24h'].map(i => f(`bn:${sym}:${i}`)));
  const bars = klines(m15.data);
  if (!bars.length) throw new Error('empty data');
  return {
    symbol: sym, kind: 'crypto', m15: bars, h1: klines(h1.data), h4: klines(h4.data), d1: klines(d1.data),
    price: bars[bars.length - 1].c, quoteAt: m15.fetchedAt, change24hPct: num(tick.data.priceChangePercent),
    sourceStale: false, fetchedAt: m15.fetchedAt, sourceName: 'Binance market data (public)',
    endpoints: [m15, h1, h4, d1, tick].map(x => x.endpoint),
  };
}

const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/** Union by open time; bars built from the live samples win where both exist. */
const fill = (history: Bar[], live: Bar[]) =>
  [...new Map([...history, ...live].map(b => [b.t, b])).values()].sort((a, b) => a.t - b.t);

export async function loadGold(f: Fetcher, now: number): Promise<Input> {
  const [spot, intra, hist, day, fine] = await Promise.all([
    f('mc:gold'), f('xaus:intraday'),
    f('xaus:1h').catch(() => null), f('xaus:1d').catch(() => null), f('xaus:15m').catch(() => null),
  ]);
  const price = num(spot.data.price), quoteAt = Date.parse(spot.data.timestamp);
  if (!Number.isFinite(quoteAt)) throw new Error('gold quote has no timestamp');
  const pts = list(intra.data).filter(x => x.p != null).map(x => ({ t: num(x.t) * 1000, p: num(x.p) }));
  let m15 = samplesTo15m(pts);
  let h1i = aggregate(m15, H1);
  const notes = ['GOLD_SAMPLED'];
  let h4: Bar[] = [], d1: Bar[] = [], h1c: Bar[] = [], blocked: string | undefined;

  if (hist) try { h1c = candles(hist.data); } catch { h1c = []; }
  // The history feed must agree with the 5-minute feed, or it is not used (it could be a futures series).
  const byHour = new Map(completed(h1i, H1, now).map(b => [b.t, b.c]));
  const gaps = h1c.filter(b => byHour.has(b.t)).map(b => Math.abs(b.c / byHour.get(b.t)! - 1));
  const agrees = gaps.length >= 6 && median(gaps) <= 0.003;
  if (agrees) {
    // 4H history comes from XAUS 1h candles: 48 h of intraday gives only 12 four-hour bars.
    h4 = aggregate(completed(h1c, H1, now), H4);
    // After a weekend, 48 h of samples is too short. Older bars come from the real 15m and 1h history.
    if (fine) try {
      const c15 = completed(candles(fine.data), M15, now);
      const at = new Map(m15.map(b => [b.t, b.c]));
      const d = c15.filter(b => at.has(b.t)).map(b => Math.abs(b.c / at.get(b.t)! - 1));
      if (d.length >= 12 && median(d) <= 0.003) m15 = fill(c15, m15);
    } catch { /* keep the sampled bars only */ }
    h1i = fill(completed(h1c, H1, now), h1i);
    if (day) try { d1 = candles(day.data); } catch { d1 = []; }
  } else notes.push('GOLD_HISTORY_UNVERIFIED');
  if (!d1.length) notes.push('DAILY_LIMITED');

  const lastPt = pts.length ? Math.max(...pts.map(x => x.t)) : 0;
  if (lastPt && Math.abs(price / pts.find(x => x.t === lastPt)!.p - 1) > 0.005) blocked = 'GOLD_SOURCES_DIFFER';
  const dayAgo = [...(agrees ? h1c : h1i)].reverse().find(b => b.t + H1 <= now - 86_400_000);
  const change24 = dayAgo && now - 86_400_000 - (dayAgo.t + H1) < 2 * H1 ? Math.round((price / dayAgo.c - 1) * 10000) / 100 : null;
  return {
    symbol: 'XAUUSD', kind: 'gold', m15, h1: h1i, h4, d1, price,
    quoteAt: Math.min(quoteAt, lastPt ? lastPt + M15 : quoteAt), change24hPct: change24,
    sourceStale: spot.data.stale === true, fetchedAt: intra.fetchedAt,
    sourceName: 'MetalCharts spot + XAUS bars', notes, blocked,
    endpoints: [spot, intra, hist, day, fine].flatMap(x => (x ? [x.endpoint] : [])),
  };
}

export interface Run { at: number; results: Partial<Record<Sym, Result>>; errors: Partial<Record<Sym, string>>; bars: Partial<Record<Sym, Record<string, Bar[]>>>; ideas?: Run['results'] } // ideas = last non-stale result

/** A failed instrument keeps its previous result, stripped of actionable prices. */
export async function runAll(symbols: Sym[], f: Fetcher, previous: Run | null, now: number, showShorts: boolean): Promise<Run> {
  const run: Run = { at: now, results: {}, errors: {}, bars: {}, ideas: { ...previous?.ideas } };
  await Promise.all(symbols.map(async sym => {
    try {
      const input = CRYPTO.includes(sym) ? await loadCrypto(sym, f) : await loadGold(f, now);
      run.results[sym] = analyze(input, { now, showShorts, previous: previous?.ideas?.[sym] });
      if (!run.results[sym]!.stale) run.ideas![sym] = run.results[sym];
      run.bars[sym] = { '15m': input.m15.slice(-96), '1H': input.h1.slice(-96), '4H': input.h4.slice(-96), '1D': input.d1.slice(-96) };
    } catch (e) {
      run.errors[sym] = e instanceof Error ? e.message : String(e);
      const old = previous?.results[sym];
      if (old) { run.results[sym] = expire(old, now, true); if (previous!.bars[sym]) run.bars[sym] = previous!.bars[sym]; }
    }
  }));
  return run;
}

export const nextRunAt = (now: number) => (Math.floor(now / M15) + 1) * M15 + 5_000; // +5 s so the bar has closed
