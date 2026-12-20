// Cloudflare Worker, ES module. Set PAGES_ORIGIN to https://OWNER.github.io (no path).
const root = '/api/v1/futures/market/';
const rules = {
  symbol: /^[\p{L}\p{N}_-]{1,48}$/u,
  interval: /^\d{1,3}[mhdwM]$/,
  limit: /^(?:[1-9]\d?|1\d\d|200)$/,
  endTime: /^\d{1,16}$/
};
export async function relay(request, env, upstream = fetch) {
  const origin = request.headers.get('Origin');
  if (!origin || origin !== env.PAGES_ORIGIN || !/^https:\/\/[a-z0-9-]+\.github\.io$/.test(origin)) return new Response(null, { status: 403 });
  const headers = { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
  const fail = status => new Response('{}', { status, headers });
  if (request.method !== 'GET') return fail(405);
  const { pathname, searchParams: params } = new URL(request.url);
  if (!['tickers', 'trading_pairs', 'kline'].some(name => root + name === pathname)) return fail(404);
  if (pathname === root + 'kline') {
    if (!['symbol', 'interval', 'limit'].every(key => params.has(key))) return fail(400);
    for (const [key, value] of params) {
      if (!Object.hasOwn(rules, key) || !rules[key].test(value) || params.getAll(key).length !== 1) return fail(400);
    }
  } else if (params.size) return fail(400);
  const target = new URL(pathname, 'https://fapi.bitunix.com');
  target.search = params.toString();
  try {
    const result = await upstream(target.href, { redirect: 'error', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!result.ok) return fail(result.status === 429 ? 429 : 502);
    if (!result.headers.get('content-type')?.includes('application/json')) return fail(502);
    return new Response(result.body, { headers });
  } catch { return fail(502); }
}
export default { fetch: (request, env) => relay(request, env) };
