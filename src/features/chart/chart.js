import { $, TFMS, KEYS, log, store } from '../../shared/platform/bootstrap.js';
import { tickFmt, crossFmt, tzListeners } from '../../shared/platform/time-format.js';
import { state } from '../../shared/platform/state.js';
import { registerChartServices } from '../../shared/platform/chart-registry.js';
export { candle, bar } from '../../shared/platform/kline-transform.js';
import { appEvents, APP_EVENTS } from '../../shared/platform/events.js';
/* ---------- Chart ---------- */
// Fixed CSS pixels; minimumWidth also covers upstream CDN fallback builds.
import { syncPriceAxis } from './price-axis.js';
const PRICE_AXIS_WIDTH = 58;
/* The one shared chart instance: indicators, drawings, alerts and replay all attach to it.
   Colours here are only the first-paint defaults; background.js re-applies the saved look right after load. */
export const chart = LightweightCharts.createChart($('chart'), {
    autoSize: true,
    layout: { background: { type: 'solid', color: '#09101c' }, textColor: '#d1d4dc', fontFamily: 'Arial,sans-serif', fontSize: 11 },
    grid: { vertLines: { color: 'rgba(42,46,57,.25)' }, horzLines: { color: 'rgba(42,46,57,.25)' } },
    crosshair: { mode: 0, vertLine: { color: '#5d606b', labelBackgroundColor: '#2a2e39' }, horzLine: { color: '#5d606b', labelBackgroundColor: '#2a2e39' } },
    rightPriceScale: { fixedWidth: PRICE_AXIS_WIDTH, minimumWidth: PRICE_AXIS_WIDTH, borderColor: '#1d2940', ticksVisible: false, scaleMargins: { top: .08, bottom: .12 } },
    timeScale: { borderColor: '#1d2940', ticksVisible: false, timeVisible: true, secondsVisible: false, barSpacing: 9, minBarSpacing: 2, rightOffset: 6, rightBarStaysOnScroll: false, tickMarkMaxCharacterLength: 7, tickMarkFormatter: tickFmt },
    localization: { timeFormatter: crossFmt },
    /* Mouse wheel works like TradingView: wheel up zooms in, wheel down zooms out, anchored at the cursor's bar;
       a horizontal wheel/trackpad swipe pans through history. These are the library's own gestures, so they stay
       identical to TradingView's (including over the price axis, where the wheel zooms the price scale). */
    handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },
    handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: true }
});
/* Smaller axis font on phones (breakpoint matches the mobile layout in the CSS) */

/* New function objects make Lightweight Charts drop its cached tick labels and redraw the axis in the new zone. */
tzListeners.push(() => chart.applyOptions({ timeScale: { tickMarkFormatter: (t, type) => tickFmt(t, type) }, localization: { timeFormatter: t => crossFmt(t) } }));
/* The main candle series. Its price line is kept visible while the last-value label is hidden:
   the countdown badge (countdown.js) replaces the label so it can also show the time left. */
export const series = chart.addSeries(LightweightCharts.CandlestickSeries, { priceLineStyle: 1, priceLineColor: '#089981', lastValueVisible: false, priceLineVisible: true });
/* Invisible helper series extends the time axis three years beyond the latest candle.
   To keep low-timeframe charts responsive, intraday timeframes use one future anchor per day;
   daily/weekly/monthly charts use their natural calendar interval. These are axis-only points. */
const FUTURE_YEARS = 3;
const FUTURE_HORIZON = FUTURE_YEARS * 365 * 24 * 60 * 60;
export const fut = chart.addSeries(LightweightCharts.LineSeries, { color: 'rgba(0,0,0,0)', lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, autoscaleInfoProvider: () => null });
/* Axis-only future timestamps after `last` (unix seconds), shaped by timeframe so the point count stays small:
   monthly -> one per month; intraday -> every bar for 48 h, then one per day; 1D/1W -> natural step. */
export function futTimes(last) {
    const o = [];
    const intervalMs = TFMS[state.tf] || 60000;
    const interval = intervalMs / 1000;
    const end = last + FUTURE_HORIZON;

    if (state.tf === '1M') {
        const d = new Date(last * 1000);
        let y = d.getUTCFullYear(), m = d.getUTCMonth();
        while (Date.UTC(y, m + 1, 1) / 1000 <= end) {
            m++;
            if (m > 11) { y++; m = 0; }
            o.push({ time: Date.UTC(y, m, 1) / 1000 });
        }
        return o;
    }

    // Keep the near-future axis aligned to the selected intraday timeframe.
    // Daily anchors farther away avoid creating millions of points on 1m charts.
    if (intervalMs < 86400000) {
        const nearHorizon = Math.min(end, last + 48 * 60 * 60);
        for (let t = last + interval; t <= nearHorizon; t += interval) {
            o.push({ time: t });
        }
        const firstDaily = Math.floor(nearHorizon / 86400) * 86400 + 86400;
        for (let t = firstDaily; t <= end; t += 86400) {
            if (t > (o.length ? o[o.length - 1].time : last)) o.push({ time: t });
        }
        return o;
    }

    const step = intervalMs >= 604800000 ? interval : 86400;
    for (let t = last + step; t <= end; t += step) {
        o.push({ time: t });
    }
    return o;
}
/* Re-anchor the helper series after the candle data changed (no data -> no future axis) */
export const syncFut = () => fut.setData(state.data.length ? futTimes(state.data[state.data.length - 1].time) : []);
/* Register chart services - exposes chart, series, bars, state to other features via registry
   Also maintains backward compatibility through window.TVDR getter */
registerChartServices(chart, series, () => state.data, state);
// Store TVDR keys for drawings feature
/* `storage` is the never-throwing localStorage wrapper the drawings DrawingStore persists into; it is NOT the drawings store itself. */
chart.TVDR = { storage: store, keys: { prefix: KEYS.drawingsPrefix, defPrefix: KEYS.drawingDefPrefix } };
/* REST kline array -> chart candle: now imported from shared/platform/kline-transform.js */
/* WebSocket kline object -> chart candle: now imported from shared/platform/kline-transform.js */
/* Apply the symbol's price precision to the candle series and to every alternative chart-type series */
export const applyPrec = d => { if (!Number.isInteger(d) || d < 0) { log.warn('chart', new Error(`applyPrec ignored an invalid precision: ${d}`)); return; } /* a NaN minMove removes every price label */ const pf = { priceFormat: { type: 'price', precision: d, minMove: 1 / Math.pow(10, d) } }; series.applyOptions(pf); syncPriceAxis(chart, d); state.chartAlts.forEach(s => { try { s.applyOptions(pf); } catch (err) { log.warn('chart', err); } }); };


/* Subscribe to data-layer events for symbol/timeframe switches */
appEvents.on(APP_EVENTS.BARS_CLEARED, () => {
    /* Chart bars were cleared; reset series to empty state ready for new symbol/tf data */
    series.setData([]);
    syncFut();
});

appEvents.on(APP_EVENTS.PRICE_PRECISION_CHANGED, ({ precision }) => {
    /* Apply the symbol's price precision to the candle series and alternatives */
    applyPrec(precision);
});
