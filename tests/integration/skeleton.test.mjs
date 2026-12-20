/*
 * Integration test — loading skeleton (src/features/loading-skeleton/).
 * Expected behaviour: index.html carries no skeleton markup or style of its own; it loads the standalone skeleton bundle first thing in
 * <body> (after the stylesheet link, which owns the skeleton CSS); the skeleton is inert; and the app removes it on the first
 * successful or failed chart load.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bundles } from '../../scripts/manifest.mjs';

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const html = read('index.html');
const history = read('src/features/market-data/history.js');
const skeletonCss = read('src/features/loading-skeleton/styles/skeleton.css');

test('index.html holds no skeleton markup or inline style', () => {
  assert.doesNotMatch(html, /id="skel"|<style|sk-pill|sk-row/);
});
test('the skeleton bundle is the first element of <body> and is declared in the manifest', () => {
  assert.match(html, /<body>\s*<script src="dist\/min\/skeleton\.js"><\/script>/);
  assert.equal(bundles.skeleton.out, 'dist/skeleton.js');
  assert.ok(html.indexOf('href="dist/min/style.css"') < html.indexOf('dist/min/skeleton.js'), 'the stylesheet must be requested before the script that needs it');
});
test('skeleton styles never block input and respect reduced motion', () => {
  assert.match(skeletonCss, /#skel\s*\{[^}]*pointer-events:\s*none/);
  assert.match(skeletonCss, /prefers-reduced-motion:\s*reduce/);
  assert.ok(bundles.styles.files.includes('features/loading-skeleton/styles/skeleton.css'));
});
test('history.js removes the skeleton on success (cache and network) and on error', () => {
  assert.equal((history.match(/dropSkeleton\(\)/g) || []).length, 3);
});
