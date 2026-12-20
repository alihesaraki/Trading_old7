// Manual public-market probe. No credentials. Node 24; optionally use --use-env-proxy.
import { createBitunixAdapter } from '../src/shared/platform/exchange-bitunix.js';
const adapter = createBitunixAdapter();
const duration = Number(process.argv[2] || 300);
if (!Number.isInteger(duration) || duration < 20 || duration > 3600) throw new Error('Expected 20..3600 seconds per connection');
let latest = 0;
async function probe(round) {
  await new Promise((resolve, reject) => {
    const ws = new WebSocket(adapter.wsUrl);
    let ticks = 0, pongs = 0, last = 0, ping, done = false;
    const start = Date.now();
    const end = setTimeout(() => finish(!ticks || !pongs || Date.now() - last > 30000 ? 'No fresh BTCUSDT ticks or pong' : ''), duration * 1000);
    function finish(reason) {
      if (done) return;
      done = true;
      clearTimeout(end);
      clearInterval(ping);
      ws.close();
      console.log(JSON.stringify({ round, elapsedMs: Date.now() - start, ticks, pongs, latest }));
      if (reason) reject(new Error(reason)); else resolve();
    }
    ws.onopen = () => {
      ws.send(adapter.subscribeMessage('subscribe', ['price:BTCUSDT', 'kline:BTCUSDT:1m']));
      ping = setInterval(() => { if (ws.readyState === 1) ws.send(adapter.pingMessage(Date.now())); }, 8000);
    };
    ws.onmessage = ({ data }) => {
      const decoded = adapter.decodeFrame(data);
      if (decoded.pong) pongs++;
      for (const frame of decoded.frames) {
        if (frame.s !== 'BTCUSDT' || !(frame.E > latest)) continue;
        latest = frame.E;
        last = Date.now();
        ticks++;
        if (ticks === 1) console.log(`Round ${round}: received BTCUSDT timestamp ${latest}`);
      }
    };
    ws.onerror = () => finish('WebSocket error');
    ws.onclose = () => finish('Unexpected disconnect');
  });
}
await probe(1);
await new Promise(resolve => setTimeout(resolve, 1500));
await probe(2);
