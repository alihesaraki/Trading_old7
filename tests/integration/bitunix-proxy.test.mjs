/*
 * Integration test — the Bitunix same-origin proxy (scripts/bitunix-proxy.mjs)
 *
 * Why: Bitunix sends no CORS headers, so the app reaches it only through this proxy. It must forward the three public market-data paths and
 * nothing else, always to the fixed upstream host.
 * Expected behaviour: allowed paths map to https://fapi.bitunix.com with their query; every other path, other prefix, or path-escaping trick is null.
 * Forwarding policy is tested with a local fetch mock; no network required.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bitunixTarget, proxyBitunix } from '../../scripts/bitunix-proxy.mjs';

test('public ticker forwarding omits credentials and refuses redirects', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => Response.json({ code: 0 }));
  const response = { writeHead(status) { this.status = status; return this; }, end() {} };
  const url = '/proxy/bitunix/api/v1/futures/market/tickers';
  await proxyBitunix({ method: 'GET', url }, response);
  assert.equal(response.status, 200);
  assert.equal(fetchMock.mock.callCount(), 1);
  const [target, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(target, bitunixTarget(url));
  assert.equal(options.redirect, 'error');
  assert.equal(options.credentials, 'omit');
  assert.deepEqual(options.headers, { Accept: 'application/json' });
});

test('market-data paths are forwarded with their query string', () => {
  assert.equal(bitunixTarget('/proxy/bitunix/api/v1/futures/market/tickers'), 'https://fapi.bitunix.com/api/v1/futures/market/tickers');
  assert.equal(bitunixTarget('/proxy/bitunix/api/v1/futures/market/kline?symbol=BTCUSDT&interval=1d&limit=200'), 'https://fapi.bitunix.com/api/v1/futures/market/kline?symbol=BTCUSDT&interval=1d&limit=200');
  assert.equal(bitunixTarget('/proxy/bitunix/api/v1/futures/market/trading_pairs'), 'https://fapi.bitunix.com/api/v1/futures/market/trading_pairs');
});

test('anything else is refused: other endpoints, traversal, other prefixes, a host smuggled into the path', () => {
  for (const url of [
    '/proxy/bitunix/api/v1/futures/account', '/proxy/bitunix/api/v1/futures/market/kline/../../account', '/proxy/bitunix/api/v1/futures/market/kline/x',
    '/proxy/bitunix//evil.com/api/v1/futures/market/tickers', '/proxy/bitunix', '/proxy/binance/api/v1/futures/market/tickers', '/index.html',
    '/proxy/bitunix/api/v1/futures/market/tickers%2F..%2Faccount',
  ]) assert.equal(bitunixTarget(url), null, url);
});
