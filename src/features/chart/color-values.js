export const clampOp = v => Math.max(0, Math.min(100, Number.isFinite(+v) ? +v : 100));

export function rgbaC(hex, opacity) {
    const n = parseInt(String(hex).slice(1), 16);
    return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${clampOp(opacity) / 100})`;
}
