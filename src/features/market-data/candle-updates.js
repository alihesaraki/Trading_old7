import { getService } from '../../shared/platform/chart-registry.js';
import { state } from '../../shared/platform/state.js';
import { appEvents, APP_EVENTS } from '../../shared/platform/events.js';
/* ---------- Apply one candle (new or still forming) to the chart ----------
   market-data publishes BAR_UPDATED event; chart feature subscribes and updates itself.
   This decouples market-data from chart and respects layering: data->ui communication via events only. */
export function applyBar(b) {
    if (getService('replayEngine') && getService('replayEngine').intercept(b))
        return; /* bar replay running: real-time candles are parked */
    const n = state.data.length;
    if (!n)
        return;
    const l = state.data[n - 1].time;
    /* same open time = the forming candle changed: replace it in place (never push a duplicate) */
    if (b.time === l) {
        state.data[n - 1] = b;
        appEvents.emit(APP_EVENTS.BAR_UPDATED, { candle: b, isUpdate: true });
        return;
    }
    if (b.time < l)
        return; /* older candles are ignored */
    /* new candle: if the newest candle is on screen, scroll along with it (the future points would otherwise stop the auto-scroll) */
    const ts = (() => {
        try {
            const chart = state.chart || getService('chart');
            return chart && typeof chart.timeScale === 'function' ? chart.timeScale() : null;
        } catch (err) {
            return null;
        }
    })();
    const rg = ts && typeof ts.getVisibleLogicalRange === 'function' ? ts.getVisibleLogicalRange() : null;
    const follow = !!rg && rg.from <= n - 1 && rg.to >= n - 1;
    state.data.push(b);
    appEvents.emit(APP_EVENTS.BAR_UPDATED, { candle: b, isUpdate: false, follow, timeScale: ts, range: rg });
}
