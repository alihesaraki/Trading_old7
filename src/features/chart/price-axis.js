import { createPriceFormatter } from './price-axis-format.js';

// History, cached symbols and pane switches can set precision without a ticker event.
let shownDecimals = null;
export function syncPriceAxis(chart, precision) {
    if (precision === shownDecimals) return;
    chart.applyOptions({ localization: { priceFormatter: createPriceFormatter(precision) } });
    shownDecimals = precision;
}
