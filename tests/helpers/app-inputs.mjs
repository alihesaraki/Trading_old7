import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { bundles } from '../../scripts/manifest.mjs';

// Use the build resolver: transitive imports (including re-exports) count too.
export async function bundleInputs(bundle) {
  const { metafile } = await build({ absWorkingDir: fileURLToPath(new URL('../../', import.meta.url)),
    entryPoints: [bundle.entry], bundle: true, format: 'iife', write: false, metafile: true });
  return metafile.inputs;
}

export const appInputs = () => bundleInputs(bundles.app);
