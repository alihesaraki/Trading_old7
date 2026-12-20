import { INDREG } from '../indicators/core/kit.js';
import { isPlainObject } from './alert-storage.js';

export const indicatorRegistry = () => INDREG;
export const indicatorRequiresClose = indicator => indicatorRegistry()?.get(indicator)?.closeOnly === true;
export const stableAlertJson = value => JSON.stringify(value, (_, v) =>
    isPlainObject(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
