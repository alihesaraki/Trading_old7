import test from 'node:test';
import assert from 'node:assert/strict';
import { createBitunixFeed } from './bitunix-feed.js';
import { decodeFrame } from '../../shared/platform/exchange-bitunix.js';

test('Bitunix serializes heartbeat and churn, ignores stale events and keeps one reconnect', t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 10000 });
    const original = globalThis.WebSocket;
    t.after(() => { globalThis.WebSocket = original; });
    const writes = [], sockets = [], keys = new Set();
    globalThis.WebSocket = class {
        readyState = 1;
        send(text) { writes.push([Date.now(), text]); }
        close() { this.readyState = 3; }
    };
    let traffic = 0, frames = 0, immediate = false;
    const feed = createBitunixFeed({
        adapter: {
            limits: { wsMessagesPerSecond: 5, wsMaxSubscriptions: 300 },
            channelOfStream: () => true, subscribeMessage: op => op,
            pingMessage: () => 'ping', decodeFrame,
        },
        wanted: () => keys, onSocket: s => sockets.push(s), onOpen() {},
        onTraffic() { traffic++; }, onFrames(batch) { frames += batch.length; },
        onClose() { if (immediate) feed.reset(); },
    });
    feed.connect();
    const first = sockets[0];
    first.onopen();
    t.mock.timers.tick(0);
    t.mock.timers.tick(7900);
    keys.add('BTC');
    for (let i = 0; i < 10000; i++) feed.sync();
    t.mock.timers.tick(0);
    t.mock.timers.tick(100);
    t.mock.timers.tick(100);
    assert.deepEqual(writes, [[17900, 'subscribe'], [18100, 'ping']]);
    first.onmessage({ data: 'junk' });
    assert.equal(traffic, 0);
    first.onclose();
    const tick = { data: JSON.stringify({ ch: 'tickers', ts: 5, data: [{ s: 'BTCUSDT', la: '42' }] }) };
    first.onmessage(tick);
    t.mock.timers.tick(1999);
    assert.equal(sockets.length, 1);
    t.mock.timers.tick(1);
    const second = sockets[1];
    second.onopen();
    second.onmessage({ data: '{"op":"ping","pong":1}' });
    for (let i = 0; i < 50000; i++) second.onmessage(tick);
    assert.equal(frames, 50000);
    assert.equal(traffic, 50001);
    immediate = true;
    second.onclose();
    t.mock.timers.tick(30000);
    assert.equal(sockets.length, 3);
});

test('Bitunix bounds channel checks, batches subscriptions and frees slots before adding', t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 10000 });
    const original = globalThis.WebSocket;
    t.after(() => { globalThis.WebSocket = original; });
    const messages = [];
    globalThis.WebSocket = class {
        readyState = 1;
        send(text) { messages.push(JSON.parse(text)); }
    };
    let socket, checks = 0;
    const keys = new Set(['invalid', ...Array.from({ length: 2000 }, (_, i) => `price:${i}`)]);
    const feed = createBitunixFeed({
        adapter: {
            limits: { wsMessagesPerSecond: 5, wsMaxSubscriptions: 300 },
            channelOfStream(key) { checks++; return key !== 'invalid'; },
            subscribeMessage: (op, batch) => JSON.stringify({ op, batch }),
        },
        wanted: () => keys, onSocket(s) { socket = s; }, onOpen() {},
    });
    feed.connect();
    socket.onopen();
    t.mock.timers.tick(0);
    for (let i = 0; i < 7; i++) t.mock.timers.tick(200);
    assert.equal(messages.length, 7);
    assert.ok(messages.every(m => m.op === 'subscribe' && m.batch.length === 40));
    assert.deepEqual(messages.flatMap(m => m.batch), [...keys].slice(1, 281));
    assert.ok(checks <= 281 * 8);
    keys.delete('price:0');
    feed.sync();
    feed.sync();
    t.mock.timers.tick(0);
    t.mock.timers.tick(200);
    assert.deepEqual(messages.slice(7), [
        { op: 'unsubscribe', batch: ['price:0'] },
        { op: 'subscribe', batch: ['price:280'] },
    ]);
});
