/* Builds the static GitHub Pages site into _pages/.
 *
 * The app has no sign-in, so the Pages copy is the source index.html as it is plus an explicit list of published files:
 * server-only files (scripts/, config/, .env, tests, docs, src) are never copied.
 * Usage: npm run build:pages   (runs build:min first). */
import { chmod, cp, mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUTPUT_DIRECTORY = '_pages';

/* Everything the browser may request. Files are listed explicitly so nothing server-side can leak into a public site. */
const PUBLISHED_PATHS = [
    'dist/min/app.js',
    'dist/min/app.js.map',
    'dist/min/skeleton.js',
    'dist/min/style.css',
    'dist/min/style.css.map',
    'assets/images',
    'assets/vendor/lightweight-charts.standalone.production.js',
    'assets/js/alert-database.js',
    'assets/js/early-fetch.js',
    'assets/js/loader.js',
    'assets/js/pane-bootstrap.js',
    'assets/js/static-session.js',
];

/* Every local file the published page or the loader asks for must exist in the output; a 404 on Pages only shows up at runtime. */
async function assertReferencesExist(outputRoot, indexHtml, loaderSource) {
    const references = new Set();
    for (const [, value] of indexHtml.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
        if (!/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) references.add(value.split(/[?#]/)[0]);
    }
    for (const [, value] of loaderSource.matchAll(/'((?:assets|dist)\/[^']+)'/g)) references.add(value);
    const missing = [];
    for (const reference of references) {
        if (!(await stat(join(outputRoot, reference)).catch(() => null))) missing.push(reference);
    }
    if (missing.length) throw new Error(`Published page references files that are not in the output: ${missing.join(', ')}`);
}

/** Writes the static site to `<outputDirectory>` under `projectRoot` (replacing any previous output) and returns its path. */
export function validateWorkerOrigin(origin) {
    if (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(origin)) throw new Error('BITUNIX_PROXY_ORIGIN must be an HTTPS workers.dev origin without a path');
}

export function configureProxy(html, origin) {
    if (!origin) return html;
    validateWorkerOrigin(origin);
    if (!html.includes("connect-src 'self'") || !html.includes('<head>')) throw new Error('Missing Pages CSP or head');
    return html.replace("connect-src 'self'", `connect-src 'self' ${origin}`).replace('<head>', `<head>\n<meta name="bitunix-proxy" content="${origin}">`);
}

export async function buildPages({ projectRoot = PROJECT_ROOT, outputDirectory = OUTPUT_DIRECTORY, proxyOrigin = '' } = {}) {
    const output = join(projectRoot, outputDirectory);
    // Stage beside the destination so rename also works across mounted filesystems.
    await mkdir(dirname(output), { recursive: true });
    const stage = await mkdtemp(join(dirname(output), '.pages-stage-'));
    try {
        for (const path of PUBLISHED_PATHS) {
            const source = join(projectRoot, path);
            if (!(await stat(source).catch(() => null))) throw new Error(`Missing ${path}. Run "npm run build:pages" (it builds dist/min first).`);
            const destination = join(stage, path);
            await mkdir(dirname(destination), { recursive: true });
            await cp(source, destination, { recursive: true });
        }
        const indexHtml = configureProxy(await readFile(join(projectRoot, 'index.html'), 'utf8'), proxyOrigin);
        await writeFile(join(stage, 'index.html'), indexHtml);
        /* Tells GitHub Pages to serve the files as they are instead of running them through Jekyll. */
        await writeFile(join(stage, '.nojekyll'), '');
        await assertReferencesExist(stage, indexHtml, await readFile(join(stage, 'assets/js/loader.js'), 'utf8'));

        /* mkdtemp creates the directory owner-only (0700); a web root must be readable by whoever serves or unpacks it. */
        await chmod(stage, 0o755);
        await rm(output, { recursive: true, force: true });
        await rename(stage, output);
        return output;
    } catch (error) {
        await rm(stage, { recursive: true, force: true });
        throw error;
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const output = await buildPages({ proxyOrigin: process.env.BITUNIX_PROXY_ORIGIN });
        console.log(`Static site written to ${output}. It is public: anyone with the URL can open it (see docs/GITHUB_PAGES.md).`);
    } catch (error) {
        console.error(`build:pages failed: ${error.message}`);
        process.exitCode = 1;
    }
}
