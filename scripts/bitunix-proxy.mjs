/* Same-origin proxy for Bitunix's public market data. Bitunix sends no CORS headers, so a browser cannot read https://fapi.bitunix.com directly; the
   page asks "/proxy/bitunix/api/v1/futures/market/..." on its own origin and this server forwards it. Only the public market-data GET paths below are
   forwarded (never anything that needs a key), and the target host is fixed, so this cannot be used to reach another server. */
import * as http from 'node:http';
// Honor configured HTTPS routing on Node versions that support proxy-aware fetch.
if (process.env.HTTPS_PROXY || process.env.https_proxy) http.setGlobalProxyFromEnv?.();
const UPSTREAM = 'https://fapi.bitunix.com';
const PREFIX = '/proxy/bitunix';
const ALLOWED = /^\/api\/v1\/futures\/market\/(?:kline|tickers|trading_pairs)$/;
const TIMEOUT_MS = 15000;

/* "/proxy/bitunix/api/v1/futures/market/kline?symbol=X" -> the upstream URL, or null when the path is not an allowed market-data path */
export function bitunixTarget(requestUrl) {
    if (!requestUrl.startsWith(PREFIX + '/')) return null;
    const rest = requestUrl.slice(PREFIX.length), queryAt = rest.indexOf('?');
    const path = queryAt < 0 ? rest : rest.slice(0, queryAt), query = queryAt < 0 ? '' : rest.slice(queryAt);
    return ALLOWED.test(path) ? UPSTREAM + path + query : null;
}

/* Handles one request; returns false when the URL is not a proxy URL so the caller serves it as a normal file. */
export async function proxyBitunix(request, response) {
    if (!request.url?.startsWith(PREFIX + '/')) return false;
    const target = bitunixTarget(request.url);
    if (!target || request.method !== 'GET') { response.writeHead(target ? 405 : 404, { 'Cache-Control': 'no-store' }).end(); return true; }
    try {
        // Keep every hop within the fixed upstream policy. Public data needs no credentials.
        const upstream = await fetch(target, {
            headers: { Accept: 'application/json' }, redirect: 'error', credentials: 'omit',
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const body = Buffer.from(await upstream.arrayBuffer());
        response.writeHead(upstream.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(body);
    }
    catch (_) { response.writeHead(502, { 'Cache-Control': 'no-store' }).end(); }
    return true;
}
