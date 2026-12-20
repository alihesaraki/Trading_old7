# Exchanges (Binance Futures, Bitunix Futures)

The page runs against **one exchange for its whole lifetime**. The watchlist header dropdown stores the choice (`localStorage` key `exchange`) and reloads the page, so requests, sockets, caches and the coin table never mix two markets. Panes (iframes) and `assets/js/early-fetch.js` read the same stored value.

## Layout
| File | Role |
|---|---|
| `shared/platform/exchange-binance.js`, `exchange-bitunix.js` | Pure adapters: URLs, stream names, reply / frame translation into the app's internal shapes (Binance raw kline rows, `x.e` / `x.k` frames). No I/O. |
| `shared/platform/exchange.js` | Registry; `EXCHANGE` = adapter of the active exchange; `saveExchangeChoice`. |
| `shared/platform/market-api.js` | The only network gateway: `klines`, `tickerList`, `quickPrices`, `dailyOpen`. |
| `market-data/bitunix-feed.js` | Bitunix WebSocket transport (decoded frames go through the unchanged `handleMarketFrame`). |
| `watchlist/exchange-switch.js` | The dropdown. |

Per-exchange user data (flags, sections, manual order, daily-open cache, drawings, selected symbol, coin-list preview) is stored under `<key>@bitunix`; Binance keeps the original keys, so nothing is migrated.

## Bitunix: how each watchlist feature is served
- **Coin list**: `GET /api/v1/futures/market/tickers` + `trading_pairs` (OPEN USDT contracts, `quotePrecision` = price decimals; pairs cached 6 h).
- **Live rows / selected coin**: WebSocket channel `tickers` per visible row; `market_kline_<interval>` for the chart.
- **Chart history**: `kline`, max 200 per call, `endTime` exclusive, **no `startTime`, closed candles only**. `pageKlines` assembles longer ranges and emulates `startTime` (catch-up) by walking backwards. The forming candle comes from the WebSocket snapshot.
- **Chg% (daily open)**: one 1-minute candle per coin (the 00:00 UTC minute); its open is the day open. If that minute is not closed / has no trade, the close of the newest earlier candle is used.
- Requests are paced to 8 per second (limit is 10 per IP); WebSocket messages to 4 per second (limit 5), subscriptions capped below 300.

## Not supported on Bitunix (by design, for now)
- **Alerts**: their storage has no exchange field and the engine would compare a Bitunix price with Binance alerts. The engine stays off, the alert button is disabled with an explanation, and alert lines / badges are not drawn. Existing Binance alerts are untouched but **do not fire while a Bitunix page is open** (they fire only on a Binance page).

## Assumptions that were NOT verified against the live service (check in a browser first)
1. **CORS (confirmed blocked)**: `fapi.bitunix.com` sends no `Access-Control-Allow-Origin`, so a browser cannot call it directly. Bitunix REST therefore goes through a same-origin proxy, `/proxy/bitunix/...`, which `npm run dev:serve` (scripts/serve.mjs, `scripts/bitunix-proxy.mjs`) provides: it forwards only `kline`, `tickers` and `trading_pairs`. A **deployed** site (e.g. GitHub Pages) has no such server, so Bitunix works there only behind an equivalent reverse proxy (restrict GET to the same three paths, reject redirects and omit credentials; see [proxy requirements](PHASE4-SECURITY.md)). `localStorage.bitunixApiBase` may name another same-origin path. The proxy's upstream forwarding was only checked for routing (allowed / refused paths), not against the live service. The WebSocket is not subject to CORS and connects directly; its handshake was not verified either.
2. The WebSocket kline push has **no candle open time**; it is derived from the push timestamp assuming UTC-aligned candles and Monday-based weeks (like Binance). 3-day candles are unsupported for that reason.
3. The daily candle opens at 00:00 UTC.
4. `unsubscribe` uses `{ op, args:[{ symbol, ch }] }` (the docs' example shows `channel`); the client replaces the socket once more than 150 removals have been sent and the queue is empty, regardless of whether the server applied them.
5. Unknown-symbol code 20001 / 20015 and rate-limit codes 10005 / 10006 come from Bitunix's error table.

Source docs: https://www.bitunix.com/api-docs/futures/ (market, WebSocket public channels).

## Adding another exchange
Write an adapter with the same members, register it in `exchange.js` and `EXCHANGE_IDS` (bootstrap.js), add its functions to `market-api.js` and, if it needs its own socket protocol, a feed like `bitunix-feed.js`; add its hosts to the CSP in `index.html` and to `early-fetch.js`.
