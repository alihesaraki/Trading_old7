import test from 'node:test';
import assert from 'node:assert/strict';
import { createPriceFormatter } from './price-axis-format.js';

test('wide price intervals retain exchange decimals', () => {
  assert.deepEqual([97000, 97200, 97400].map(createPriceFormatter(1)), ['97000.0', '97200.0', '97400.0']);
});
test('adjacent small prices keep eight digits including trailing zeros', () => {
  assert.deepEqual([0.00000619, 0.00000620].map(createPriceFormatter(8)), ['0.00000619', '0.00000620']);
});
test('tick steps representable at exchange precision print without rounding', () => {
  for (const step of [0.00000001, 0.00000025, 0.25, 2.5, 50, 200]) {
    assert.equal(Number(createPriceFormatter(8)(step)), step);
  }
});
test('formatters are independent when switching symbols', () => {
  const btc = createPriceFormatter(1);
  assert.equal(createPriceFormatter(3)(5), '5.000');
  assert.equal(btc(5), '5.0');
  assert.notEqual(btc, createPriceFormatter(1));
});
test('formatter prints fixed decimals and blanks non-finite prices', () => {
  assert.equal(createPriceFormatter(0)(97200.4), '97200');
  assert.equal(createPriceFormatter(2)(0.5), '0.50');
  for (const price of [NaN, Infinity, -Infinity, undefined, null]) assert.equal(createPriceFormatter(2)(price), '');
});
