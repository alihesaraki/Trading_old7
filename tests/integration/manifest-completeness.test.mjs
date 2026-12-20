import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { bundles } from '../../scripts/manifest.mjs';
import { bundleInputs } from '../helpers/app-inputs.mjs';

const root = new URL('../../', import.meta.url);
function sources(dir, ext) {
  return readdirSync(new URL(dir, root), { recursive: true })
    .filter(file => file.endsWith(ext)).map(file => file.replaceAll('\\', '/')).sort();
}

test('every source module is reachable from a production entry point (app or the standalone skeleton bundle)', async () => {
  const reached = new Set();
  for (const bundle of [bundles.app, bundles.skeleton]) {
    for (const file of Object.keys(await bundleInputs(bundle))) if (file.startsWith('src/') && file.endsWith('.js')) reached.add(file);
  }
  assert.deepEqual([...reached].sort(), sources('src/', '.js').map(file => 'src/' + file));
});

test('the CSS manifest includes each existing stylesheet exactly once', () => {
  assert.deepEqual([...bundles.styles.files].sort(), sources(bundles.styles.dir, '.css'));
});
