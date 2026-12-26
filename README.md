# តាមដានទីផ្សារ (Market Watch)

Informational dashboard for gold and five crypto pairs. Not a broker, not a signal service, not financial advice.

## Run

    npm install
    npm run dev        # open the printed address; on a phone use the "Network" address
    npm test

Production: `npm run build && npm start` (port 8787). The app needs the Node server for `/api/raw`;
a static-only host will not work. Without Vite: `bun scripts/build.mjs && npm start`.

## Check before trusting it

- Never run against live providers. Parsers were written from provider documentation (gold) and
  the known Binance format, and tested with synthetic candles only.
- Vite dev/build was not run here (built with Bun). React UI files were not type-checked.
- Have a Khmer speaker review all wording, including the coin names.

## Choices that differ from, or add to, the brief

- Gold 4H bars come from XAUS `/chart` 1h candles: 48 h of intraday gives only 12 four-hour bars.
  That history is used only if it agrees with the 5-minute feed within 0.3% (it could be futures).
- Older gold 15m and 1h bars are taken from XAUS `/chart` when they agree with the live samples.
  If they are unavailable, the ATR percentile ranks fewer than 200 bars and the app says so.
- Gold is often "old data": weekends, holidays, daily market breaks. MetalCharts' own `stale`
  flag only trips after five days, so the 20-minute timestamp rule is applied as well.
- Counter-trend means the daily chart opposes the 4H trend (labelled, agreement capped at 40).
- A cold run is 30 upstream calls; later runs are fewer because 4H and daily bars are cached.
- No server-side snapshot history (browser keeps the last 96 runs). No Notification API.

## Thresholds chosen here (brief did not fix them)

4H range: |EMA20-EMA50| < 0.5 ATR. 15m disagreement: EMA20 below EMA50 by > 0.5 ATR with close
under EMA50. Demand: swing low -0.25/+0.5 ATR(1H). Supply: swing high -0.5/+0.25 ATR.
Invalidation "moved": > 0.1 ATR(15m).

## Put it online (Vercel)

Use a computer.

1. Unzip. Create a free account at github.com, then a new repository.
2. "uploading an existing file": drag in everything inside the market-watch folder. Commit.
3. Sign in at vercel.com with GitHub. Add New > Project > import that repository.
4. Keep the detected Vite settings and press Deploy.
5. Open the https://...vercel.app link on your phone, then "Add to Home Screen".

Not tested on Vercel. If the build fails, copy the error from the build log.
