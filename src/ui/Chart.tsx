import { fmt } from '../engine/format';
import type { Bar, Result } from '../engine/types';

export function Chart({ bars, dur, result, labels }: { bars: Bar[]; dur: number; result: Result; labels: { entry: string; risk: string; inv: string } }) {
  const view = bars.slice(-48);
  if (!view.length) return null;
  const W = 390, H = 280, R = 78, z = result.entryZone, risk = result.riskZone, inv = result.invalidation;
  const extra = [z?.low, z?.high, inv, ...result.targets].filter((x): x is number => x != null);
  const lo = Math.min(...view.map(b => b.l), ...extra), hi = Math.max(...view.map(b => b.h), ...extra);
  const pad = (hi - lo) * 0.06 || 1;
  const y = (v: number) => H - ((v - lo + pad) / (hi - lo + 2 * pad)) * H;
  const step = (W - R) / view.length;
  const band = (a: number, b: number, cls: string) => <rect className={cls} x={0} width={W - R} y={y(b)} height={Math.max(2, y(a) - y(b))} />;
  const line = (v: number, cls: string, label: string) => (
    <g className={cls}>
      <line x1={0} x2={W - R} y1={y(v)} y2={y(v)} />
      <text x={W - R + 4} y={y(v) + 4}>{label}</text>
    </g>
  );
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${result.symbol} chart`}>
      {[hi, (hi + lo) / 2, lo].map((v, i) => <g key={i} className="grid">
        <line x1={0} x2={W - R} y1={y(v)} y2={y(v)} />
        <text x={4} y={y(v) + (i === 0 ? 12 : -3)}>{fmt(v)}</text>
      </g>)}
      {z && band(z.low, z.high, 'band-entry')}
      {risk && band(risk.low, risk.high, 'band-risk')}
      {view.map((b, i) => {
        const x = i * step + step / 2, up = b.c >= b.o;
        return (
          <g key={b.t} className={`${up ? 'c-up' : 'c-down'}${b.t + dur > Date.parse(result.asOf) ? ' ghost' : ''}`}>
            <line x1={x} x2={x} y1={y(b.h)} y2={y(b.l)} />
            {/* rising candles are hollow, so direction does not depend on color */}
            <rect x={x - step * 0.32} width={step * 0.64} y={y(Math.max(b.o, b.c))} height={Math.max(1, Math.abs(y(b.o) - y(b.c)))} />
          </g>
        );
      })}
      {z && line((z.low + z.high) / 2, 'l-entry', labels.entry)}
      {inv != null && line(inv, 'l-inv', labels.inv)}
      {result.targets.map((v, i) => <g key={v}>{line(v, 'l-target', `T${i + 1} ${fmt(v)}`)}</g>)}
    </svg>
  );
}
