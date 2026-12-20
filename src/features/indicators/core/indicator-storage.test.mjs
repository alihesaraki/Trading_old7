import test from 'node:test';
import assert from 'node:assert/strict';
import { readIndicators } from './indicator-storage.js';

const lookup = type => type === 'dmi' ? { defaults: { w: 3 } } : undefined;
test('invalid storage does not prevent restoring valid entries', () => {
    assert.deepEqual(readIndicators({}, lookup, false), []);
    const saved = [null, {}, { t: 'unknown' }, { t: 'dmi', p: [], v: false }];
    assert.deepEqual(readIndicators(saved, lookup, false), [{ t: 'dmi', p: { w: 3 }, v: false }]);
});
test('legacy colors and widths migrate without mutating saved settings', () => {
    const p = Object.freeze({ cp: '#26a69a', cm: '#ef5350', ca: '#2962FF', w: 4 });
    const [ind] = readIndicators([{ t: 'dmi', p }], lookup, true);
    assert.deepEqual(ind.p, { cp: '#2962FF', cm: '#FF6D00', ca: '#F23645', w: 1 });
    assert.equal(ind.v, true);
});
test('custom colors and width survive normal reloads', () => {
    const p = { cp: '#abcdef', w: 5 };
    assert.deepEqual(readIndicators([{ t: 'dmi', p }], lookup, false)[0].p, p);
});
