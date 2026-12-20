# Trading Chart

A browser-based candlestick chart for Binance USDT-M Futures and Bitunix Futures. Select one exchange in the watchlist header; switching reloads the page. See the [Persian setup and module guide](docs/QUICKSTART-FA.md). It displays live and historical candles, a watchlist, seven indicators, drawing tools, price/drawing/indicator alerts, bar replay and up to four chart panes. It is an analysis tool, not an order-entry system. Alerts need an open tab; there is no server-side alert worker.

## Run the source archive

With Node.js 22.13 or newer, run the included build from the extracted directory:

```sh
node scripts/serve.mjs
```

Open the localhost URL printed by the server (normally port 8080). Stop it with Ctrl+C. The release archive includes `dist/min/`. Double-click `Start.bat` on Windows to install dependencies and rebuild automatically. For development on any platform, run `npm ci` and `npm run build`. The first installation needs npm and access to the package registry or a populated npm cache. The site has no sign-in: anyone who can reach the URL can open it, so do not expose the local server to an untrusted network. For a public static site use GitHub Pages (`npm run build:pages`; see [GitHub Pages deployment](docs/GITHUB_PAGES.md)).

## What runs where

- **Build time:** esbuild follows ES-module imports from `src/app/application.js`, including indicators and drawings. `scripts/manifest.mjs` specifies the entry point and CSS cascade order, not a list of JavaScript fragments. `npm run build` writes readable `dist/app.js` and `dist/style.css` plus their minified counterparts and external maps under `dist/min/`. `build:min` produces only the latter set.
- **In the browser:** `index.html` links the minified stylesheet and shows the loading skeleton (`dist/min/skeleton.js`, from `src/features/loading-skeleton/`). `assets/js/loader.js` attempts to initialise local alert storage, loads Lightweight Charts 5.3.0 (vendored first, SRI-checked CDN fallbacks), then loads `dist/min/app.js`. There are no separate indicator or drawing scripts to serve.
- **Market data:** The selected exchange supplies history and tickers via REST and live updates via WebSocket. CoinGecko supplies market-cap data. Viewing live prices requires network access even when serving the app locally.
- **Persistence:** settings and drawing data use browser storage. Alert persistence includes an IndexedDB layer with a localStorage fallback; it is not a hosted account or cloud backup.

## Development and verification

Edit feature code under `src/`, not generated bundles. Run `npm run lint`, `npm run build`, `npm run check:syntax` and `npm test` for static checks and Node tests. `npm run check:integrity` verifies CSP/SRI values; `npm run test:registry` checks the generated test index. Browser checks are separate and require Playwright and Chromium. See the [testing guide](docs/TESTING.md) for targeted commands and [known limits](docs/TECHNICAL_DEBT.md) before interpreting results.

## Documentation

Start with the [documentation map](docs/DOCS_HUB.md). For implementation work see [architecture](docs/ARCHITECTURE.md) and the [development guide](docs/DEVELOPMENT.md); for user interactions see [shortcuts](docs/KEYBOARD_SHORTCUTS.md), [alerts](docs/ALERTS.md), [drawings](docs/DRAWINGS.md) and [indicators](docs/INDICATORS.md). For open issues and past review findings see [technical debt](docs/TECHNICAL_DEBT.md).

## License

Charts use TradingView Lightweight Charts™ (Apache-2.0). Independent project; not affiliated with Binance or TradingView. Indicators and drawings are not trading advice.
