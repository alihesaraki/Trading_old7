/* ---------- Bitunix live feed (WebSocket transport) ----------
   Same job as the Binance half of websocket.js, different protocol: one public socket, { op:'subscribe', args:[{ symbol, ch }] } messages, no
   per-request acknowledgement, and a documented limit of 5 messages per second (pings and subscriptions both count) and 300 subscriptions.
   This module only moves bytes: WHICH streams are wanted and WHAT a decoded frame does are injected by websocket.js, so the chart, the watchlist
   rows and the multi-chart panes behave exactly as they do on Binance.
   - Subscription changes are sent one message per gap, unsubscribes first (they free slots), at most BATCH streams per message.
   - A ping goes out every PING_MS: the pong is the traffic the watchdog needs to tell a quiet coin from a dead socket.
   - Unsubscribing is the least documented part of the protocol. If it were ignored the subscriptions would pile up towards the 300 limit, so after
     CHURN_RECONNECT unsubscribes the socket is replaced by a fresh one (which starts empty) as soon as nothing is queued. */
const BATCH = 40, PING_MS = 8000, CHURN_RECONNECT = 150, RECONNECT_MAX_MS = 30000;

export function createBitunixFeed({ adapter, wanted, onSocket, onTraffic, onFrames, onOpen, onClose }) {
    const gap = Math.ceil(1000 / adapter.limits.wsMessagesPerSecond), maxSubscriptions = adapter.limits.wsMaxSubscriptions - 20;
    let socket = null, sent = new Set(), flushTimer = 0, pingTimer = 0, retryTimer = 0, lastSend = 0, failures = 0, unsubscribed = 0, hadSocket = false, gotTraffic = false;
    let pingPending = false;
    const open = () => socket && socket.readyState === 1;
    /* Respect the message rate even for callers that arrive together (a ping and a subscription batch) */
    function send(text) {
        if (!open()) return false;
        lastSend = Date.now();
        socket.send(text);
        return true;
    }
    function flush() {
        flushTimer = 0;
        if (!open()) return;
        const wait = lastSend + gap - Date.now();
        if (wait > 0) { flushTimer = setTimeout(flush, wait); return; }
        if (pingPending) {
            pingPending = false;
            send(adapter.pingMessage(Date.now()));
            flushTimer = setTimeout(flush, gap);
            return;
        }
        // wanted() is an ordered Set: chart streams have priority over the overflow.
        const desired = new Set();
        for (const key of wanted()) {
            if (desired.size >= maxSubscriptions) break;
            if (adapter.channelOfStream(key)) desired.add(key);
        }
        const batch = [];
        for (const key of sent) {
            if (!desired.has(key)) batch.push(key);
            if (batch.length === BATCH) break;
        }
        const removing = batch.length > 0;
        if (!removing) {
            for (const key of desired) {
                if (!sent.has(key)) batch.push(key);
                if (batch.length === BATCH) break;
            }
        }
        if (!batch.length) {
            if (unsubscribed > CHURN_RECONNECT) { unsubscribed = 0; connect(); }
            return;
        }
        const message = adapter.subscribeMessage(removing ? 'unsubscribe' : 'subscribe', batch);
        for (const key of batch) { if (removing) { sent.delete(key); unsubscribed++; } else sent.add(key); }
        if (message) send(message);
        flushTimer = setTimeout(flush, gap);
    }
    const sync = () => { if (open() && !flushTimer) flushTimer = setTimeout(flush, 0); };
    function connect() {
        clearTimeout(retryTimer); clearTimeout(flushTimer); clearInterval(pingTimer);
        retryTimer = flushTimer = 0;
        pingPending = false;
        if (socket) { socket.onopen = socket.onmessage = socket.onclose = null; try { socket.close(); } catch (_) { /* already closing */ } }
        const current = socket = new WebSocket(adapter.wsUrl);
        sent = new Set(); unsubscribed = 0; gotTraffic = false;
        onSocket(current);
        current.onopen = () => {
            if (socket !== current) return;
            pingTimer = setInterval(() => { pingPending = true; sync(); }, PING_MS);
            sync();
            onOpen({ reconnected: hadSocket });
            hadSocket = true;
        };
        current.onmessage = event => {
            if (socket !== current) return;
            const now = Date.now(), { frames, pong } = adapter.decodeFrame(event.data);
            if (!pong && !frames.length) return;
            gotTraffic = true; failures = 0;
            onTraffic(now);
            if (frames.length) onFrames(frames, now);
        };
        current.onclose = () => {
            if (socket !== current) return;
            clearInterval(pingTimer); clearTimeout(flushTimer); flushTimer = 0;
            socket = null;
            onClose();
            if (socket) return; // onClose may have already reconnected.
            if (!gotTraffic) failures++;
            retryTimer = setTimeout(connect, gotTraffic ? 1000 : Math.min(RECONNECT_MAX_MS, 1000 * 2 ** Math.min(failures, 5)));
        };
    }
    return { connect, sync, reset: connect };
}
