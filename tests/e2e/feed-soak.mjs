// Run with node --test tests/e2e/feed-soak.mjs (virtual clock, no network).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBitunixFeed } from '../../src/features/market-data/bitunix-feed.js';
import { createBitunixAdapter } from '../../src/shared/platform/exchange-bitunix.js';

test('one virtual hour of subscription churn and heartbeat contention', t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 100000 });
    const original = globalThis.WebSocket;
    t.after(() => { globalThis.WebSocket = original; });
    let last = 0, connections = 0, pings = 0, writes = 0;
    const active = new Set(), keys = new Set();
    globalThis.WebSocket = class {
        readyState = 1;
        close() { this.readyState = 3; }
        send(text) {
            assert.ok(Date.now() - last >= 200);
            last = Date.now();
            writes++;
            const { op, args } = JSON.parse(text);
            if (op === 'ping') { pings++; return; }
            for (const { symbol } of args) {
                if (op === 'subscribe') active.add(symbol);
                else assert.ok(active.delete(symbol));
            }
            assert.ok(active.size <= 280);
        }
    };
    const feed = createBitunixFeed({
        adapter: createBitunixAdapter(), wanted: () => keys, onOpen() {},
        onSocket(socket) {
            active.clear();
            connections++;
            setTimeout(() => socket.onopen(), 1);
        },
    });
    feed.connect();
    for (let second = 0; second < 3600; second++) {
        keys.clear();
        for (let i = 0; i < 80; i++) keys.add(`price:S${second + i}USDT`);
        feed.sync();
        for (let j = 0; j < 10; j++) t.mock.timers.tick(100);
    }
    for (let j = 0; j < 30; j++) t.mock.timers.tick(100);
    assert.deepEqual(active, new Set([...keys].map(k => k.slice(6))));
    assert.ok(pings > 400 && connections > 20);
    t.diagnostic(JSON.stringify({ connections, writes, pings }));
});
