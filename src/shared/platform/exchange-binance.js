import { API } from './bootstrap.js';

/* ---------- Exchange adapter: Binance USD-M Futures ----------
   The ONE place that knows Binance's REST paths, stream names and frame envelope. It builds URLs and names only: it does no network I/O and
   keeps no state (market-api.js does the I/O). Payload fields (raw kline arrays, `x.e` / `x.k` objects) are the shape the rest of the app
   uses internally, so other adapters translate THEIR replies into it (see exchange-bitunix.js).
   API (the host) comes from bootstrap.js and is read at call time. */
export const BINANCE = Object.freeze({
    id: 'binance',
    label: 'Binance Futures',
    shortLabel: 'Binance',
    /* The alert engine, its storage and its messages are written for Binance symbols only (see docs/EXCHANGES.md). */
    supportsAlerts: true,
    limits: Object.freeze({
        klineMaxPerRequest: 1500, /* history.js raises one request up to this many candles when indicators need a long warm-up */
        dailyOpenWorkers: 56, /* parallel one-candle requests while the daily opens load (kept below the HTTP layer's per-host lane, 64) */
    }),
    /* error codes in a reply body that mean "this symbol does not exist here": retrying can never succeed */
    unknownSymbolCodes: Object.freeze([-1121, -1120]),
    rateLimitCodes: Object.freeze([-1003, -1015]),
    /* candles: startTime / endTime are milliseconds; parameter order is kept stable so URLs stay identical to the old inline ones */
    klinesUrl({ symbol, interval, limit, startTime, endTime }) {
        let url = `${API}/fapi/v1/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}`;
        if (startTime != null) url += `&startTime=${startTime}`;
        url += `&limit=${limit}`;
        if (endTime != null) url += `&endTime=${endTime}`;
        return url;
    },
    tickerPricesUrl: () => `${API}/fapi/v2/ticker/price`,
    ticker24hUrl: () => `${API}/fapi/v1/ticker/24hr`,
    /* stream names for SUBSCRIBE / UNSUBSCRIBE */
    stream: Object.freeze({
        aggTrade: symbol => symbol.toLowerCase() + '@aggTrade',
        kline: (symbol, interval) => `${symbol.toLowerCase()}@kline_${interval}`,
        miniTicker: symbol => symbol.toLowerCase() + '@miniTicker',
        contractInfo: '!contractInfo',
    }),
    /* combined-stream frame text -> its `data` object, or null for a malformed / empty frame */
    parseFrame(text) {
        try { return JSON.parse(text).data || null; }
        catch (_) { return null; }
    },
});
