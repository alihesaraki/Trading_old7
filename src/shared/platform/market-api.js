import { EXCHANGE } from './exchange.js';
import { http, getJ, HttpError } from './http.js';
import { store, KEYS } from './bootstrap.js';
import { pageKlines } from './exchange-bitunix.js';

/* ---------- Market API: the network side of the exchange adapter ----------
   Four questions every data module asks, answered the same way whatever the exchange (see exchange.js for the adapters, which only build URLs
   and translate replies):
     klines(params, signal)        candles as raw rows [openTime, open, high, low, close, volume, closeTime], oldest first
     tickerList(signal)            every perpetual contract: [{ symbol, lastPrice, quoteVolume, decimals? }]
     quickPrices()                 a small prices-only list for the first paint, or null when the exchange has none (the full list is then the first paint)
     dailyOpen(symbol, dayStartMs) the price at 00:00 UTC of that day, 0 when the coin has no candle that day (rejects on a network / rate-limit error)
   `params` of klines: { symbol, interval, limit, startTime?, endTime? } with Binance semantics (times in ms, endTime INCLUSIVE). */

const PAIRS_TTL_MS = 6 * 3600e3; /* the contract list changes rarely, and it is the largest Bitunix reply */

if (EXCHANGE.limits.requestsPerSecond) http.configurePacing(EXCHANGE.apiBase, EXCHANGE.limits.requestsPerSecond);

/* ----- Binance ----- */
const binanceKlines = (params, signal) => getJ(EXCHANGE.klinesUrl(params), signal);
const binanceTickerList = signal => getJ(EXCHANGE.ticker24hUrl(), signal);
async function binanceQuickPrices() {
    const prices = await http.getJSON(EXCHANGE.tickerPricesUrl(), { timeout: 6500, retries: 0 });
    return Array.isArray(prices) ? prices.filter(Boolean).map(t => ({ symbol: t.symbol, lastPrice: t.price })) : null;
}
async function binanceDailyOpen(symbol, dayStartMs, signal) {
    const rows = await binanceKlines({ symbol, interval: '1d', limit: 1 }, signal);
    return rows[0] && rows[0][0] >= dayStartMs ? +rows[0][1] : 0;
}

/* ----- Bitunix ----- */
/* Bitunix reports failures inside a 200 reply ({ code, msg }). They become HttpErrors so the callers' existing handling (retry message, "symbol not
   available", rate-limit back-off) applies unchanged; a rate-limit code also starts the per-host cool-down a 429 would. */
let usePagesFiles = false;
async function pagesMarket(url, signal) {
    const { pathname, searchParams } = new URL(url);
    const candles = pathname.endsWith('/kline');
    const key = candles ? `${searchParams.get('symbol')}-${searchParams.get('interval')}` : pathname.split('/').pop();
    if (!/^(tickers|trading_pairs|[A-Z0-9]+USDT-\d+[mhdwM])$/.test(key)) throw new HttpError('No static history', 404);
    let file;
    try {
        file = await http.getJSON(`./bitunix/${key}.json`, { signal, retries: 0, timeout: 8000 });
    } catch (err) {
        if (candles && err.status === 404) err.missingSnapshot = true;
        throw err;
    }
    if (!Number.isFinite(file?.saved) || !Array.isArray(file.data)) throw new HttpError('Invalid market file', 502);
    if (!document.getElementById('bitunix-history-note')) {
        const note = document.createElement('div');
        note.id = 'bitunix-history-note';
        note.setAttribute('role', 'status');
        note.style.cssText = 'z-index:900;pointer-events:none;background:#252936;color:#ffd68a;padding:3px 7px;border-radius:4px;font:11px sans-serif';
        note.textContent = `Bitunix · Limited history & initial prices: ${new Date(file.saved).toLocaleString()} · gaps possible`;
        document.body.appendChild(note);
    }
    if (!candles) return file;
    const end = Number(searchParams.get('endTime') || Infinity);
    const data = file.data.filter(row => Number(row.time) < end).sort((a,b) => a.time - b.time).slice(-Number(searchParams.get('limit')));
    return { code: 0, data };
}
async function bitunixGet(url, signal, { timeout = 15000, retries = 2 } = {}) {
    const direct = EXCHANGE.apiBase === 'https://fapi.bitunix.com';
    if (usePagesFiles) return pagesMarket(url, signal);
    let reply;
    try {
        reply = await http.getJSON(url, { signal, timeout, retries: direct ? 0 : retries, backoff: 600 });
    } catch (error) {
        if (!direct || signal?.aborted || error.kind !== 'network') throw error;
        const file = await pagesMarket(url, signal);
        usePagesFiles = true;
        return file;
    }
    if (reply && Number.isInteger(reply.code) && reply.code !== 0) {
        const rateLimited = EXCHANGE.rateLimitCodes.includes(reply.code);
        const err = new HttpError(`Bitunix error ${reply.code}`, rateLimited ? 429 : 200, rateLimited ? 10000 : 0, rateLimited ? 'rate-limit' : 'client');
        err.exchangeCode = reply.code;
        if (rateLimited) await http.pauseHost(url, 10000);
        throw err;
    }
    return reply;
}
/* Paging rules live in the adapter (pageKlines); this only supplies one network page. The forming candle is never in a reply: the live feed supplies it. */
const bitunixKlines = ({ symbol, interval, limit, startTime, endTime }, signal) =>
    pageKlines(async (wanted, end) => EXCHANGE.parseKlines(await bitunixGet(EXCHANGE.klinesUrl({ symbol, interval, limit: wanted, endTime: end }), signal), interval),
        { limit, startTime, endTime }, EXCHANGE.limits.klineMaxPerRequest);
/* Contract list (price precision, base coin, trading status): cached, and a stale copy beats no list when the request fails. */
async function bitunixPairs(signal) {
    const cached = store.get(KEYS.exchangePairs, null);
    if (cached && Array.isArray(cached.rows) && Date.now() - cached.time < PAIRS_TTL_MS) return cached.rows;
    try {
        const rows = EXCHANGE.parsePairs(await bitunixGet(EXCHANGE.tradingPairsUrl(), signal, { timeout: 3000, retries: 0 })).map(p => [p.symbol, p.base, p.decimals]);
        if (rows.length) store.set(KEYS.exchangePairs, { time: Date.now(), rows });
        return rows;
    }
    catch (err) {
        if (err?.name === 'AbortError') throw err;
        return cached && Array.isArray(cached.rows) ? cached.rows : null; /* prices alone are still a usable list */
    }
}
async function bitunixTickerList(signal) {
    const [tickers, pairs] = await Promise.all([bitunixGet(EXCHANGE.tickersUrl(), signal).then(reply => EXCHANGE.parseTickers(reply)), bitunixPairs(signal)]);
    if (!pairs?.length) return tickers;
    const known = new Map(pairs.map(([symbol, base, decimals]) => [symbol, { base, decimals }]));
    const tradable = tickers.filter(t => known.has(t.symbol)).map(t => ({ ...t, ...known.get(t.symbol) }));
    return tradable.length ? tradable : tickers; // Don't let stale metadata hide the entire watchlist.
}
/* The first minute of the UTC day, closed: its open IS the day's open. Before that minute has closed (or when the coin did not trade in it) the
   newest earlier candle is returned and its close is used instead, which is the price the day started from. */
async function bitunixDailyOpen(symbol, dayStartMs, signal) {
    if (usePagesFiles) return 0;
    const rows = await bitunixKlines({ symbol, interval: '1m', limit: 1, endTime: dayStartMs + 59999 }, signal);
    if (usePagesFiles || !rows.length) return 0;
    return +(rows[0][0] === dayStartMs ? rows[0][1] : rows[0][0] < dayStartMs ? rows[0][4] : 0);
}

const implementations = {
    binance: { klines: binanceKlines, tickerList: binanceTickerList, quickPrices: binanceQuickPrices, dailyOpen: binanceDailyOpen },
    bitunix: { get staticHistory() { return usePagesFiles; }, klines: bitunixKlines, tickerList: bitunixTickerList, quickPrices: async () => null, dailyOpen: bitunixDailyOpen },
};
export const marketApi = Object.freeze(implementations[EXCHANGE.id]);
