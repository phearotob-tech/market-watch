import type { Result } from './types';
export type Change = 'status' | 'regime' | 'zone' | 'invalidation';
export function diff(prev: Result | undefined, next: Result): Change[] {
  if (!prev) return [];
  const out: Change[] = [], a = next.atr15 ?? 0;
  if (prev.status !== next.status) out.push('status');
  if (prev.regime !== next.regime && !next.stale && !prev.stale) out.push('regime');
  const z = prev.entryZone, y = next.entryZone;
  if (z && y && Math.max(Math.abs(z.low - y.low), Math.abs(z.high - y.high)) > 0.4 * a) out.push('zone');
  if (prev.invalidation != null && next.invalidation != null && Math.abs(prev.invalidation - next.invalidation) > 0.1 * a) out.push('invalidation');
  return out;
}
