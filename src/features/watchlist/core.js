import { state } from '../../shared/platform/state.js';
import { store, KEYS, $ } from '../../shared/platform/bootstrap.js';
import { buildView, sched } from './sections.js';
import { FLAG, FLAG_OUTLINE } from './flag-icon.js';
/* Flags: red / green, picked from a small palette popup. flt = active filter ('' = all, 'g', 'r'). */
const FLAG_COLORS = [['r', 'Red'], ['g', 'Green']];
/* Drop anything that is not a known flag color (e.g. blue flags from older versions) */
for (const k of Object.keys(state.flags))
    if (!FLAG_COLORS.some(([c]) => c === state.flags[k])) delete state.flags[k];
store.set(KEYS.flags, state.flags);
/* c = flag colour id, or '' to remove it. Rebuilds the view because an active flag filter can hide/show the row. */
function setFlag(k, c) {
    if (c)
        state.flags[k] = c;
    else
        delete state.flags[k];
    store.set(KEYS.flags, state.flags);
    buildView();
    sched();
}
function updFltUi() {
    [...$('flt').children].forEach(x => { const active = x.dataset.f === state.flt; x.classList.toggle('on', active); x.setAttribute('aria-pressed', String(active)); });
}
/* Changing the filter returns to the top of the list so the user does not land in an arbitrary scroll position */
function setFilter(f) {
    state.flt = f; updFltUi(); buildView(); $('list').scrollTop = 0; sched();
}
/* The open flag-colour popup (one at a time); closed on outside press, Escape, wheel or window blur */
let flPick = null;
function closeFlagPicker() {
    if (flPick) {
        flPick.remove();
        flPick = null;
    }
}
export function toggleFlag(k, anchor) {
    closeFlagPicker();
    const el = document.createElement('div');
    el.id = 'flpick';
    /* Offer only what changes the flag: no flag -> red, green; a flag -> the other colour, then "no flag". */
    const current = state.flags[k] || '';
    const flagButton = ([c, n]) => `<button type="button" class="flag-choice ${c}" data-c="${c}" title="${n} flag" aria-label="${n} flag">${FLAG}</button>`;
    const clearButton = `<button type="button" class="flag-choice none" data-c="" title="Remove flag" aria-label="Remove flag">${FLAG_OUTLINE}</button>`;
    const options = current
        ? [...FLAG_COLORS.filter(([c]) => c !== current).map(flagButton), clearButton]
        : FLAG_COLORS.map(flagButton);
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Flag');
    el.innerHTML = options.join('');
    document.body.appendChild(el);
    /* appended first so offsetWidth/Height are real, then clamped inside the viewport */
    const r = anchor.getBoundingClientRect();
    el.style.left = Math.max(4, Math.min(r.left, innerWidth - el.offsetWidth - 4)) + 'px';
    const top = r.bottom + el.offsetHeight + 8 <= innerHeight ? r.bottom + 4 : r.top - el.offsetHeight - 4;
    el.style.top = Math.max(4, top) + 'px';
    el.onclick = e => {
        const b = e.target.closest('button');
        if (!b)
            return;
        closeFlagPicker();
        if (b.dataset.c !== current) setFlag(k, b.dataset.c);
    };
    flPick = el;
}
document.addEventListener('pointerdown', e => {
    if (flPick && !flPick.contains(e.target))
        closeFlagPicker();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape')
    closeFlagPicker(); });
addEventListener('wheel', closeFlagPicker, { passive: true });
addEventListener('blur', closeFlagPicker);
$('flt').onclick = e => {
    const b = e.target.closest('button');
    if (!b)
        return;
    setFilter(b.dataset.f);
};
