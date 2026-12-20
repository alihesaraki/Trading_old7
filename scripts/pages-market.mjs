import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { createBitunixAdapter, unwrapReply } from '../src/shared/platform/exchange-bitunix.js';

const api = createBitunixAdapter();
const dir = '_pages/bitunix';
await mkdir(dir, { recursive: true });
async function save(name, url) {
    await wait(160);
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const reply = await response.json();
    if (!unwrapReply(reply).length) throw new Error('Empty market data');
    await writeFile(`${dir}/${name}.json`, JSON.stringify({ code: 0, data: reply.data, saved: Date.now() }));
    return reply;
}
const snapshotTime = Date.now();
const tickers = await save('tickers', api.tickersUrl());
const pairs = await save('trading_pairs', api.tradingPairsUrl());
const active = new Set(api.parsePairs(pairs).map(p => p.symbol));
const top = api.parseTickers(tickers).filter(t => active.has(t.symbol) && /^[A-Z0-9]+USDT$/.test(t.symbol)).sort((a,b) => Number(b.quoteVolume) - Number(a.quoteVolume));
const symbols = [...new Set(['BTCUSDT','ETHUSDT','SOLUSDT', ...top.map(t => t.symbol)])].slice(0, 20);
const ready = new Set();
let count = 0;
let failed = 0;
for (const symbol of symbols) {
    for (const interval of '1h 15m 1m 5m 4h 1d 3m 30m 2h 6h 8h 12h 3d 1w 1M'.split(' ')) {
        try {
            await save(`${symbol}-${interval}`, api.klinesUrl({ symbol, interval, limit: 200 }));
            ready.add(symbol);
            count++;
            failed = 0;
        } catch (err) {
            console.warn(symbol, interval, err.message);
            if (++failed >= 5 || err.message === 'HTTP 429') throw err;
        }
    }
}
if (!ready.has('BTCUSDT')) throw new Error('Missing default market');
await writeFile(`${dir}/tickers.json`, JSON.stringify({ code: 0, saved: snapshotTime, data: tickers.data.filter(item => ready.has(item.symbol)) }));
console.log(`Saved ${count} Bitunix history files`);
