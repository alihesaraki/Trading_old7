/* Price formatting utilities shared across features */

const groupThousands = number => {
    const [i, d] = number.split('.');
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : '');
};

/* Price with thousands separators for chart display.
   Decimal places: the coin's own precision, but prices above 10 are limited to 2-4 decimals so wide values stay readable */
export const fmt = s => s.p == null ? '–' : groupThousands((+s.p).toFixed(+s.p > 10 ? Math.min(4, Math.max(2, s.dec)) : s.dec));

/* Price formatting for watchlist (fewer decimals as price grows).
   Each step is [minimum price, decimals]; prices below 1 keep 4 significant digits so cheap coins stay readable. */
const LIST_DECIMAL_STEPS = [[1000, 1], [100, 2], [1, 3]];
const LIST_SIGNIFICANT_DIGITS = 4;

function listDecimals(price, exchangeDecimals) {
    const step = LIST_DECIMAL_STEPS.find(([minimum]) => price >= minimum);
    const wanted = step ? step[1] : price > 0 ? LIST_SIGNIFICANT_DIGITS - 1 - Math.floor(Math.log10(price)) : exchangeDecimals;
    return Math.min(wanted, exchangeDecimals);
}

export const fmtList = s => s.p == null ? '–' : groupThousands((+s.p).toFixed(listDecimals(+s.p, s.dec)));
