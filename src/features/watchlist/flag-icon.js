const flagSvg = paint => `<svg viewBox="0 0 24 24" width="14" height="14" ${paint}><use href="#icon-flag"/></svg>`;
export const FLAG = flagSvg('fill="currentColor"');
export const FLAG_OUTLINE = flagSvg('fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"');
