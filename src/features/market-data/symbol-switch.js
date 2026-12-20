import { getService } from '../../shared/platform/chart-registry.js';
import { appEvents, APP_EVENTS } from '../../shared/platform/events.js';
import { stash } from '../chart/index.js';
import { loadChart } from './history.js';
import { syncWS } from './websocket.js';
import { state } from '../../shared/platform/state.js';
import { $ } from '../../shared/platform/bootstrap.js';
/* ---------- Symbol / timeframe switch ----------
   The toolbar only announces TIMEFRAME_CHANGED; the data layer resets what is tied to the old key and loads the new one. */
appEvents.on(APP_EVENTS.HISTORY_RELOAD_REQUIRED, () => {
    resetState();
    loadChart(false, true);
});
appEvents.on(APP_EVENTS.TIMEFRAME_CHANGED, () => {
    resetState();
    loadChart();
    syncWS();
    /* A timeframe change may also change the displayed precision. */
    /* The event contract is { precision } (see events.js); without it the chart computed minMove = 1 / 10^undefined = NaN and lost its price labels. */
    const info = state.map[state.sym];
    if (info) appEvents.emit(APP_EVENTS.PRICE_PRECISION_CHANGED, { symbol: state.sym, precision: info.dec });
});
/* Clear everything tied to the current symbol/timeframe (current data goes to the cache first) */
export function resetState() {
    getService('replayEngine') && getService('replayEngine').beforeSwitch(); /* un-hide replayed candles so the cache keeps the full list */
    stash();
    /* invalidates every in-flight request of the old symbol / timeframe (see the `tok` guard in history.js) */
    state.tok++;
    state.loadTry = 0; /* new symbol / timeframe: start the retry back-off from the beginning */
    $('ld').textContent = 'Loading history…';
    state.ctl && state.ctl.abort();
    appEvents.emit(APP_EVENTS.BARS_CLEARED);
    state.data = [];
    state.noMore = false;
    state.loadingOld = false;
    state.lastClose = null;
    state.closeAt = 0;
    state.pend = null;
    state.curKey = '';
    getService('indicatorsEngine') && getService('indicatorsEngine').clear();
}
