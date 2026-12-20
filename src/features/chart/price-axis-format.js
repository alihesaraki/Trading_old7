/* Keep exchange precision at every zoom level. Lightweight Charts invalidates
   cached labels when the formatter identity changes. */
export const createPriceFormatter = decimals => price => (Number.isFinite(price) ? price.toFixed(decimals) : '');
