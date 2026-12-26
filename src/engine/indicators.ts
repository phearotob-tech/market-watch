import type { Bar } from './types';

/** EMA seeded with the SMA of the first n values. NaN until defined. */
export function ema(v: number[], n: number): number[] {
  const out = v.map(() => NaN);
  if (v.length < n) return out;
  let e = v.slice(0, n).reduce((a, b) => a + b, 0) / n;
  out[n - 1] = e;
  const k = 2 / (n + 1);
  for (let i = n; i < v.length; i++) out[i] = e = v[i] * k + e * (1 - k);
  return out;
}

export function rsi(c: number[], n = 14): number[] {
  const out = c.map(() => NaN);
  if (c.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; g += Math.max(d, 0); l += Math.max(-d, 0); }
  g /= n; l /= n;
  const val = () => (l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l));
  out[n] = val();
  for (let i = n + 1; i < c.length; i++) {
    const d = c[i] - c[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n;
    l = (l * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = val();
  }
  return out;
}

export function atr(b: Bar[], n = 14): number[] {
  const out = b.map(() => NaN);
  if (b.length <= n) return out;
  const tr = (i: number) => Math.max(b[i].h - b[i].l, Math.abs(b[i].h - b[i - 1].c), Math.abs(b[i].l - b[i - 1].c));
  let a = 0;
  for (let i = 1; i <= n; i++) a += tr(i);
  out[n] = a /= n;
  for (let i = n + 1; i < b.length; i++) out[i] = a = (a * (n - 1) + tr(i)) / n;
  return out;
}

/** Fractal swings, 2 bars each side. A swing is only known once 2 later bars have completed. */
export function swings(b: Bar[]): { highs: number[]; lows: number[] } {
  const highs: number[] = [], lows: number[] = [];
  for (let i = 2; i < b.length - 2; i++) {
    const left = [b[i - 2], b[i - 1]], right = [b[i + 1], b[i + 2]];
    // strict on the left, ties allowed on the right, so a flat double top counts once
    if (left.every(x => b[i].h > x.h) && right.every(x => b[i].h >= x.h)) highs.push(b[i].h);
    if (left.every(x => b[i].l < x.l) && right.every(x => b[i].l <= x.l)) lows.push(b[i].l);
  }
  return { highs, lows };
}

/** Percent of the last `window` values that are <= the latest value. */
export function percentileRank(v: number[], window = 200): number {
  const s = v.filter(Number.isFinite).slice(-window);
  if (!s.length) return NaN;
  const last = s[s.length - 1];
  return (100 * s.filter(x => x < last).length) / s.length;
}
