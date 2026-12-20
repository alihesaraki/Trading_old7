import { EXCHANGE_ID, EXCHANGE_IDS, KEYS, store } from './bootstrap.js';
import { BINANCE } from './exchange-binance.js';
import { createBitunixAdapter } from './exchange-bitunix.js';

/* ---------- Exchange registry ----------
   EXCHANGE is the adapter of the exchange this page runs against (chosen once at load, see EXCHANGE_ID in bootstrap.js). Everything that needs
   a REST path, a stream name or a reply format asks it; nothing else names an exchange. To add one: write an adapter (pure, frozen, same
   members as exchange-binance.js), register it below and in EXCHANGE_IDS (bootstrap.js), then give market-api.js its network functions.
   Pages reads build-time market files when direct REST is blocked. Local Node retains its existing route. */
const BITUNIX_DEFAULT_BASE = globalThis.document?.querySelector?.('meta[name="bitunix-proxy"]')?.content ||
    (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(globalThis.location?.hostname) ? '/proxy/bitunix' : 'https://fapi.bitunix.com');
const BITUNIX_BASE = /^(?:https:\/\/fapi\.bitunix\.com|\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)$/;
function bitunixApiBase() {
    const configured = store.get(KEYS.bitunixApiBase, '');
    return typeof configured === 'string' && BITUNIX_BASE.test(configured) ? configured : BITUNIX_DEFAULT_BASE;
}
const ADAPTERS = Object.freeze({ binance: BINANCE, bitunix: createBitunixAdapter({ apiBase: bitunixApiBase() }) });
/* [{ id, label, shortLabel }] in menu order (the exchange dropdown) */
export const EXCHANGE_CHOICES = Object.freeze(EXCHANGE_IDS.map(id => Object.freeze({ id, label: ADAPTERS[id].label, shortLabel: ADAPTERS[id].shortLabel })));
export const EXCHANGE = ADAPTERS[EXCHANGE_ID];
/* Persist the choice for the next load. Returns true when it was stored; the caller reloads the page (see watchlist/exchange-switch.js). */
export function saveExchangeChoice(id) {
    return EXCHANGE_IDS.includes(id) && store.set(KEYS.exchange, id) !== false;
}
