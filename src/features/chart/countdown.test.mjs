/*
 * Unit tests — app/chart/countdown.js (price-scale countdown label)
 *
 * Expected behaviour: fmtCD formats the remaining time of the forming candle as mm:ss, hh:mm:ss or "Nd hh:mm:ss";
 * frames longer than one day drop the seconds; negative input is clamped to zero.
 * Mocks: DOM stubs and manual frames; no real timer or chart is needed.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFragments } from '../../../tests/helpers/load-fragments.mjs';

function setup(tf = '1m', TFMS = { '1m': 60_000, '1d': 86_400_000, '1w': 604_800_000 }) {
  const el = () => ({ style: {}, textContent: '', addEventListener() {} });
  const { context } = loadFragments({ bundle: 'app', files: ['features/chart/countdown.js'], globals: { $: el, tf, TFMS, requestAnimationFrame() {} } });
  return context;
}

test('jump button tracks the newest candle on the shared axis, including empty future space', () => {
  let range = null, index = null;
  const jump = { disabled: true, dataset: {}, style: {}, addEventListener() {} };
  const ts = { height: () => 20, getVisibleLogicalRange: () => range, timeToIndex: () => index };
  const { context: c } = loadFragments({ bundle: 'app', files: ['features/chart/countdown.js'], globals: {
    $: id => id === 'jumpNow' ? jump : { style: {} }, window: {}, requestAnimationFrame() {},
    chart: { timeScale: () => ts, priceScale: () => ({ width: () => 60 }) },
    data: [], skewOk: false, lastClose: null,
  } });
  const frame = disabled => { c.loop(); assert.equal(jump.disabled, disabled); };
  frame(true); // no data and no viewport
  c.data.push({ time: 1234 }); range = { from: 10, to: 20 };
  frame(true); // candle not on the axis yet
  index = 20; frame(true); // inclusive right edge, not data.length - 1
  index++; frame(false); // new candle while viewing older data
  range = { from: 21, to: 30 }; frame(true); // back at the inclusive left edge
  range.from++; frame(false); // entirely future whitespace
  c.data = []; frame(true);
});

test('stable frames reuse price text; precision and price changes invalidate it', () => {
  let calls = 0;
  const live = { p: 5, dec: 2 };
  const els = {};
  const { context: c } = loadFragments({ bundle:'app', files:['features/chart/countdown.js'], globals:{
    $: id => els[id] ??= { style:{}, dataset:{}, clientHeight:400, addEventListener(){} },
    chart:{ panes:()=>[{getHeight:()=>372}], timeScale:()=>({ height:()=>28, getVisibleLogicalRange:()=>null }), priceScale:()=>({width:()=>60}) },
    fitPriceLabel(el, text, width) { assert.equal(width, 56); el.textContent = text; },
    series:{ priceToCoordinate:()=>40, applyOptions(){} }, window:{}, requestAnimationFrame(){},
    data:[], skewOk:false, lastClose:5, closeAt:Date.now()+30000, skew:0, tf:'1m', TFMS:{'1m':60000},
    lastUp:true, cUp:'green', cdCol:'green', sym:'TEST', map:{TEST:live}, fmt:s=>{ calls++; return s.p.toFixed(s.dec); }
  }});
  for (let i=0;i<60;i++) c.loop();
  assert.equal(calls,1);
  assert.equal(els.cd.style.width, '56px');
  assert.equal(els.cd.style.transform, 'translateY(24px)');
  live.dec=3; c.loop(); assert.equal(els.cdPrice.textContent,'5.000');
  live.p=6; c.loop(); assert.equal(els.cdPrice.textContent,'6.000');
});

test('fmtCD shows mm:ss under one hour', () => {
  const c = setup();
  assert.equal(c.fmtCD(0), '00:00');
  assert.equal(c.fmtCD(59_000), '00:59');
  assert.equal(c.fmtCD(61_000), '01:01');
});

test('fmtCD adds hours from one hour on', () => {
  const c = setup();
  assert.equal(c.fmtCD(3_600_000), '01:00:00');
  assert.equal(c.fmtCD(3_723_000), '01:02:03');
});

test('fmtCD clamps negative input to zero', () => {
  assert.equal(setup().fmtCD(-5000), '00:00');
});

test('fmtCD shows days and drops seconds on frames longer than one day', () => {
  const c = setup('1w');
  assert.equal(c.fmtCD(2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 5000), '2d 03:04');
});

test('fmtCD keeps seconds with days on a one-day frame', () => {
  const c = setup('1d');
  assert.equal(c.fmtCD(86_400_000 + 5000), '1d 00:00:05');
});
