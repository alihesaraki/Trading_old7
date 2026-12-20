import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFragments } from '../../../tests/helpers/load-fragments.mjs';

// Use a recent minute-aligned range so the mocked REST request follows the production startTime boundary.
const start = Math.floor(Date.now() / 60000) * 60 - 180;
const bar = (i, close) => ({ time: start + i * 60, open: 1, close });
const rows = [0, 1, 2, 3].map(i => [(start + i * 60) * 1000, i]);
function setup() {
    let reply, query;
    const { context: c } = loadFragments({ bundle: 'app', files: ['features/market-data/history-sync.js'], globals: {
        tok: 1, data: [bar(0, 1)], cuBusy: false, cuT: 0, window: {}, TFMS: { '1m': 60000 },
        tf: '1m', sym: 'BTCUSDT', ctl: null, lastClose: 1, lastUp: true, closeAt: 0,
        marketApi: { klines(params) { query = params; return new Promise(resolve => { reply = resolve; }); } }, candle: r => bar(r[1], 5),
        validatePriceScaleForData() {}, syncFut() {}, setBars() {}, log: { warn(_, err) { throw err; } },
    } });
    return { c, resolve: value => reply(value), query: () => query };
}

// The REST response fills gaps, but a newer live bar received while the request is pending must win.
test('recovery fills skipped candles while preserving live updates during REST', async () => {
    const { c, resolve, query } = setup();
    c.markRecoveryStart();
    c.data.push(bar(3, 7));
    const pending = c.catchUp(true);
    assert.equal(query().startTime, start * 1000);
    c.data[1] = bar(3, 9);
    resolve(rows);
    await pending;
    assert.deepEqual(Array.from(c.data, b => b.time), [0, 1, 2, 3].map(i => start + i * 60));
    assert.equal(c.lastClose, 9);
    assert.equal(c.hasPendingRecovery(), false);
});

test('live price received before REST survives while finalized history is corrected', async () => {
    const { c, resolve } = setup();
    c.data.unshift(bar(-1, 2));
    c.markRecoveryStart();
    c.data.push(bar(2, 7), bar(3, 9));
    const pending = c.catchUp(true);
    const reply = rows.map(r => [...r]);
    reply[2][6] = Date.now() - 10000;
    reply[3][6] = Date.now() + 60000;
    resolve(reply);
    await pending;
    assert.deepEqual(Array.from(c.data, b => b.close), [2, 5, 5, 5, 9]);
    assert.equal(c.lastClose, 9);
});

test('large history retains prefix identity and merges unordered duplicate rows once', async () => {
    const { c, resolve } = setup();
    const prefix = Array.from({ length: 100000 }, (_, i) => bar(i - 100000, 2));
    const original = c.data = prefix.concat(c.data);
    const pending = c.catchUp(true);
    resolve([rows[2], rows[0], rows[1], rows[1], rows[3]]);
    await pending;
    assert.equal(original.length, prefix.length + 1);
    assert.equal(c.data.length, prefix.length + 4);
    assert.ok(prefix.every((b, i) => c.data[i] === b));
    assert.deepEqual(Array.from(c.data.slice(-4), b => b.time), rows.map(r => r[0] / 1000));
});

test('static history never requests recovery or reloads an old chart', async () => {
    const { c, query } = setup();
    c.marketApi.staticHistory = true;
    c.data = [bar(-1000, 9)];
    c.markRecoveryStart();
    await c.catchUp(true);
    assert.equal(query(), undefined);
    assert.equal(c.hasPendingRecovery(), false);
});

test('a fallback during recovery cannot replace the live price', async () => {
    const { c, resolve } = setup();
    const pending = c.catchUp(true);
    c.marketApi.staticHistory = true;
    resolve([rows[0]]);
    await pending;
    assert.equal(c.lastClose, 1);
    assert.equal(c.hasPendingRecovery(), false);
});

// Incrementing the chart token invalidates in-flight history work after a symbol/timeframe switch.
test('a reply for a switched-away chart leaves the new candles untouched', async () => {
    const { c, resolve } = setup();
    const pending = c.catchUp(true);
    c.tok++;
    c.data = [bar(1, 99)];
    resolve(rows);
    await pending;
    assert.equal(c.data.length, 1);
    assert.equal(c.data[0].close, 99);
});
