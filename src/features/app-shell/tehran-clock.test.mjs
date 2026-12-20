/*
 * Unit tests — app-shell/tehran-clock.js (footer clock)
 *
 * Expected behaviour: the clock shows the wall-clock time in the IANA zone Asia/Tehran (UTC+03:30, no daylight saving),
 * ticks by re-arming a timer aligned to the next whole second, and does nothing when the footer markup is absent.
 * Mocks: DOM stubs and a recording setTimeout; no real timer runs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFragments } from '../../../tests/helpers/load-fragments.mjs';

function setup({ withDom = true } = {}) {
  const elements = { tehranClock: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }, tehranTime: { textContent: '' }, tehranDate: { textContent: '' } };
  const timers = [];
  const { context } = loadFragments({ bundle: 'app', files: ['features/app-shell/tehran-clock.js'], globals: {
    $: id => (withDom ? elements[id] : null),
    document: { hidden: false, addEventListener() {} },
    setTimeout: (fn, ms) => { timers.push(ms); return timers.length; }, clearTimeout() {},
  } });
  return { context, elements, timers };
}

test('formatTehranClock converts UTC to Tehran time (+03:30)', () => {
  const { context } = setup();
  const noonUtc = context.formatTehranClock(new Date('2026-12-16T12:00:00Z'));
  assert.equal(noonUtc.time, '15:30:00');
  assert.equal(noonUtc.date, '25 Azar 1405');
  assert.equal(noonUtc.iso, '2026-12-16T12:00:00.000Z');
});

test('formatTehranClock crosses midnight and applies no daylight saving in summer', () => {
  const { context } = setup();
  assert.equal(context.formatTehranClock(new Date('2026-12-16T21:00:00Z')).time, '00:30:00');
  assert.equal(context.formatTehranClock(new Date('2026-12-16T21:00:00Z')).date, '26 Azar 1405');
  assert.equal(context.formatTehranClock(new Date('2026-07-01T12:00:00Z')).time, '15:30:00');
});

test('the clock paints immediately and re-arms within one second', () => {
  const { elements, timers } = setup();
  assert.match(elements.tehranTime.textContent, /^\d{2}:\d{2}:\d{2}$/);
  assert.ok(elements.tehranDate.textContent.length > 0);
  assert.ok(elements.tehranClock.attrs.datetime);
  assert.equal(timers.length, 1);
  assert.ok(timers[0] > 0 && timers[0] <= 1000);
});

test('without the footer markup nothing is scheduled', () => {
  const { timers } = setup({ withDom: false });
  assert.equal(timers.length, 0);
});
