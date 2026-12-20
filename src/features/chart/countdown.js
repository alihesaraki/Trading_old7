import { getService } from '../../shared/platform/chart-registry.js';
import { $, TFMS } from '../../shared/platform/bootstrap.js';
import { state } from '../../shared/platform/state.js';
import { chart, series } from './chart.js';
import { appEvents, APP_EVENTS } from '../../shared/platform/events.js';
import { fmt } from '../../shared/platform/format.js';
import { resetChartView } from './fit.js';
/* ---------- Countdown label on the price scale + per-frame work ---------- */
import { fitPriceLabel } from './fit-price.js';
export const cd = $('cd'), cdPrice = $('cdPrice'), cdTime = $('cdTime');
let cdTxt = '', livePriceTxt = '', cdY = -1;
let lastSecond, lastTf, lastPrice, lastDecimals, lastLive;
export const p2 = n => String(n).padStart(2, '0');
/* "1d 02:03" style remaining time. Frames longer than a day drop seconds because they would flicker needlessly. */
export function fmtCD(ms) {
    let s = Math.floor(Math.max(0, ms) / 1000);
    const d = Math.floor(s / 86400);
    s %= 86400;
    const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), longFrame = (TFMS[state.tf] || 0) > 86400000;
    return (d ? d + 'd ' : '') + (d || h ? p2(h) + ':' : '') + p2(m) + (longFrame ? '' : ':' + p2(s % 60));
}
/* Container height is cached from a ResizeObserver: reading clientHeight every frame would force layout */
const jumpEl = $('jumpNow'), cwEl = $('cw');
let cwH = 0;
if (typeof ResizeObserver === 'function') new ResizeObserver(() => { cwH = cwEl.clientHeight; }).observe(cwEl);
/* Runs on every animation frame, so it only writes to the DOM when a value actually changed
   (text, colour, width, position are all compared with their last written value first). */
export function loop() {
    requestAnimationFrame(loop);
    const jump = jumpEl, priceW = chart.priceScale('right').width(), jumpRight = priceW + 8;
    /* Keep the shortcut above the time axis instead of overlapping its labels. */
    const ts = chart.timeScale();
    const timeAxisH = ts.height() || 28;
    if (jump) {
        const range = ts.getVisibleLogicalRange();
        // Indicator timestamps can shift candle indices on the shared logical axis.
        const latest = range && state.data.length ? ts.timeToIndex(state.data[state.data.length - 1].time) : null;
        const canReset = latest != null && (latest < range.from || latest > range.to);
        if (jump.disabled === canReset) jump.disabled = !canReset;
    }
    const jumpBottom = timeAxisH + 6;
    if (jump && jump.dataset.right !== String(jumpRight)) {
        jump.style.right = jumpRight + 'px';
        jump.dataset.right = String(jumpRight);
    }
    if (jump && jump.dataset.bottom !== String(jumpBottom)) {
        jump.style.bottom = `calc(var(--tb-b, 0px) + ${jumpBottom}px)`;
        jump.dataset.bottom = String(jumpBottom);
    }
    getService('indicatorsEngine')?.frame(cwH, priceW, timeAxisH);
    const replaying = !!getService('replayEngine')?.on();
    if (state.skewOk && state.closeAt && state.data.length && !replaying) { /* 300ms grace so the final tick of the old candle can arrive first */
        const late = Date.now() + state.skew - state.closeAt;
        if (late >= 300 && late < 5000) /* forced only within 0.3-5 s after the close; outside that window no local candle is drawn */
            appEvents.emit(APP_EVENTS.CANDLE_ROLLOVER_DUE);
    }
    if (replaying || state.lastClose == null || !state.closeAt) {
        if (cd.style.display !== 'none') cd.style.display = 'none';
        return;
    }
    /* Hide the badge in replay mode, before data exists, or when the price is scrolled out of the visible pane */
    const y = series.priceToCoordinate(state.lastClose);
    const H = chart.panes()[0].getHeight(), badgeWidth = priceW - 4;
    if (y == null || y < 0 || y > H || H < 36 || badgeWidth <= 0) {
        if (cd.style.display !== 'none') cd.style.display = 'none';
        return;
    }
    const remaining = state.closeAt - (Date.now() + state.skew), col = state.lastUp ? state.cUp : state.cDn;
    const second = Math.floor(Math.max(0, remaining) / 1000);
    if (cd.style.display !== 'flex')
        cd.style.display = 'flex';
    const resized = cd.style.width !== badgeWidth + 'px';
    if (resized) cd.style.width = badgeWidth + 'px';
    if (resized || second !== lastSecond || state.tf !== lastTf) {
        lastSecond = second; lastTf = state.tf;
        const txt = fmtCD(remaining);
        if (resized || txt !== cdTxt) fitPriceLabel(cdTime, cdTxt = txt, badgeWidth);
    }
    const live = state.map[state.sym], price = live ? live.p : state.lastClose;
    if (resized || price !== lastPrice || live?.dec !== lastDecimals || !!live !== lastLive) {
        lastPrice = price; lastDecimals = live?.dec; lastLive = !!live;
        const text = live ? fmt(live) : String(price);
        if (resized || text !== livePriceTxt) fitPriceLabel(cdPrice, livePriceTxt = text, badgeWidth);
    }
    if (col !== state.cdCol) {
        state.cdCol = col;
        series.applyOptions({ priceLineVisible: true, lastValueVisible: false, priceLineColor: col });
        cd.style.background = `color-mix(in srgb, ${col} 16%, rgba(13,16,23,.96))`;
        cd.style.borderColor = `color-mix(in srgb, ${col} 48%, #343b4b)`;
        cd.style.color = col;
    }
    const yy = Math.max(2, Math.min(H - 34, Math.round(y - 16)));
    if (yy !== cdY) {
        cdY = yy;
        cd.style.transform = `translateY(${yy}px)`;
    }
}
$('jumpNow').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); resetChartView(); });
requestAnimationFrame(loop);
