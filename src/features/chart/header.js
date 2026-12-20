import { EXCHANGE } from '../../shared/platform/exchange.js';
import { store, KEYS, $, TFS } from '../../shared/platform/bootstrap.js';
import { state } from '../../shared/platform/state.js';

import { typeKind, lineCfg } from './chart-type.js';
import { esc } from '../../shared/platform/dom.js';
import { chart } from './chart.js';
import { appEvents, APP_EVENTS } from '../../shared/platform/events.js';
import { fmt } from '../../shared/platform/format.js';
/* ---------- Chart header (TradingView-style status line, top-left of the chart) ----------
   Row: [Symbol name] [Chart value: O H L C of the selected candle] [Bar change: +x (+y%)].
   "Selected candle" = the candle under the crosshair, or the latest candle while the crosshair is off the chart.
   Each part has its own show/hide toggle in Settings -> Symbol -> Status line. */
const HEADER_DEFAULT = { name: true, values: true, change: false };
export const headerCfg = Object.assign({}, HEADER_DEFAULT);
(() => {
    const saved = store.get(KEYS.hdr);
    if (saved && typeof saved === 'object') for (const k of Object.keys(HEADER_DEFAULT)) if (typeof saved[k] === 'boolean') headerCfg[k] = saved[k];
})();
export function setHeaderOpt(key, on) {
    if (!(key in HEADER_DEFAULT)) return;
    headerCfg[key] = !!on;
    store.set(KEYS.hdr, headerCfg);
    headerValues();
}
export function resetHeaderCfg() {
    Object.assign(headerCfg, HEADER_DEFAULT);
    store.set(KEYS.hdr, headerCfg);
    headerValues();
}

/* which prices each chart type reports (TradingView: line-like types show only the close) */
const HEADER_FIELDS = { line: 'c', linemk: 'c', step: 'c', area: 'c', baseline: 'c', columns: 'c', hlcarea: 'hlc', hilo: 'hl' };
const HEADER_LABELS = { o: 'O', h: 'H', l: 'L', c: 'C' };
let hdrTime = null, hdrHtml = null, hdrRaf = 0;

/* index of the candle with exactly this time (data is sorted ascending), -1 when there is none */
function hdrIndex(t) {
    let lo = 0, hi = state.data.length - 1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1, v = state.data[mid].time;
        if (v === t) return mid;
        if (v < t) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
}
const hdrNum = (v, dec) => v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });

/* Re-render the O/H/L/C and change parts. Heikin-Ashi shows the HA values, and the colour follows the
   "previous close" candle setting; the DOM is only touched when the generated HTML actually changed. */
export function headerValues() {
    hdrRaf = 0;
    const tl = $('tl'), ttl = $('ttl'), hv = $('hv');
    let html = '';
    const n = state.data.length;
    if (n && (headerCfg.values || headerCfg.change)) {
        let i = hdrTime == null ? -1 : hdrIndex(hdrTime);
        if (i < 0) i = n - 1; /* crosshair off the chart or over the empty future area -> latest candle */
        const ha = state.chartType === 'ha' && state.haArr.length === n, src = ha ? state.haArr : state.data, b = src[i];
        if (b) {
            const dec = state.map[state.sym] ? state.map[state.sym].dec : Math.min(8, (String(b.close).split('.')[1] || '').length);
            const kind = typeKind();
            const up = b.close >= b.open;
            const col = kind === 'line' ? lineCfg.color : up ? state.cUp : state.cDn;
            if (headerCfg.values)
                for (const f of (HEADER_FIELDS[state.chartType] || 'ohlc'))
                    html += `<span class="hv-i"><span class="hv-l">${HEADER_LABELS[f]}</span><span class="hv-v">${hdrNum(b[{ o: 'open', h: 'high', l: 'low', c: 'close' }[f]], dec)}</span></span>`;
            if (headerCfg.change && i > 0 && state.data[i - 1].close) {
                const d = state.data[i].close - state.data[i - 1].close, pc = state.data[i - 1].close, sg = d >= 0 ? '+' : '−'; /* the change is always real price movement, also for Heikin-Ashi */
                html += `<span class="hv-i hv-chg">${sg}${hdrNum(Math.abs(d), dec)} (${sg}${Math.abs(d / pc * 100).toFixed(2)}%)</span>`;
            }
            if (html) html = `<span class="hv-wrap" style="color:${esc(col)}">${html}</span>`;
        }
    }
    if (html !== hdrHtml) { hdrHtml = html; hv.innerHTML = html; }
    hv.hidden = !html;
    ttl.hidden = !headerCfg.name;
    tl.hidden = ttl.hidden && hv.hidden;
    $('cw').classList.toggle('hdr-off', tl.hidden);
    placeLegend();
}
/* coalesce bursts (crosshair moves, live ticks) into one render per frame */
appEvents.on(APP_EVENTS.HEADER_VALUES_DIRTY, scheduleHeaderValues);
function scheduleHeaderValues() { if (!hdrRaf) hdrRaf = requestAnimationFrame(headerValues); }

/* the indicator legend sits right under the header, wherever it wraps to (TradingView stacks them the same way) */
/* Publishes the legend's top offset as a CSS variable; hidden header -> small fixed margin */
function placeLegend() {
    const tl = $('tl'), top = tl.hidden ? 8 : tl.offsetTop + tl.offsetHeight + 4;
    $('cw').style.setProperty('--lg-top', top + 'px');
}
if (window.ResizeObserver) new ResizeObserver(placeLegend).observe($('tl'));

chart.subscribeCrosshairMove(p => {
    const t = p && p.point && p.time != null ? p.time : null;
    if (t === hdrTime) return;
    hdrTime = t;
    scheduleHeaderValues();
});
addEventListener('charttypechange', scheduleHeaderValues);

/* Title + document title of the selected coin (the daily price stays in the browser tab title) */
export function header() {
    appEvents.emit(APP_EVENTS.HEADER_UPDATED); /* alert price lines follow the symbol (cheap: returns at once when nothing changed) */
    const s = state.map[state.sym], b = state.sym.replace(/USDT$/, ''), tl = Object.keys(TFS).find(k => TFS[k] === state.tf);
    const title = $('ttl');
    title.textContent = `${b} / TetherUS PERPETUAL CONTRACT · ${tl} · ${EXCHANGE.shortLabel}`;
    title.title = title.textContent;
    title.dataset.compact = `${b} · ${tl} · ${EXCHANGE.shortLabel}`;
    title.dataset.mini = `${b} · ${tl}`;
    headerValues();
    if (!s || !s.o) return;
    const t = (document.documentElement.dataset.alertUnread ? `[${document.documentElement.dataset.alertUnread}] ` : '') + `${fmt(s)} ${b} · ${EXCHANGE.label}`;
    if (document.title !== t) document.title = t;
}

/* When market-data publishes HEADER_UPDATED (symbol/precision change, daily opens), redraw the header */
appEvents.on(APP_EVENTS.HEADER_UPDATED, () => {
    scheduleHeaderValues();
});

/* When watchlist publishes SYMBOL_CHANGED (user selected a symbol), redraw the entire header */
appEvents.on(APP_EVENTS.SYMBOL_CHANGED, () => {
    header();
});
