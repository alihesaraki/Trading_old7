# Scripts Directory

Build, test, and development automation scripts for Trading_V8.

## 📦 Build & Distribution

### `build.mjs`
Main development build (non-minified with source maps).
```bash
npm run build
```
Outputs: `dist/app.js`, `dist/app.js.map`, `dist/style.css`, `dist/style.css.map`

### `build-min.mjs`
Production minified build.
```bash
npm run build:min
```
Outputs: `dist/min/app.js`, `dist/min/style.css` (358KB + 170KB)

### `esm.mjs`
Shared esbuild configuration and bundler utilities. Used by other build scripts.

### `manifest.mjs`
Generates build manifest with file hashes and CSP headers.

### `check-dist.mjs`
Validates distribution files (syntax, CSP, integrity).
```bash
npm run check:dist
```

### `check-integrity.mjs`
Verifies subresource integrity hashes.
```bash
npm run check:integrity
```

### `watch.mjs`
Development watch mode with live rebuild.
```bash
npm run dev:watch
```

## 🧪 Testing

### `test-select.mjs`
CLI for selecting tests based on changed files.
```bash
npm run test:changed
```
Uses git to detect changes and runs only affected tests.

### `test-selection.mjs`
Pure functions for test selection logic. Used by `test-select.mjs`.

### `test-registry.mjs`
Manages test registry (tests/test-registry.json).
```bash
npm run test:registry
```

## 🌐 Static Site Generation

### `build-pages.mjs`
Generates GitHub Pages static site with CSP headers.
```bash
npm run build:pages
```
Outputs: `.pages-stage-*/` directory ready for deployment.

## 🖥️ Local Development Server

### `start.mjs`
Combined startup: builds project + starts the local server.
```bash
npm run dev:serve
```
Runs `npm ci`, `build:min`, then launches `serve.mjs`.

### `serve.mjs`
Local static HTTP server (no sign-in). Serves only the site files (`index.html`, `dist/min/`, `assets/`), with no caching.
- Port: 8080 (default; the next free port is used if it is busy)

## 🎨 Logo Management

### `sync-logos.mjs`
Syncs logo assets from GitHub repository (alihesaraki/binance-icons).
```bash
node scripts/sync-logos.mjs [--force]
```
Auto-runs in `start.mjs`. Tracks revision in `logo-source.rev`.

### `build-logo-atlas.py`
Python script to build logo sprite sheets from SVG sources.
Requires: Python 3, Pillow, cairosvg

### `sync-logos.py`
Python alternative for logo sync with watch mode.
```bash
python scripts/sync-logos.py [--watch]
```

### `test-logo-atlas.py`
Unit tests for logo atlas builder.
```bash
python -m unittest scripts/test-logo-atlas.py
```

### `logo-source.rev`
Tracks current logo source commit hash. Updated by sync scripts.

## 🗂️ Files Reference

| File | Type | Usage | In package.json |
|------|------|-------|----------------|
| build.mjs | Build | Dev build | ✅ |
| build-min.mjs | Build | Production build | ✅ |
| build-pages.mjs | Build | GitHub Pages | ✅ |
| watch.mjs | Dev | Live rebuild | ✅ |
| esm.mjs | Util | Build config | ✅ (check:syntax) |
| manifest.mjs | Build | Manifest gen | ✅ (check:syntax) |
| check-dist.mjs | Test | Validation | ✅ |
| check-integrity.mjs | Test | Integrity | ✅ |
| test-select.mjs | Test | Test selection | ✅ |
| test-selection.mjs | Test | Selection logic | ✅ (check:syntax) |
| test-registry.mjs | Test | Registry mgmt | ✅ |
| start.mjs | Dev | Full startup | ✅ (dev:serve) |
| serve.mjs | Dev | Dev server | Used by start.mjs |
| sync-logos.mjs | Asset | Logo sync | Used by start.mjs |
| build-logo-atlas.py | Asset | Atlas builder | Manual/CI |
| sync-logos.py | Asset | Logo sync (alt) | Manual |
| test-logo-atlas.py | Asset | Atlas tests | Manual |
| logo-source.rev | Data | Revision track | Updated by sync |

## 🔧 Development Workflow

**Standard development:**
```bash
npm run build          # Build once
npm run dev:watch      # Build on file changes
```

**With local server:**
```bash
npm run dev:serve      # Local server
```

**Testing:**
```bash
npm test               # Run all tests
npm run test:changed   # Run only affected tests
```

**Production build:**
```bash
npm run build:min      # Minified build
npm run check:dist     # Validate output
npm run build:pages    # GitHub Pages deployment
```

## 📝 Notes

- Python scripts require `Pillow` and `cairosvg` packages
- Logo sync requires internet connection to GitHub API
- All .mjs files are ES modules (Node.js 18+)
