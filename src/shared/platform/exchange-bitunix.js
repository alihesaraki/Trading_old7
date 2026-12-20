/* ---------- Exchange adapter: Bitunix Futures (USDT perpetuals) ----------
   Pure translation layer, like exchange-binance.js: it builds URLs / channel names and converts Bitunix replies into the shapes the rest of the
   app already understands, so the chart, watchlist, indicators and drawings need no Bitunix-specific code:
     REST kline reply   -> raw kline rows   [openTime, open, high, low, close, baseVolume, closeTime, quoteVolume]   (Binance order, ascending)
     WS "market_kline"  -> { e:'kline',   s, E, k:{ t, T, i, o, h, l, c, v, q, x } }
     WS "tickers"       -> { e:'aggTrade', s, p, E, T }   (the watchlist and the live candle are driven by price frames)
   It does no network I/O and keeps no state (market-api.js and the market-data feed do the I/O).
   Facts taken from Bitunix's public docs (https://www.bitunix.com/api-docs/futures/):
     - REST host https://fapi.bitunix.com, every reply is { code, msg, data }; code 0 = success, errors still come with HTTP 200.
     - kline: GET /api/v1/futures/market/kline, max 200 per call, `endTime` is EXCLUSIVE, there is NO startTime, and only CLOSED candles are returned.
     - tickers: GET /api/v1/futures/market/tickers (all symbols without `symbols`); trading_pairs gives `quotePrecision` (price decimals) and `symbolStatus`.
     - WebSocket wss://fapi.bitunix.com/public/: max 5 messages per second, 300 subscriptions per connection, ping { op:'ping', ping:<seconds> }.
     - the kline push carries NO candle open time: it is derived from the push timestamp (candleOpenTime). */
const DEFAULT_API = 'https://fapi.bitunix.com';
const WS_URL = 'wss://fapi.bitunix.com/public/';
const DAY_MS = 864e5;
const INTERVAL_MS = Object.freeze({ '1m': 6e4, '3m': 18e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '2h': 72e5, '4h': 144e5, '6h': 216e5, '8h': 288e5, '12h': 432e5, '1d': DAY_MS, '3d': 3 * DAY_MS, '1w': 7 * DAY_MS });
/* The app's interval spelling (Binance's, also valid for Bitunix REST) -> Bitunix WebSocket channel suffix */
const CHANNEL_INTERVAL = Object.freeze({ '1m': '1min', '3m': '3min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '60min', '2h': '2h', '4h': '4h', '6h': '6h', '8h': '8h', '12h': '12h', '1d': '1day', '3d': '3day', '1w': '1week', '1M': '1month' });
const INTERVAL_OF_CHANNEL = Object.freeze(Object.fromEntries(Object.entries(CHANNEL_INTERVAL).map(([interval, suffix]) => [suffix, interval])));
/* Bitunix reply codes (error_code.html): 10005 / 10006 = too many requests; 20001 market does not exist, 20015 futures not supported */
const UNKNOWN_SYMBOL_CODES = Object.freeze([20001, 20015]);
const RATE_LIMIT_CODES = Object.freeze([10005, 10006]);
/* Binance weekly candles open on Monday 00:00 UTC and 1970-01-01 was a Thursday; Bitunix is assumed to follow the same calendar (see docs/EXCHANGES.md) */
const EPOCH_TO_FIRST_MONDAY_MS = 4 * DAY_MS;
const PAGE_LIMIT = 200;
const numeric = value => typeof value === 'number' || (typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN;
const isPositiveNumber = value => Number.isFinite(numeric(value)) && numeric(value) > 0;
const validSymbol = value => typeof value === 'string' && /^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,63}$/u.test(value);
const volume = value => Number.isFinite(numeric(value)) && numeric(value) >= 0 ? String(value) : '0';

/* A reply whose `code` is not 0. `exchangeCode` is the name the HTTP layer and history.js already use for "the exchange said no". */
export class BitunixApiError extends Error {
    constructor(code, message) {
        super(`Bitunix error ${code}${message ? `: ${message}` : ''}`);
        this.name = 'BitunixApiError';
        this.exchangeCode = code;
    }
}

/* `{ code:0, data:[...] }` -> data; anything else throws. A reply without a `code` field (a proxy error page, a bare array) is "unexpected". */
export function unwrapReply(reply) {
    if (!reply || typeof reply !== 'object' || Array.isArray(reply) || !Number.isInteger(reply.code))
        throw new BitunixApiError(0, 'unexpected reply');
    if (reply.code !== 0) throw new BitunixApiError(reply.code, typeof reply.msg === 'string' ? reply.msg : '');
    if (!Array.isArray(reply.data)) throw new BitunixApiError(0, 'reply has no data list');
    return reply.data;
}

/* Open time (ms) of the candle that contains `timestampMs`, or null for an interval whose calendar is not known here. */
export function candleOpenTime(timestampMs, interval) {
    if (!Number.isFinite(timestampMs)) return null;
    if (interval === '1M') {
        const date = new Date(timestampMs);
        return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
    }
    const step = INTERVAL_MS[interval];
    if (!step || interval === '3d') return null; /* 3-day candles have an exchange-specific anchor that is not documented */
    if (interval === '1w') return Math.floor((timestampMs - EPOCH_TO_FIRST_MONDAY_MS) / step) * step + EPOCH_TO_FIRST_MONDAY_MS;
    return Math.floor(timestampMs / step) * step;
}

/* Last millisecond of the candle that opens at `openMs`. Months have no fixed length. */
export function candleCloseTime(openMs, interval) {
    if (interval === '1M') {
        const date = new Date(openMs);
        return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - 1;
    }
    return openMs + (INTERVAL_MS[interval] || 0) - 1;
}

/* Bitunix kline objects -> Binance-order rows, ascending, one row per open time. A malformed item is skipped (the rest is kept); a wick that does
   not contain the open / close is widened, because the chart and indicators assume low <= min(open, close) and high >= max(open, close). */
export function parseKlines(reply, interval) {
    const byTime = new Map();
    for (const item of unwrapReply(reply)) {
        if (!item || typeof item !== 'object') continue;
        const time = numeric(item.time);
        if (!Number.isSafeInteger(time) || time < 0 || ![item.open, item.high, item.low, item.close].every(isPositiveNumber)) continue;
        const open = Number(item.open), close = Number(item.close);
        const high = Math.max(Number(item.high), open, close), low = Math.min(Number(item.low), open, close);
        const baseVolume = numeric(item.baseVol), quoteVolume = numeric(item.quoteVol);
        byTime.set(time, [
            time, String(item.open), high === Number(item.high) ? String(item.high) : String(high), low === Number(item.low) ? String(item.low) : String(low), String(item.close),
            String(Number.isFinite(baseVolume) && baseVolume >= 0 ? baseVolume : 0), candleCloseTime(time, interval), String(Number.isFinite(quoteVolume) && quoteVolume >= 0 ? quoteVolume : 0),
        ]);
    }
    return [...byTime.values()].sort((a, b) => a[0] - b[0]);
}

/* Ticker list -> [{ symbol, lastPrice, quoteVolume }]; the field names match the Binance 24h list so ticker-data.js reads both the same way. */
export function parseTickers(reply) {
    const list = [];
    for (const item of unwrapReply(reply)) {
        if (!item || !validSymbol(item.symbol) || !isPositiveNumber(item.lastPrice)) continue;
        list.push({ symbol: item.symbol, lastPrice: String(item.lastPrice), quoteVolume: item.quoteVol == null ? '' : volume(item.quoteVol) });
    }
    return list;
}

/* Contract list -> tradable USDT perpetuals with their price precision. CANCEL_ONLY / STOP contracts take no new orders and are not listed. */
export function parsePairs(reply) {
    const list = [];
    for (const item of unwrapReply(reply)) {
        if (!item || !validSymbol(item.symbol) || item.quote !== 'USDT' || item.symbolStatus !== 'OPEN') continue;
        const decimals = numeric(item.quotePrecision);
        list.push({ symbol: item.symbol, base: validSymbol(item.base) ? item.base : item.symbol.slice(0, -4), decimals: Number.isInteger(decimals) && decimals >= 0 && decimals <= 20 ? decimals : null });
    }
    return list;
}

/* Frame decoding. Returns { pong, frames }: `frames` are in the app's internal shape (see the header). An unknown or malformed frame yields no frames. */
export function decodeFrame(text) {
    if (typeof text !== 'string' || text.length > 2 * 1024 * 1024) return { pong: false, frames: [] };
    let message;
    try { message = JSON.parse(text); }
    catch (_) { return { pong: false, frames: [] }; }
    if (!message || typeof message !== 'object') return { pong: false, frames: [] };
    if (message.op === 'ping' && message.pong !== undefined) return { pong: true, frames: [] };
    const timestamp = numeric(message.ts);
    if (!Number.isSafeInteger(timestamp) || timestamp < 0 || timestamp > 8640000000000000) return { pong: false, frames: [] };
    if (typeof message.ch === 'string' && message.ch.startsWith('market_kline_') && validSymbol(message.symbol)) {
        const interval = INTERVAL_OF_CHANNEL[message.ch.slice('market_kline_'.length)], k = message.data;
        const t = typeof interval === 'string' ? candleOpenTime(timestamp, interval) : null;
        if (t === null || !k || ![k.o, k.h, k.l, k.c].every(isPositiveNumber)) return { pong: false, frames: [] };
        return { pong: false, frames: [{ e: 'kline', s: message.symbol, E: timestamp, k: { t, T: candleCloseTime(t, interval), i: interval, o: String(k.o), h: String(k.h), l: String(k.l), c: String(k.c), v: volume(k.b), q: volume(k.q), x: false } }] };
    }
    if (message.ch === 'tickers') {
        const frames = [];
        for (const item of Array.isArray(message.data) ? message.data : [message.data]) {
            if (item && validSymbol(item.s) && isPositiveNumber(item.la)) frames.push({ e: 'aggTrade', s: item.s, p: String(item.la), E: timestamp, T: timestamp });
        }
        return { pong: false, frames };
    }
    return { pong: false, frames: [] };
}

/* A stream key is the app's name for "this feed": 'price:<symbol>' and 'kline:<symbol>:<interval>'. */
function channelOfStream(key) {
    const [kind, symbol, interval] = String(key).split(':');
    if (!symbol) return null;
    if (kind === 'price') return { symbol, ch: 'tickers' };
    const suffix = CHANNEL_INTERVAL[interval];
    return kind === 'kline' && suffix ? { symbol, ch: `market_kline_${suffix}` } : null;
}

/* Bitunix has no startTime and returns 200 candles at most, walking backwards from `endTime`, so a request is assembled from pages.
   `fetchRows(limit, endTime)` returns one page of parsed rows (oldest first) ending before `endTime` (Binance-style INCLUSIVE; undefined = newest).
   With `limit` only (and optionally `endTime`): the last `limit` candles up to the end. With `startTime`: every candle from that time on, which is
   what the catch-up after a dropped connection needs. A short page means the coin has no older candles. */
export async function pageKlines(fetchRows, { limit, startTime, endTime }, pageMax = PAGE_LIMIT) {
    const pagesAllowed = Math.ceil(limit / pageMax) + (startTime != null ? 1 : 0), byTime = new Map();
    let end = endTime;
    for (let page = 0; page < pagesAllowed; page++) {
        const wanted = startTime != null ? pageMax : Math.min(pageMax, limit - byTime.size);
        if (wanted <= 0) break;
        const rows = await fetchRows(wanted, end);
        for (const row of rows) byTime.set(row[0], row);
        if (rows.length < wanted) break;
        if (startTime != null && rows[0][0] <= startTime) break;
        end = rows[0][0] - 1;
    }
    let rows = [...byTime.values()].sort((x, y) => x[0] - y[0]);
    if (endTime != null) rows = rows.filter(row => row[0] <= endTime);
    return startTime != null ? rows.filter(row => row[0] >= startTime).slice(0, limit) : rows.slice(-limit);
}

export function createBitunixAdapter({ apiBase = DEFAULT_API } = {}) {
    const base = `${apiBase}/api/v1/futures/market`;
    return Object.freeze({
        id: 'bitunix',
        label: 'Bitunix Futures',
        shortLabel: 'Bitunix',
        /* Alerts are Binance-only for now: their storage has no exchange field and the engine would evaluate a Bitunix price against a Binance alert. */
        supportsAlerts: false,
        limits: Object.freeze({
            klineMaxPerRequest: PAGE_LIMIT,
            dailyOpenWorkers: 4, /* the REST limit is 10 requests per second per IP, so a wide fan-out only queues */
            requestsPerSecond: 8, /* paced below the documented 10 so a chart request never trips the limit */
            wsMessagesPerSecond: 4, /* the documented limit is 5 (pings and subscriptions count) */
            wsMaxSubscriptions: 300,
        }),
        unknownSymbolCodes: UNKNOWN_SYMBOL_CODES,
        rateLimitCodes: RATE_LIMIT_CODES,
        apiBase,
        wsUrl: WS_URL,
        /* `endTime` here is Binance-style INCLUSIVE (what the callers pass); Bitunix wants an exclusive bound, hence +1. No startTime exists on this API. */
        klinesUrl: ({ symbol, interval, limit, endTime }) =>
            `${base}/kline?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${Math.min(PAGE_LIMIT, Math.max(1, limit | 0))}${endTime != null ? `&endTime=${Math.floor(endTime) + 1}` : ''}`,
        tickersUrl: () => `${base}/tickers`,
        tradingPairsUrl: () => `${base}/trading_pairs`,
        stream: Object.freeze({
            aggTrade: symbol => `price:${symbol}`,
            kline: (symbol, interval) => `kline:${symbol}:${interval}`,
            miniTicker: symbol => `price:${symbol}`,
            contractInfo: null, /* no listing-change push: the contract list is refreshed on a timer instead */
        }),
        channelOfStream,
        /* op = 'subscribe' | 'unsubscribe'; null when none of the keys is a known stream */
        subscribeMessage(op, keys) {
            const args = keys.map(channelOfStream).filter(Boolean);
            return args.length ? JSON.stringify({ op, args }) : null;
        },
        pingMessage: nowMs => JSON.stringify({ op: 'ping', ping: Math.floor(nowMs / 1000) }),
        decodeFrame,
        parseKlines,
        parseTickers,
        parsePairs,
    });
}
