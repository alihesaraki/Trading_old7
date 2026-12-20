// Build directly from the source graph so mappings do not stop at dist/app.js.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { bundles } from './manifest.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const common = { absWorkingDir:root, minify:true, bundle:true, sourcemap:'external', legalComments:'none' };
for (const [name, { entry }] of [['app', bundles.app], ['skeleton', bundles.skeleton]]) {
    await build({...common, entryPoints:[entry], outfile:`dist/min/${name}.js`, format:'iife', banner:{js:'"use strict";'}});
}
const {dir,files} = bundles.styles;
await build({...common, stdin:{loader:'css',resolveDir:root,contents:files.map(f=>`@import "./${dir}${f}";`).join('\n')},outfile:'dist/min/style.css'});
