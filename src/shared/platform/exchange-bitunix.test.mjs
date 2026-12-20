/*
 * Unit tests — shared/platform/exchange-bitunix.js
 *
 * Module under test: the Bitunix adapter and its pure helpers (reply parsing, frame decoding, candle calendar, kline paging).
 * Expected behaviour: replies are unwrapped ({ code:0 } only), klines become Binance-order rows (ascending, deduplicated, wicks repaired,
 * malformed items skipped); WebSocket frames become the internal kline / price frames with an open time derived from the push timestamp;
 * stream keys map to Bitunix channels; pageKlines assembles pages walking backwards and emulates startTime.
 * Dependencies: none (pure). Mocks: a fake page fetcher. All reply shapes are copied from https://www.bitunix.com/api-docs/futures/.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBitunixAdapter, unwrapReply, parseKlines, parseTickers, parsePairs, decodeFrame, candleOpenTime, candleCloseTime, pageKlines, BitunixApiError } from './exchange-bitunix.js';

const adapter = createBitunixAdapter();
const ok = data => ({ code: 0, msg: 'Success', data });
const kline = (time, o = '10', h = '12', l = '9', c = '11') => ({ time, open: o, high: h, low: l, close: c, baseVol: '5', quoteVol: '50', type: 'LAST_PRICE' });
const MIN = 6e4;

test('unwrapReply returns data for code 0 and throws a coded error otherwise', () => {
  assert.deepEqual(unwrapReply(ok([1])), [1]);
  assert.throws(() => unwrapReply({ code: 20001, msg: 'Market not exists' }), e => e instanceof BitunixApiError && e.exchangeCode === 20001);
  for (const bad of [null, [], 'x', { data: [] }, { code: 0, data: {} }]) assert.throws(() => unwrapReply(bad), BitunixApiError);
});

test('klinesUrl: symbol / interval encoded, limit capped at 200, inclusive endTime becomes Bitunix exclusive (+1)', () => {
  assert.equal(adapter.klinesUrl({ symbol: 'BTCUSDT', interval: '1h', limit: 500 }), 'https://fapi.bitunix.com/api/v1/futures/market/kline?symbol=BTCUSDT&interval=1h&limit=200');
  assert.match(adapter.klinesUrl({ symbol: 'A&B', interval: '1m', limit: 3, endTime: 1699999999999 }), /symbol=A%26B&interval=1m&limit=3&endTime=1700000000000$/);
  assert.equal(adapter.tickersUrl(), 'https://fapi.bitunix.com/api/v1/futures/market/tickers');
});

test('a same-origin proxy base replaces the host', () => {
  assert.equal(createBitunixAdapter({ apiBase: '/proxy/bitunix' }).tickersUrl(), '/proxy/bitunix/api/v1/futures/market/tickers');
});

test('parseKlines: ascending, one row per open time, Binance order with close time', () => {
  const rows = parseKlines(ok([kline(2 * MIN), kline(MIN), kline(MIN, '10', '12', '9', '11.5')]), '1m');
  assert.deepEqual(rows.map(r => r[0]), [MIN, 2 * MIN]);
  assert.deepEqual(rows[0], [MIN, '10', '12', '9', '11.5', '5', 2 * MIN - 1, '50']);
});

test('parseKlines: widens a wick that does not contain open / close and skips malformed items', () => {
  const [row] = parseKlines(ok([kline(MIN, '10', '10.5', '10.2', '11'), null, { time: 'x' }, kline(2 * MIN, '0', '1', '1', '1')]), '1m');
  assert.equal(+row[2], 11);
  assert.equal(+row[3], 10);
  assert.equal(parseKlines(ok([null, { time: 'x' }, kline(2 * MIN, '0', '1', '1', '1')]), '1m').length, 0);
});

test('REST and live prices accept only scalar prices and market identifiers', () => {
  const rows = [{ symbol: 'BTC USDT', lastPrice: 4 }, { symbol: 'ETHUSDT', lastPrice: [2] }, { symbol: 'XUSDT', lastPrice: true }];
  assert.deepEqual(parseTickers(ok(rows)), []);
  const data = rows.map(row => ({ s: row.symbol, la: row.lastPrice }));
  assert.deepEqual(decodeFrame(JSON.stringify({ ch: 'tickers', ts: 1, data })).frames, []);
});

test('rejects oversized frames before accepting their message', () => {
  assert.equal(decodeFrame('{"op":"ping","pong":1}' + ' '.repeat(2 ** 21)).pong, false);
});

test('parseTickers keeps symbol, last price and quote volume; drops unusable items', () => {
  const list = parseTickers(ok([{ symbol: 'BTCUSDT', lastPrice: '57891.2', quoteVol: '12.5' }, { symbol: 'X', lastPrice: '0' }, { lastPrice: '1' }]));
  assert.deepEqual(list, [{ symbol: 'BTCUSDT', lastPrice: '57891.2', quoteVolume: '12.5' }]);
});

test('parsePairs lists only OPEN USDT contracts with their price precision', () => {
  const list = parsePairs(ok([
    { symbol: 'BTCUSDT', base: 'BTC', quote: 'USDT', quotePrecision: 1, symbolStatus: 'OPEN' },
    { symbol: 'OLDUSDT', base: 'OLD', quote: 'USDT', quotePrecision: 2, symbolStatus: 'STOP' },
    { symbol: 'ETHUSD', base: 'ETH', quote: 'USD', quotePrecision: 2, symbolStatus: 'OPEN' },
  ]));
  assert.deepEqual(list, [{ symbol: 'BTCUSDT', base: 'BTC', decimals: 1 }]);
});

test('candleOpenTime: fixed intervals, Monday-based weeks, calendar months, unknown intervals', () => {
  const t = Date.UTC(2026, 11, 18, 10, 37, 12); /* Friday */
  assert.equal(candleOpenTime(t, '1m'), Date.UTC(2026, 11, 18, 10, 37));
  assert.equal(candleOpenTime(t, '1h'), Date.UTC(2026, 11, 18, 10));
  assert.equal(candleOpenTime(t, '1d'), Date.UTC(2026, 11, 18));
  assert.equal(candleOpenTime(t, '1w'), Date.UTC(2026, 11, 14)); /* Monday 14 Dec 2026 */
  assert.equal(new Date(candleOpenTime(t, '1w')).getUTCDay(), 1);
  assert.equal(candleOpenTime(t, '1M'), Date.UTC(2026, 11, 1));
  assert.equal(candleOpenTime(t, '3d'), null);
  assert.equal(candleOpenTime(NaN, '1m'), null);
});

test('candleCloseTime: one interval minus 1 ms; months end at the last millisecond of the month', () => {
  assert.equal(candleCloseTime(0, '1h'), 36e5 - 1);
  assert.equal(candleCloseTime(Date.UTC(2026, 1, 1), '1M'), Date.UTC(2026, 2, 1) - 1);
});

test('decodeFrame: kline push -> internal kline frame with derived open / close time', () => {
  const ts = Date.UTC(2026, 11, 18, 10, 37, 12, 500);
  const { frames } = decodeFrame(JSON.stringify({ ch: 'market_kline_15min', symbol: 'BTCUSDT', ts, data: { o: '1', c: '2', h: '3', l: '0.5', b: '7', q: '9' } }));
  assert.equal(frames.length, 1);
  const f = frames[0];
  assert.equal(f.e, 'kline'); assert.equal(f.s, 'BTCUSDT'); assert.equal(f.E, ts);
  assert.deepEqual({ ...f.k }, { t: Date.UTC(2026, 11, 18, 10, 30), T: Date.UTC(2026, 11, 18, 10, 45) - 1, i: '15m', o: '1', h: '3', l: '0.5', c: '2', v: '7', q: '9', x: false });
});

test('decodeFrame: tickers push -> one price frame per symbol; pong recognised; junk ignored', () => {
  const tickers = decodeFrame(JSON.stringify({ ch: 'tickers', ts: 5, data: [{ s: 'BTCUSDT', la: '68650.9' }, { s: 'ETHUSDT', la: '2104.61' }, { s: 'BAD', la: '0' }] }));
  assert.deepEqual(tickers.frames.map(f => [f.e, f.s, f.p]), [['aggTrade', 'BTCUSDT', '68650.9'], ['aggTrade', 'ETHUSDT', '2104.61']]);
  assert.equal(decodeFrame('{"op":"ping","pong":1,"ping":2}').pong, true);
  for (const junk of ['{nope', 'null', '{"ch":"depth_books","ts":1,"data":{}}', '{"ch":"market_kline_1min","symbol":"X","ts":1,"data":{"o":"0"}}']) assert.deepEqual(decodeFrame(junk), { pong: false, frames: [] });
});

test('stream keys map to channels; subscribeMessage skips unknown keys', () => {
  assert.deepEqual(adapter.channelOfStream(adapter.stream.aggTrade('BTCUSDT')), { symbol: 'BTCUSDT', ch: 'tickers' });
  assert.deepEqual(adapter.channelOfStream(adapter.stream.kline('BTCUSDT', '1h')), { symbol: 'BTCUSDT', ch: 'market_kline_60min' });
  assert.equal(adapter.channelOfStream('kline:BTCUSDT:7m'), null);
  assert.equal(adapter.subscribeMessage('subscribe', ['nonsense']), null);
  assert.deepEqual(JSON.parse(adapter.subscribeMessage('unsubscribe', ['price:BTCUSDT'])), { op: 'unsubscribe', args: [{ symbol: 'BTCUSDT', ch: 'tickers' }] });
  assert.equal(adapter.stream.contractInfo, null);
});

/* a fake exchange holding candles at 0, MIN, 2*MIN ... (count of them); a page is the `limit` newest candles with open time < endTime + 1 */
const fakeExchange = count => async (limit, endTime) => {
  const last = endTime == null ? count - 1 : Math.min(count - 1, Math.floor(endTime / MIN));
  const first = Math.max(0, last - limit + 1);
  return Array.from({ length: last - first + 1 }, (_, i) => [(first + i) * MIN]);
};

test('pageKlines: the last N candles come from several pages, in order, without gaps', async () => {
  const rows = await pageKlines(fakeExchange(1000), { limit: 450 });
  assert.equal(rows.length, 450);
  assert.equal(rows[0][0], 550 * MIN);
  assert.equal(rows.at(-1)[0], 999 * MIN);
  assert.ok(rows.every((r, i) => !i || r[0] - rows[i - 1][0] === MIN));
});

test('pageKlines: stops when the coin has no older candles', async () => {
  const rows = await pageKlines(fakeExchange(120), { limit: 500 });
  assert.equal(rows.length, 120);
});

test('pageKlines: endTime is inclusive and startTime is emulated by walking back far enough', async () => {
  const before = await pageKlines(fakeExchange(1000), { limit: 5, endTime: 500 * MIN - 1 });
  assert.deepEqual(before.map(r => r[0] / MIN), [495, 496, 497, 498, 499]);
  const since = await pageKlines(fakeExchange(1000), { limit: 1000, startTime: 900 * MIN });
  assert.equal(since[0][0], 900 * MIN);
  assert.equal(since.at(-1)[0], 999 * MIN);
  assert.equal(since.length, 100);
});

test('the adapter is frozen and Bitunix-only features are declared', () => {
  assert.equal(Object.isFrozen(adapter), true);
  assert.equal(adapter.supportsAlerts, false);
  assert.equal(adapter.limits.klineMaxPerRequest, 200);
  assert.ok(adapter.limits.wsMessagesPerSecond < 5);
});
