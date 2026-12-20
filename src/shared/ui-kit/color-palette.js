import { copyText } from './clipboard.js';
import { esc as escAttr } from '../platform/dom.js';

/* ---------- ColorPalette: reusable 8 x 8 colour picker palette ----------
   ColorPalette.panel({...}) -> the whole colour popover content (grid + HEX + opacity), see its comment
   Clicking any swatch ALSO copies its HEX code to the clipboard (one delegated listener, installed once). */
const colorPalette = [
  // Light to dark: neutrals, then the seven rainbow hues. Column six is the pure hue.
  ["#FFFFFF", "#EEEEEE", "#DADADA", "#BDBDBD", "#999999", "#666666", "#333333", "#000000"],
  ["#FF94B0", "#FF7694", "#FF6677", "#FF525D", "#FF343C", "#FF0000", "#D92020", "#AB1515"],
  ["#FFCA86", "#FFC376", "#FFBC62", "#FFB84D", "#FFB135", "#FFA500", "#E28B00", "#AF6600"],
  ["#FFFF85", "#FFFF70", "#FFFF58", "#FFFF43", "#FFFF26", "#FFFF00", "#D9C700", "#AB9600"],
  ["#95F5AB", "#79F894", "#60FB7B", "#47FD5D", "#2BFF3E", "#00FF00", "#00C320", "#008F21"],
  ["#90C8FF", "#76B8FF", "#5EA8FF", "#4496FF", "#2B82FF", "#0066FF", "#0053D6", "#003EAB"],
  ["#BAABFF", "#AA98FF", "#9A84FC", "#8871F8", "#775BF3", "#6342EE", "#5133C9", "#42299F"],
  ["#E8A1FF", "#E48DFF", "#DD78FD", "#D764FB", "#D04EF8", "#C536F5", "#A525D2", "#831BA6"]
];
export const ColorPalette = (function () {
    const flat = colorPalette.flat();
    function html(attrsFor) {
        return `<div class="ipal cp" role="group" aria-label="Color palette">${colorPalette.map(row => row.map(c => `<button type="button" class="cp-sw" ${attrsFor ? attrsFor(c) : ''} data-cp-hex="${c}" title="${c} (click to apply and copy)" aria-label="${c}"><span class="cp-box" style="background:${c}"></span></button>`).join('')).join('')}</div>`;
    }
    /* Inner markup of a colour popover (.cpk): swatch grid, HEX field and, when opacity is a number, the opacity slider.
       swatchAttrs(hex) -> data-* for each swatch. hexAttrs / rangeAttrs / outputAttrs are ready-made attribute strings that
       tell the caller's own handlers which field is which. */
    function panel({ swatchAttrs, hex, hexAttrs = '', opacity = null, rangeAttrs = '', outputAttrs = '' }) {
        const opacityRow = opacity == null ? '' : `<div class="iopacity"><span>Opacity</span><input type="range" min="0" max="100" step="1" ${rangeAttrs} value="${escAttr(opacity)}"><output ${outputAttrs}>${escAttr(opacity)}%</output></div>`;
        return `${html(swatchAttrs)}<label>HEX <input type="text" class="ihex" ${hexAttrs} value="${escAttr(hex)}" maxlength="7" aria-label="HEX color"></label>${opacityRow}`;
    }
    document.addEventListener('click', e => {
        const b = e.target.closest && e.target.closest('.cp-sw');
        if (!b) return;
        const hex = b.dataset.cpHex;
        copyText(hex).then(ok => {
            if (!ok) return;
            b.classList.add('cp-copied'); /* brief highlight; the HEX is still in the tooltip */
            setTimeout(() => b.classList.remove('cp-copied'), 600);
        });
    });
    return { flat, panel };
})();
window.COLOR_PALETTE = ColorPalette.flat; /* flat list kept for older callers */
