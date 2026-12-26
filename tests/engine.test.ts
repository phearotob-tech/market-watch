import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atr, ema, rsi, swings } from '../src/engine/indicators';
import { analyze, expire, type Input } from '../src/engine/analyze';
import { aggregate, D1, H1, H4, M15, samplesTo15m } from '../src/engine/bars';
import { fmt } from '../src/engine/format';
import { diff } from '../src/engine/diff';
import { loadGold, runAll, nextRunAt, type Fetcher } from '../src/data/load';
import { get, resetCache } from '../server/proxy';
import type { Bar } from '../src/engine/types';

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const NOW = Date.UTC(2026, 11, 26, 8, 0, 5);

test('EMA matches hand calculation', () => {
  // seed = mean(1,2,3) = 2, k = 0.5 -> 3, 4
  assert.deepEqual(ema([1, 2, 3, 4, 5], 3).slice(2), [2, 3, 4]);
});
test('Wilder RSI matches hand calculation', () => {
  // n=2, changes +2,-1,+3: seed g=1 l=.5 -> 66.67; then g=2 l=.25 -> 88.89
  const r = rsi([10, 12, 11, 14], 2);
  close(r[2], 100 - 100 / 3); close(r[3], 100 - 100 / 9);
});
test('Wilder ATR matches hand calculation', () => {
  const b = [[10, 8, 9], [12, 9, 11], [13, 10, 12], [15, 14, 14]].map(([h, l, c], t) => ({ t, o: c, h, l, c }));
  // TR: 3, 3, 3 ; n=2: seed 3, then (3+3)/2 = 3
  assert.deepEqual(atr(b, 2).slice(2), [3, 3]);
});
test('swings need two bars each side', () => {
  const b = [1, 2, 5, 2, 1].map((h, t) => ({ t, o: h, h, l: h - 1, c: h }));
  assert.deepEqual(swings(b).highs, [5]);
  assert.deepEqual(swings(b.slice(0, 4)).highs, []);
});
test('5-minute samples become 15-minute bars', () => {
  const s = [0, 1, 2, 3].map(i => ({ t: i * 300_000, p: 10 + i }));
  assert.deepEqual(samplesTo15m(s), [{ t: 0, o: 10, h: 12, l: 10, c: 12 }]); // lone 4th sample is not a bar
});

/** Path through [index, price] anchors, ending at the last completed bar before NOW. */
function path(anchors: [number, number][], dur: number, wick: number, now = NOW): Bar[] {
  const c: number[] = [];
  for (let k = 1; k < anchors.length; k++) {
    const [i0, p0] = anchors[k - 1], [i1, p1] = anchors[k];
    for (let i = i0; i < i1; i++) c.push(p0 + ((p1 - p0) * (i - i0)) / (i1 - i0));
  }
  c.push(anchors[anchors.length - 1][1]);
  const end = Math.floor(now / dur) * dur;
  return c.map((x, i) => { const o = i ? c[i - 1] : x; return { t: end - (c.length - i) * dur, o, h: Math.max(o, x) + wick, l: Math.min(o, x) - wick, c: x }; });
}
const trend = (dur: number) => path(Array.from({ length: 24 }, (_, k) => [k * 10, 60 + k * 2 + (k % 2 ? 6 : 0)] as [number, number]), dur, 0.5);

// 15m: climb, zig-zag, then pull back to the EMA band
function pullback15(): Bar[] {
  const a: [number, number][] = [[0, 90], [200, 100]];
  for (let k = 0; k < 8; k++) a.push([208 + k * 16, 101.6 + k * 0.25], [216 + k * 16, 100.4 + k * 0.25]);
  a.push([336, 104], [342, 102.5], [346, 103.2], [352, 102.8]);
  return path(a, M15, 0.25);
}
const h1Fixture = () => path([[0, 92], [30, 108], [50, 102.7], [56, 104.5], [62, 103]], H1, 0.2);
function input(over: Partial<Input> = {}): Input {
  const m15 = pullback15();
  return { symbol: 'BTCUSDT', kind: 'crypto', m15, h1: h1Fixture(), h4: trend(H4), d1: trend(D1), price: m15[m15.length - 1].c,
    quoteAt: NOW, change24hPct: 1, sourceStale: false, fetchedAt: NOW, sourceName: 'fixture', endpoints: [], ...over };
}
const run = (i: Input, showShorts = false, previous?: any) => analyze(i, { now: NOW, showShorts, previous });

test('trend-up pullback gives BUY_WATCH with zone, invalidation and R:R', () => {
  const r = run(input());
  assert.equal(r.status, 'BUY_WATCH', JSON.stringify([r.regime, r.conflicts]));
  assert.ok(r.entryZone && r.entryZone.low < r.entryZone.high);
  assert.ok(r.invalidation! < r.entryZone!.low);
  assert.ok(r.riskReward! >= 1.5);
});
test('chasing far above EMA20 gives no buy', () => {
  const r = run(input({ price: 106 }));
  assert.notEqual(r.status, 'BUY_WATCH'); assert.equal(r.entryZone?.side === 'buy', false);
});
test('SHOCK stands aside with nothing to act on', () => {
  const m15 = pullback15(); const l = m15[m15.length - 1]; m15[m15.length - 1] = { ...l, h: l.c + 8, l: l.c - 8 };
  const r = run(input({ m15 }));
  assert.deepEqual([r.regime, r.status, r.entryZone, r.invalidation, r.riskZone, r.agreement], ['SHOCK', 'STAND_ASIDE', null, null, null, null]);
});
test('old timestamp gives DATA_STALE and hides prices', () => {
  const r = run(input({ quoteAt: NOW - 21 * 60_000 }));
  assert.deepEqual([r.status, r.entryZone, r.invalidation, r.agreement, r.stale], ['DATA_STALE', null, null, null, true]);
});
test('a cached result expires as time passes', () => {
  assert.equal(expire(run(input()), NOW + 25 * 60_000).status, 'DATA_STALE');
});
test('price through the old invalidation gives INVALIDATED', () => {
  const first = run(input());
  const r = run(input({ price: first.invalidation! - 0.01 }), false, first);
  assert.equal(r.status, 'INVALIDATED'); assert.ok(r.plainKhmer.includes('គំនិតមុននេះខុសហើយ'));
  assert.ok(diff(first, r).includes('status'));
});
test('short watch appears only with the switch on', () => {
  const flip = (b: Bar[]) => b.map(x => ({ t: x.t, o: 200 - x.o, h: 200 - x.l, l: 200 - x.h, c: 200 - x.c }));
  const base = input();
  const down = input({ m15: flip(base.m15), h1: flip(base.h1), h4: flip(base.h4), d1: flip(base.d1), price: 200 - base.price });
  assert.equal(run(down).status, 'STAND_ASIDE');
  const s = run(down, true);
  assert.equal(s.status, 'SHORT_WATCH'); assert.ok(s.invalidation! > s.entryZone!.high);
});
test('Khmer template uses only numbers from the result', () => {
  const stale = run(input({ sourceStale: true }));
  for (const r of [run(input()), stale, run(input({ price: 106 }))]) {
    const allowed = [r.price, r.invalidation, r.entryZone?.low, r.entryZone?.high].filter((x): x is number => x != null).map(fmt);
    for (const n of r.plainKhmer.match(/\d[\d,.]*\d|\d/g) ?? []) assert.ok(allowed.includes(n), `${n} not in object`);
    assert.doesNotMatch(r.plainKhmer, /[០-៩]|ធានាចំណេញ|ប្រាកដថាឡើង|សញ្ញាមាស|ចូលឥឡូវ|all-in|100%/);
    const sentences = r.plainKhmer.split('។').filter(s => s.trim()).length;
    assert.ok(sentences >= 4 && sentences <= 6, `${sentences} sentences`);
  }
});

const rows = (b: Bar[]) => b.map(x => [x.t, String(x.o), String(x.h), String(x.l), String(x.c)]);
const fake: Fetcher = async key => {
  const i = key.split(':')[2];
  const data = i === '24h' ? { priceChangePercent: '1.2' } : rows(({ '15m': pullback15(), '1h': h1Fixture(), '4h': trend(H4), '1d': trend(D1) } as any)[i]);
  return { data, fetchedAt: NOW, endpoint: key };
};
test('network failure keeps the previous snapshot, marked old', async () => {
  const good = await runAll(['BTCUSDT'], fake, null, NOW, false);
  const bad = await runAll(['BTCUSDT'], async () => { throw new Error('offline'); }, good, NOW + 1000, false);
  const r = bad.results.BTCUSDT!;
  assert.equal(bad.errors.BTCUSDT, 'offline'); assert.equal(r.price, good.results.BTCUSDT!.price);
  assert.deepEqual([r.stale, r.status, r.entryZone], [true, 'DATA_STALE', null]);
});
test('gold end to end: stale weekend quote', async () => {
  const m15 = path([[0, 2000], [150, 2010]], M15, 1, NOW - 10 * H1);
  const g: Fetcher = async key => ({ fetchedAt: NOW, endpoint: key, data:
    key === 'mc:gold' ? { price: 2010, timestamp: new Date(NOW - 10 * H1).toISOString(), stale: false }
    : key === 'xaus:intraday' ? { points: m15.flatMap(b => [0, 1, 2].map(k => ({ t: b.t / 1000 + k * 300, p: b.c }))) }
    : { candles: aggregate(m15, H1).map(b => ({ ...b, t: b.t / 1000 })) } });
  const r = (await runAll(['XAUUSD'], g, null, NOW, false)).results.XAUUSD!;
  assert.equal(r.status, 'DATA_STALE'); assert.equal(r.price, 2010);
});
test('schedule targets the quarter-hour', () => {
  assert.equal(nextRunAt(Date.UTC(2026, 0, 1, 10, 7)), Date.UTC(2026, 0, 1, 10, 15, 5));
});
test('proxy caches per slot and retries only once', async () => {
  resetCache(); let n = 0;
  const ok = (async () => (n++, new Response('{}'))) as typeof fetch;
  await get('mc:gold', 1000, ok); await get('mc:gold', 2000, ok); assert.equal(n, 1);
  resetCache(); n = 0;
  await assert.rejects(get('mc:gold', 1000, (async () => (n++, new Response('', { status: 429 }))) as typeof fetch));
  assert.equal(n, 2);
  await assert.rejects(get('mc:gold', 2000, ok)); // cool-down after failure
});

test('invalidation is still detected after an outage, including a wick in the forming bar', async () => {
  const good = await runAll(['BTCUSDT'], fake, null, NOW, false);
  const inv = good.results.BTCUSDT!.invalidation!;
  const down = await runAll(['BTCUSDT'], async () => { throw new Error('offline'); }, good, NOW + 1000, false);
  const wick: Fetcher = async key => {
    const r = await fake(key);
    if (key.endsWith(':15m')) r.data = [...r.data, [Math.floor(NOW / M15) * M15, '102.8', '102.9', String(inv - 1), '102.8']];
    return r;
  };
  const back = await runAll(['BTCUSDT'], wick, down, NOW + 2000, false);
  assert.equal(back.results.BTCUSDT!.status, 'INVALIDATED');
});

test('gold uses history after a weekend, only when it agrees with the live samples', async () => {
  const hist = path([[0, 2000], [400, 2000]], M15, 1);
  const live = hist.slice(-28); // 7 hours since the market reopened
  const feed = (shift: number): Fetcher => async key => {
    const rows = (b: Bar[]) => ({ candles: b.map(x => ({ t: x.t / 1000, o: x.o + shift, h: x.h + shift, l: x.l + shift, c: x.c + shift })) });
    const data = key === 'mc:gold' ? { price: 2000, timestamp: new Date(NOW).toISOString(), stale: false }
      : key === 'xaus:intraday' ? { points: live.flatMap(b => [0, 1, 2].map(k => ({ t: b.t / 1000 + k * 300, p: b.c }))) }
      : key === 'xaus:15m' ? rows(hist) : key === 'xaus:1h' ? rows(aggregate(hist, H1)) : rows([]);
    return { data, fetchedAt: NOW, endpoint: key };
  };
  const ok = await loadGold(feed(0), NOW);
  assert.ok(ok.m15.length >= 200 && ok.h1.length >= 20);
  const off = await loadGold(feed(50), NOW);
  assert.equal(off.m15.length, 28);
});
