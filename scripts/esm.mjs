/* Test fixtures run in a VM, not the browser bundle. Expose each module's exports on the VM global.
   `shared` = paths of the other ESM files of the same bundle. An import of one of them is NOT bundled again (that would create
   a second private copy of its state): it becomes a read from globalThis, where that file already published its exports.
*/
import { buildSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const IMPORT_RE = /^import\s*\{([^}]*)\}\s*from\s*['"](\.\.?\/[^'"]+)['"];?[ \t]*$/gm;

export function esmToFragment(absPath, shared = []) {
    const sharedSet = new Set(shared.map((f) => path.resolve(f)));
    const dir = path.dirname(absPath);
    const source = readFileSync(absPath, 'utf8').replace(IMPORT_RE, (whole, names, spec) => {
        if (!sharedSet.has(path.resolve(dir, spec)) || path.resolve(dir, spec) === path.resolve(absPath)) return whole;
        const list = names.split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/\s+as\s+/, ': '));
        return `const { ${list.join(', ')} } = globalThis;`;
    });
    const { outputFiles } = buildSync({
        stdin: { contents: source, resolveDir: dir, sourcefile: absPath, loader: 'js' },
        bundle: true,
        format: 'iife',
        globalName: '__esm',
        write: false,
        legalComments: 'none',
        target: 'es2020',
        logLevel: 'silent',
    });
    return `(() => {\n${outputFiles[0].text}Object.assign(globalThis, __esm);\n})();\n`;
}

/* Test helper variant: bundle the requested files of a module-graph bundle and publish all their exports on globalThis. */
export function esmGraphToFragment(absFiles, resolveDir) {
    const { outputFiles } = buildSync({
        stdin: { contents: absFiles.map((f) => `export * from ${JSON.stringify(f)};`).join('\n'), resolveDir, sourcefile: 'entry.js', loader: 'js' },
        bundle: true,
        format: 'iife',
        globalName: '__esm',
        write: false,
        legalComments: 'none',
        target: 'es2020',
        logLevel: 'silent',
    });
    return `(() => {\n${outputFiles[0].text}Object.assign(globalThis, __esm);\n})();\n`;
}
