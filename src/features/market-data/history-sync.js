import { getService } from '../../shared/platform/chart-registry.js';
import { state } from '../../shared/platform/state.js';
import { TFMS, log } from '../../shared/platform/bootstrap.js';
import { appEvents, APP_EVENTS } from '../../shared/platform/events.js';
import { marketApi } from '../../shared/platform/market-api.js';
import { candle } from '../../shared/platform/kline-transform.js';
import { syncFut, validatePriceScaleForData, setBars } from '../chart/index.js';
/* Keep the recovery cursor until a successful merge: a live candle may arrive while offline history is in flight. */
let recoveryCursor = null;
export function hasPendingRecovery() { return recoveryCursor?.token === state.tok; }
export function markRecoveryStart() {
    if (marketApi.staticHistory) { recoveryCursor = null; return; }
    if (state.data.length && recoveryCursor?.token !== state.tok)
        recoveryCursor = { token: state.tok, time: state.data.at(-1).time, original: state.data.at(-1) };
}
/* Fills the gap left by a dropped socket, a hidden tab or a missed candle close: downloads klines from the recovery cursor and merges them by open time.
   Guards: one run per load token (cuBusy), at most one run per 4s unless forced, never during bar replay. A gap longer than ~900 candles is cheaper to
   solve with a full reload than with a merge.
*/
export async function catchUp(force) {
    // A deployment snapshot cannot repair live gaps or justify a forced reload.
    if (marketApi.staticHistory) { recoveryCursor = null; return; }
    if (state.cuBusy === state.tok || !state.data.length || (getService('replayEngine') && getService('replayEngine').on())) return;
    const now = Date.now();
    if (!force && now - state.cuT < 4000) return;
    state.cuT = now;
    markRecoveryStart();
    const my = state.tok, { time: start, original } = recoveryCursor;
    if (now - start * 1000 > 900 * (TFMS[state.tf] || 6e4)) {
        appEvents.emit(APP_EVENTS.HISTORY_RELOAD_REQUIRED);
        return;
    }
    /* Snapshot of the candles we hold from the cursor on. When the reply arrives, a candle that differs from this snapshot was updated by the live stream
       in the meantime, and the (older) REST copy must not overwrite it.
    */
    const before = new Map();
    for (let i = state.data.length - 1; i >= 0 && state.data[i].time >= start; --i) before.set(state.data[i].time, state.data[i]);
    state.cuBusy = my;
    try {
        const k = await marketApi.klines({ symbol: state.sym, interval: state.tf, startTime: start * 1000, limit: 1000 }, state.ctl && state.ctl.signal);
        // REST may have switched to the static fallback during this request.
        if (my === state.tok && marketApi.staticHistory) { recoveryCursor = null; return; }
        if (my !== state.tok || !Array.isArray(k) || !k.length || (getService('replayEngine') && getService('replayEngine').on())) return;
        // Only the recovery suffix can overlap the response. Leave older history in order.
        const history = state.data;
        let cut = history.length;
        while (cut && history[cut - 1].time >= start) --cut;
        const merged = new Map();
        for (let i = cut; i < history.length; ++i) merged.set(history[i].time, history[i]);
        for (const row of k) {
            const b = candle(row);
            if (b.time < start) continue;
            const live = merged.get(b.time);
            // Live data can arrive between marking the gap and sending REST. Only a
            // finalized REST candle can supersede that update; in-flight updates always win.
            if (live && (live !== before.get(b.time) || (live !== original && !(row[6] < now)))) continue;
            merged.set(b.time, b);
        }
        // Copy the untouched prefix once, without retaining a temporary prefix array.
        const suffix = [...merged.values()].sort((a, b) => a.time - b.time);
        const recovered = new Array(cut + suffix.length);
        for (let i = 0; i < cut; ++i) recovered[i] = history[i];
        for (let i = 0; i < suffix.length; ++i) recovered[cut + i] = suffix[i];
        state.data = recovered;
        const tail = state.data[state.data.length - 1], row = k[k.length - 1];
        state.lastClose = tail.close;
        state.lastUp = tail.close >= tail.open;
        if (tail.time * 1000 === row[0] && Number.isFinite(row[6])) state.closeAt = row[6] + 1;
        validatePriceScaleForData();
        setBars(state.data);
        syncFut();
        getService('indicatorsEngine') && getService('indicatorsEngine').full();
        recoveryCursor = null;
    }
    catch (err) { log.warn('history-sync', err); }
    // A symbol switch may have started another recovery while this request was pending.
    finally { if (state.cuBusy === my) state.cuBusy = false; }
}
