// @ts-check
/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {unknown} saved
 * @param {(type: string) => {defaults?: object} | undefined} lookup
 * @param {boolean} migrating
 */
export function readIndicators(saved, lookup, migrating) {
    /** @type {Array<{t: string, p: Record<string, unknown>, v: boolean}>} */
    const indicators = [];
    if (!Array.isArray(saved)) return indicators;
    for (const entry of saved) {
        if (!isRecord(entry) || typeof entry.t !== 'string') continue;
        const definition = lookup(entry.t);
        if (!definition) continue;
        /** @type {Record<string, unknown>} */
        const params = { ...definition.defaults, ...(isRecord(entry.p) ? entry.p : {}) };
        if (entry.t === 'dmi') migrateDmiColors(params);
        if (migrating && 'w' in params) params.w = 1;
        indicators.push({ t: entry.t, p: params, v: entry.v !== false });
    }
    return indicators;
}

/** @param {Record<string, unknown>} params */
function migrateDmiColors(params) {
    const { cp, cm, ca } = params;
    const originalColors = cp === '#26a69a' && cm === '#ef5350' && /^#2962ff$/i.test(String(ca));
    if (ca === '#ff9800' || originalColors) {
        Object.assign(params, { cp: '#2962FF', cm: '#FF6D00', ca: '#F23645' });
    }
}
