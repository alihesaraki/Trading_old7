import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutBadges } from './badge-layout.js';

function positions(values, bottom) {
    const items = values.map(y => ({ y }));
    layoutBadges(items, 10, bottom);
    return items.map(item => item.y);
}
test('badges retain sorted positions when space permits', () => {
    assert.deepEqual(positions([60, 20, 40], 90), [20, 40, 60]);
});
test('badges near the lower edge shift up together', () => {
    assert.deepEqual(positions([89, 90, 90], 90), [54, 72, 90]);
});
test('short and empty panes keep badges within bounds', () => {
    assert.deepEqual(positions([11, 11, 11], 20), [10, 15, 20]);
    assert.deepEqual(positions([], 10), []);
    assert.deepEqual(positions([5], 10), [10]);
});
