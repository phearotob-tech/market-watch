import type { Bar } from './types';
export const M15 = 900_000, H1 = 3_600_000, H4 = 14_400_000, D1 = 86_400_000;

export const completed = (b: Bar[], dur: number, now: number) => b.filter(x => x.t + dur <= now);

/** Aggregate smaller OHLC bars into bigger UTC-aligned buckets. */
export function aggregate(b: Bar[], dur: number, minCount = 1): Bar[] {
  const out: (Bar & { n: number })[] = [];
  for (const x of b) {
    const t = Math.floor(x.t / dur) * dur;
    const last = out[out.length - 1];
    if (last && last.t === t) { last.h = Math.max(last.h, x.h); last.l = Math.min(last.l, x.l); last.c = x.c; last.n++; }
    else out.push({ ...x, t, n: 1 });
  }
  return out.filter(x => x.n >= minCount).map(({ n, ...x }) => x);
}

/** 5-minute price samples -> 15m bars. A bucket needs at least 2 samples. */
export const samplesTo15m = (p: { t: number; p: number }[]) =>
  aggregate([...p].sort((a, b) => a.t - b.t).map(s => ({ t: s.t, o: s.p, h: s.p, l: s.p, c: s.p })), M15, 2);
