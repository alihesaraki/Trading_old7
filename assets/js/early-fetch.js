/* Early coin-list download.
   The app starts only after the loader has opened local storage and downloaded + parsed three bundles, so its first request used to leave
   several hundred milliseconds after the page began loading. This tiny script (it is the first thing the page runs) sends the two
   coin-list requests at once; core/http.js hands the reply to the first caller that asks for the same URL (see takeEarly there).
   Nothing here is required: if a request fails, is too old or the URL does not match, the app downloads the list itself as before.
   The URLs must stay identical to EXCHANGE.ticker24hUrl / tickerPricesUrl in src/core/exchange.js and API in src/core/bootstrap.js. */
(function () {
  'use strict';
  /* extra charts (iframes with ?pane=N) take their coin list from the main page and never download one */
  if (/[?&]pane=[1-3](?:&|$)/.test(location.search) || typeof fetch !== 'function') return;
  /* Same stored choice the app reads (EXCHANGE_ID in bootstrap.js); the URLs must match what market-api.js requests for that exchange. */
  var exchange = 'binance';
  try { if (JSON.parse(localStorage.getItem((window.tradingScope || '') + 'exchange')) === 'bitunix') exchange = 'bitunix'; } catch (e) { /* blocked storage: Binance */ }
  var API = 'https://fapi.binance.com';
  if (exchange === 'bitunix') {
    API = window.document?.querySelector?.('meta[name="bitunix-proxy"]')?.content || (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? '/proxy/bitunix' : 'https://fapi.bitunix.com');
    try { var base = JSON.parse(localStorage.getItem((window.tradingScope || '') + 'bitunixApiBase')); if (typeof base === 'string' && /^(https:\/\/fapi\.bitunix\.com|\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*)$/.test(base)) API = base; } catch (e) { /* default */ }
  }
  var early = Object.create(null);
  function start(path) {
    var url = API + path;
    var request = fetch(url).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (rows) {
      /* Binance replies with a list, Bitunix with { code: 0, data: [...] }; any other object is an error left to the normal request, which reports it properly */
      if (!Array.isArray(rows) && !(rows && rows.code === 0 && Array.isArray(rows.data))) throw new Error('unexpected reply');
      return rows;
    });
    request.catch(function () { /* the app repeats a failed request itself; this only keeps the rejection from being reported as unhandled */ });
    early[url] = { startedAt: Date.now(), request: request };
  }
  /* small price list first: it is about a sixth of the size and unlocks the prices; the full 24h list follows with volumes */
  if (exchange === 'bitunix') {
    start('/api/v1/futures/market/tickers');
    // Match the scoped directory key and six-hour TTL in market-api.
    var cached;
    try { cached = JSON.parse(localStorage.getItem((window.tradingScope || '') + 'exchangePairs.v1@bitunix')); } catch (_) {}
    if (!(cached && Array.isArray(cached.rows) && Date.now() - cached.time < 21600000)) {
      start('/api/v1/futures/market/trading_pairs');
    }
  }
  else {
    // The normal HTTP queue resumes automatically after the shared cooldown.
    try { if (Number(localStorage.getItem('binance.market.pause.v1')) > Date.now()) return; } catch (_) {}
    start('/fapi/v2/ticker/price');
    start('/fapi/v1/ticker/24hr');
  }
  window.__earlyFetch = early;
  // Release unused replies once takeEarly's freshness window has elapsed.
  setTimeout(function () {
    if (window.__earlyFetch === early) delete window.__earlyFetch;
  }, 30000);
})();
