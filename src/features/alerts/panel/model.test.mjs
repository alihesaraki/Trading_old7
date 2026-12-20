import test from 'node:test';
import assert from 'node:assert/strict';
import { groupBySymbol, panelPage, watchlistPanelRows } from './model.js';

test('watchlist rows preserve first position and combine member state without mutation', () => {
    const first = Object.freeze({ s: 'BTC', watchlistId: 'a', paused: true, lastTriggered: 20 });
    const second = Object.freeze({ s: 'ETH', watchlistId: 'a', paused: false, lastTriggered: 10 });
    const standalone = { s: 'SOL' };
    const [group, single] = watchlistPanelRows([first, standalone, second]);
    assert.equal(single, standalone);
    assert.deepEqual(group.members, [first, second]);
    assert.equal(group.paused, false);
    assert.equal(group.lastTriggered, 20);
    assert.equal(first.s, 'BTC');
});

test('symbol groups are alphabetical and retain row order', () => {
    const rows = [{ s: 'ETH', id: 2 }, { s: 'BTC' }, { s: 'ETH', id: 1 }];
    assert.deepEqual(groupBySymbol(rows), [['BTC', [rows[1]]], ['ETH', [rows[0], rows[2]]]]);
});

test('pagination recovers when the last row on a page is deleted', () => {
    const rows = Array.from({ length: 51 }, (_, i) => i);
    assert.deepEqual(panelPage(rows, 50).visible, [50]);
    assert.equal(panelPage(rows.slice(1), 50).start, 0);
    assert.equal(panelPage([], 100).start, 0);
});
