import { useCallback, useEffect, useRef, useState } from 'react';
import { httpFetcher, nextRunAt, runAll, type Run } from '../data/load';
import { expire } from '../engine/analyze';
import { D1, H1, H4, M15 } from '../engine/bars';
import { diff, type Change } from '../engine/diff';
import { fmt } from '../engine/format';
import { NAMES } from '../engine/narrate';
import { CRYPTO, type Result, type Sym } from '../engine/types';
import { Chart } from './Chart';
import { CODES, pick, REGIME, STATUS, t, type Lang } from './i18n';
import { Method } from './Method';

interface Prefs { lang: Lang; shorts: boolean; sound: boolean; goldFirst: boolean; hidden: Sym[] }
const DEFAULT: Prefs = { lang: 'km', shorts: false, sound: false, goldFirst: true, hidden: [] };
type Snap = { at: number; results: Run['results'] };
type Page = { name: 'home' | 'method' | 'settings' } | { name: 'detail'; sym: Sym };

function read<T>(k: string, d: T): T { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }
function write(k: string, v: unknown) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } }
const clock = (ms: number, timeZone: string) => new Date(ms).toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' });
const pct = (x: number | null, lang: Lang) => x == null ? '—' : `${x >= 0 ? '+' : ''}${x.toFixed(2)}% ${t(lang, x >= 0 ? 'up' : 'down')}`;

function beep() {
  try {
    const a = new AudioContext(), o = a.createOscillator(), g = a.createGain();
    g.gain.value = 0.05; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.15);
  } catch { /* audio not allowed */ }
}

export function App() {
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...DEFAULT, ...read('mw.prefs', {}) }));
  const [run, setRun] = useState<Run | null>(() => read('mw.run', null));
  const [history, setHistory] = useState<Snap[]>(() => read('mw.history', []));
  const [changes, setChanges] = useState<Partial<Record<Sym, Change[]>>>({});
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState<Page>({ name: 'home' });
  const runRef = useRef(run), prefsRef = useRef(prefs), busyRef = useRef(false), again = useRef(false);
  runRef.current = run; prefsRef.current = prefs;
  const lang = prefs.lang;

  useEffect(() => { write('mw.prefs', prefs); document.documentElement.lang = prefs.lang; }, [prefs]);

  const refresh = useCallback(async () => {
    if (busyRef.current) { again.current = true; return; }
    busyRef.current = true; setBusy(true);
    try {
      const prev = runRef.current, p = prefsRef.current;
      const symbols = (['XAUUSD', ...CRYPTO] as Sym[]).filter(s => !p.hidden.includes(s));
      const next = await runAll(symbols, httpFetcher, prev, Date.now(), p.shorts);
      const ch: Partial<Record<Sym, Change[]>> = {};
      for (const s of symbols) { const n = next.results[s]; if (n) { const d = diff(prev?.results[s], n); if (d.length) ch[s] = d; } }
      runRef.current = next; setRun(next); setChanges(ch); write('mw.run', next);
      setHistory(h => { const out = [...h, { at: next.at, results: next.results }].slice(-96); write('mw.history', out); return out; });
      if (p.sound && Object.keys(ch).length) beep();
    } finally {
      busyRef.current = false; setBusy(false);
      if (again.current) { again.current = false; void refresh(); }
    }
  }, []);

  // Runs on load, on settings that affect results, then on each Phnom Penh quarter-hour (UTC+7 shares UTC quarters).
  useEffect(() => { void refresh(); }, [refresh, prefs.shorts, prefs.hidden]);
  useEffect(() => {
    let due = nextRunAt(Date.now());
    const id = setInterval(() => {
      const n = Date.now(); setNow(n);
      if (n >= due) { due = nextRunAt(n); void refresh(); }
    }, 1000);
    return () => clearInterval(id);
  }, [refresh]);

  const view = (s: Sym): Result | undefined => {
    let r = run?.results[s];
    if (!r) return;
    if (!prefs.shorts && r.status === 'SHORT_WATCH') r = { ...expire(r, now, true), stale: false, status: 'STAND_ASIDE', conflicts: [], plainKhmer: '', plainEnglish: '' };
    return expire(r, now);
  };
  const order: Sym[] = (prefs.goldFirst ? ['XAUUSD', ...CRYPTO] : [...CRYPTO, 'XAUUSD']) as Sym[];
  const symbols = order.filter(s => !prefs.hidden.includes(s));
  const left = Math.max(0, Math.ceil((nextRunAt(now) - now) / 1000));
  const errors = Object.entries(run?.errors ?? {}).filter(([s]) => !prefs.hidden.includes(s as Sym));

  const changeText = (s: Sym) => changes[s] && `${t(lang, 'changed')}: ${changes[s]!.map(c =>
    ({ status: lang === 'km' ? 'ស្ថានភាព' : 'status', regime: lang === 'km' ? 'ទិសធំ' : 'regime', zone: lang === 'km' ? 'តំបន់' : 'zone', invalidation: t(lang, 'invalidation') })[c]).join(', ')}`;

  const zones = (r: Result) => (
    <dl className="levels">
      {r.entryZone ? <>
        <dt>{t(lang, r.entryZone.side === 'buy' ? 'buyZone' : r.entryZone.side === 'sell' ? 'sellZone' : 'shortZone')}</dt>
        <dd className="num">{fmt(r.entryZone.low)} – {fmt(r.entryZone.high)}</dd>
      </> : <><dt>{t(lang, 'wait')}</dt><dd>—</dd></>}
      {r.riskZone && <><dt className="risk">{t(lang, 'riskZone')}</dt><dd className="num risk">{fmt(r.riskZone.low)} – {fmt(r.riskZone.high)}</dd></>}
      {r.invalidation != null && <><dt className="risk">{t(lang, 'invalidation')}</dt><dd className="num risk">{fmt(r.invalidation)}</dd></>}
    </dl>
  );
  const head = (s: Sym, r?: Result) => (
    <>
      <div className="row">
        <h2>{NAMES[s][lang]} <small>{NAMES[s].short}</small></h2>
        {r && <span className={`chip s-${r.status}`}>{pick(lang, STATUS[r.status], r.status)}</span>}
      </div>
      {r ? <div className={`row${r.stale ? ' old' : ''}`}>
        <span className="price num">{fmt(r.price)}</span>
        <span className={`num ${(r.change24hPct ?? 0) >= 0 ? 'up' : 'down'}`}>{t(lang, 'h24')} {pct(r.change24hPct, lang)}</span>
      </div> : <p>{busy ? t(lang, 'loading') : t(lang, 'noData')}</p>}
      {r?.stale && <p className="warn">{t(lang, 'stale')}</p>}
      {r && <p className="meta num">{t(lang, 'age')}: {Math.max(0, Math.round((now - r.dataAt) / 60000))} · {pick(lang, REGIME[r.regime], r.regime)}</p>}
      {r?.conflicts.includes('COUNTER_TREND') && <p className="warn">{t(lang, 'counter')}</p>}
      {r?.status === 'SHORT_WATCH' && <p className="warn">{t(lang, 'shortWarn')}</p>}
      {changeText(s) && <p className="changed">{changeText(s)}</p>}
    </>
  );

  const detail = (s: Sym) => <Detail key={s} sym={s} r={view(s)} run={run} history={history} lang={lang} head={head} zones={zones} />;

  return (
    <div className="app">
      <header>
        <div className="row">
          <strong>{t(lang, 'appName')}</strong>
          <span className="num">{t(lang, 'nextRun')} {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}</span>
        </div>
        <div className="meta num">{t(lang, 'lastRun')}: {run ? `${clock(run.at, 'Asia/Phnom_Penh')} PP · ${clock(run.at, 'UTC')} UTC` : '—'}{busy ? ` · ${t(lang, 'loading')}` : ''}</div>
        <div className="warn small">{t(lang, 'warning')}</div>
      </header>
      <aside className="disclaimer" role="note">{t(lang, 'disclaimer')}</aside>
      <main>
        {errors.length > 0 && <div className="error" role="alert">
          {t(lang, 'error')}: {errors.map(([s]) => NAMES[s as Sym].short).join(', ')}. {t(lang, 'oldShown')}.
          <div className="meta">{errors[0][1]}</div>
        </div>}
        {Object.keys(changes).length > 0 && <div className="banner">{t(lang, 'changed')}: {Object.keys(changes).map(s => NAMES[s as Sym].short).join(', ')}</div>}
        {page.name === 'home' && <>
          <div className="segment">
            <button aria-pressed={prefs.goldFirst} onClick={() => setPrefs({ ...prefs, goldFirst: true })}>{t(lang, 'goldFirst')}</button>
            <button aria-pressed={!prefs.goldFirst} onClick={() => setPrefs({ ...prefs, goldFirst: false })}>{t(lang, 'cryptoFirst')}</button>
          </div>
          {symbols.map(s => { const r = view(s); return (
            <article key={s} className="card" tabIndex={0} role="button" onClick={() => setPage({ name: 'detail', sym: s })} onKeyDown={e => e.key === 'Enter' && setPage({ name: 'detail', sym: s })}>
              {head(s, r)}{r && zones(r)}
            </article>); })}
        </>}
        {page.name === 'detail' && detail(page.sym)}
        {page.name === 'method' && <Method lang={lang} />}
        {page.name === 'settings' && <section className="card">
          <h2>{t(lang, 'settings')}</h2>
          <label>{t(lang, 'language')}<select value={lang} onChange={e => setPrefs({ ...prefs, lang: e.target.value as Lang })}><option value="km">ខ្មែរ</option><option value="en">English</option></select></label>
          <label>{t(lang, 'shorts')}<input type="checkbox" checked={prefs.shorts} onChange={e => setPrefs({ ...prefs, shorts: e.target.checked })} /></label>
          <p className="warn">{t(lang, 'shortWarn')}</p>
          <label>{t(lang, 'sound')}<input type="checkbox" checked={prefs.sound} onChange={e => { setPrefs({ ...prefs, sound: e.target.checked }); if (e.target.checked) beep(); }} /></label>
          <h3>{t(lang, 'visible')}</h3>
          {order.map(s => <label key={s}>{NAMES[s][lang]} ({NAMES[s].short})
            <input type="checkbox" disabled={s === 'XAUUSD' || s === 'BTCUSDT'} checked={!prefs.hidden.includes(s)}
              onChange={e => setPrefs({ ...prefs, hidden: e.target.checked ? prefs.hidden.filter(x => x !== s) : [...prefs.hidden, s] })} /></label>)}
        </section>}
        <footer>
          <p>{t(lang, 'prices')}</p>
          <p><a href="https://data-api.binance.vision">Binance market-data (public)</a></p>
          <p><a href="https://metalcharts.org">Metal prices by MetalCharts (https://metalcharts.org)</a></p>
          <p><a href="https://xaus.com">XAUS (https://xaus.com)</a></p>
        </footer>
      </main>
      <nav>{(['home', 'method', 'settings'] as const).map(p =>
        <button key={p} aria-current={page.name === p ? 'page' : undefined} onClick={() => { setPage({ name: p }); scrollTo(0, 0); }}>{t(lang, p)}</button>)}</nav>
    </div>
  );
}

function Detail({ sym, r, run, history, lang, head, zones }: {
  sym: Sym; r?: Result; run: Run | null; history: Snap[]; lang: Lang;
  head: (s: Sym, r?: Result) => React.ReactNode; zones: (r: Result) => React.ReactNode;
}) {
  const [tf, setTf] = useState<'15m' | '1H' | '4H' | '1D'>('15m');
  const bars = run?.bars[sym]?.[tf] ?? [];
  const past = history.filter(h => h.results[sym]).slice(-96).reverse();
  return (
    <section>
      <div className="card">{head(sym, r)}</div>
      {r && <>
        <div className="segment">{(['15m', '1H', '4H', '1D'] as const).map(x => <button key={x} aria-pressed={tf === x} onClick={() => setTf(x)}>{x}</button>)}</div>
        {bars.length ? <Chart bars={bars} dur={{ '15m': M15, '1H': H1, '4H': H4, '1D': D1 }[tf]} result={r}
          labels={{ entry: t(lang, r.entryZone?.side === 'sell' ? 'sellZone' : r.entryZone?.side === 'short' ? 'shortZone' : 'buyZone').replace(' ឬចេញ', ''), risk: t(lang, 'riskZone'), inv: t(lang, 'invalidation') }} /> : <p>{t(lang, 'noData')}</p>}
        <p className="meta">{t(lang, 'forming')}. {t(lang, 'planNote')}</p>
        <div className="card">
          {zones(r)}
          {r.targets.length > 0 && <p className="num">{t(lang, 'targets')}: {r.targets.map(fmt).join(' · ')}</p>}
          {r.riskReward != null && <p className="num">{t(lang, 'rr')}: {r.riskReward.toFixed(2)}</p>}
          {r.agreement != null && <p className="num">{t(lang, 'agreement')}: {r.agreement}/100<br /><span className="meta">{t(lang, 'agreementNote')}</span></p>}
          <p className="para">{lang === 'km' ? r.plainKhmer : r.plainEnglish}</p>
          <h3>{t(lang, 'reasons')}</h3>
          <ul>{r.reasons.map(c => <li key={c}>{pick(lang, CODES[c], c)}</li>)}</ul>
          <h3>{t(lang, 'conflicts')}</h3>
          <ul className="risk">{r.conflicts.map((c, i) => <li key={c + i}>{pick(lang, CODES[c], c)}</li>)}</ul>
          <p className="meta num">{r.source.name} · {r.source.barSize} · {clock(Date.parse(r.source.fetchedAt), 'Asia/Phnom_Penh')} PP</p>
        </div>
        <div className="card">
          <h3>{t(lang, 'history')}</h3>
          <ul className="history num">{past.map(h => <li key={h.at}><span>{clock(h.at, 'Asia/Phnom_Penh')}</span><span>{fmt(h.results[sym]!.price)}</span><span>{pick(lang, STATUS[h.results[sym]!.status], '')}</span></li>)}</ul>
        </div>
      </>}
    </section>
  );
}
