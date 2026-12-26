// Same-origin, allow-listed, cached proxy. No keys. One retry on 429/5xx, then stop.
import type { IncomingMessage, ServerResponse } from 'node:http';

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT'];
const Q = 900_000;
export function upstream(key: string): { url: string; ttl: number } | null {
  const [src, a, b] = key.split(':');
  if (src === 'bn' && SYMBOLS.includes(a)) {
    const base = 'https://data-api.binance.vision/api/v3';
    if (b === '24h') return { url: `${base}/ticker/24hr?symbol=${a}`, ttl: Q };
    const ttl = ({ '15m': Q, '1h': Q, '4h': 4 * 3_600_000, '1d': 86_400_000 } as Record<string, number>)[b];
    return ttl ? { url: `${base}/klines?symbol=${a}&interval=${b}&limit=300`, ttl } : null;
  }
  const fixed: Record<string, { url: string; ttl: number }> = {
    'mc:gold': { url: 'https://api.metalcharts.org/v1/gold', ttl: Q },
    'xaus:intraday': { url: 'https://xaus.com/api/v1/intraday?hours=48', ttl: Q },
    'xaus:15m': { url: 'https://xaus.com/api/v1/chart?symbol=xau&range=1mo&interval=15m', ttl: Q },
    'xaus:1h': { url: 'https://xaus.com/api/v1/chart?symbol=xau&range=3mo&interval=1h', ttl: Q },
    'xaus:1d': { url: 'https://xaus.com/api/v1/chart?symbol=xau&range=2y&interval=1d', ttl: 6 * 3_600_000 },
  };
  return fixed[key] ?? null;
}

type Entry = { slot: number; body: { data: unknown; fetchedAt: number; endpoint: string } };
const cache = new Map<string, Entry>(), inflight = new Map<string, Promise<Entry['body']>>();
const failed = new Map<string, { at: number; message: string }>();

export async function get(key: string, now = Date.now(), doFetch: typeof fetch = fetch) {
  const u = upstream(key);
  if (!u) throw new Error('unknown key');
  const slot = Math.floor(now / u.ttl); // expires on the clock boundary, not N minutes after fetch
  const hit = cache.get(key);
  if (hit?.slot === slot) return hit.body;
  const bad = failed.get(key);
  if (bad && now - bad.at < 60_000) throw new Error(bad.message);
  let p = inflight.get(key);
  if (!p) {
    p = (async () => {
      for (let attempt = 0; ; attempt++) {
        const r = await doFetch(u.url, { signal: AbortSignal.timeout(8_000) });
        if (r.ok) {
          const body = { data: await r.json(), fetchedAt: Date.now(), endpoint: u.url };
          cache.set(key, { slot, body });
          return body;
        }
        if (attempt || (r.status !== 429 && r.status < 500)) throw new Error(`upstream HTTP ${r.status}`);
        await new Promise(res => setTimeout(res, 700 + Math.random() * 800));
      }
    })()
      .catch(e => { failed.set(key, { at: now, message: String(e.message ?? e) }); throw e; })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  return p;
}
export function resetCache() { cache.clear(); inflight.clear(); failed.clear(); }

export async function handleRaw(req: IncomingMessage, res: ServerResponse) {
  const key = new URL(req.url ?? '', 'http://x').searchParams.get('key') ?? '';
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  try { res.end(JSON.stringify(await get(key))); }
  catch (e) { res.statusCode = upstream(key) ? 502 : 400; res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) })); }
}
