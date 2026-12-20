# Assets Directory Guide

## Overview
Trading_V8 assets include favicons, coin-logo sprite sheets, UI icons, bootstrap scripts, and core feature modules.

**Total size**: 1.2 MB (images) + 24 KB (js) + 194 KB (vendor) = **~1.4 MB**

---

## 📁 Structure & Usage

### `assets/images/`

#### Favicons (Multi-resolution)
| File | Size | Usage |
|------|------|-------|
| `favicon.ico` | 5.1 KB | Multi-res (16×16, 32×32) |
| `favicon-32.png` | 1.7 KB | 32×32 (browsers) |
| `favicon-192.png` | 13 KB | 192×192 (Android Chrome) |
| `apple-touch-icon.png` | 13 KB | 180×180 (iOS home screen) |

**Optimization**: `favicon-192.png` and `apple-touch-icon.png` are identical; can consolidate to one file.

#### Coin Logos (Binance Symbols)
Dynamic sprite sheets with content-hashed filenames (cache-busting via logo-index.json).

| File | Size | Scale |
|------|------|-------|
| `coin-logos-1dc991aca37d.webp` | 346 KB | Small |
| `coin-logos-26eb9f10ac07.webp` | 607 KB | Main (default) |
| `coin-logos-dd3a07ee4f1c.webp` | 138 KB | Large |
| `logo-index.json` | 4.9 KB | Metadata (columns, keys, hashes) |

**Referenced in**: `coin-logo-cache.js` via regex pattern `/^coin-logos-[a-f0-9]{12}\.webp$/`

**Optimization**: Can rename to semantic names (e.g., `coin-logos-small.webp`) and keep hashes in logo-index.json for caching.

#### UI Icons
| File | Size | Usage |
|------|------|-------|
| `long-position.png` | 918 B | Long position indicator |
| `short-position.png` | 948 B | Short position indicator |

**Referenced in**: `src/features/drawings/ui/icons.js:52`

---

### `assets/js/`

#### Bootstrap & Initialization

| File | Size | Purpose |
|------|------|---------|
| `early-fetch.js` | 1.9 KB | Pre-load assets before app starts |
| `pane-bootstrap.js` | 890 B | Inject pane layout CSS |
| `loader.js` | 3.6 KB | Load lightweight-charts from CDN or local fallback |

**References**:
- `index.html`: `<script defer src="assets/js/early-fetch.js"></script>`
- `index.html`: `<script src="assets/js/pane-bootstrap.js"></script>`
- `scripts/serve.mjs:70`: Protected asset for served pages

#### Core Features

| File | Size | Purpose |
|------|------|---------|
| `alert-database.js` | 9.0 KB | IndexedDB write-ahead journal for alerts |
| `static-session.js` | 1.9 KB | Namespaces browser storage per site path and starts `loader.js` |

**References**:
- `index.html`: `<script src="assets/js/static-session.js"></script>`
- `src/shared/platform/bootstrap.js`: Checks for IndexedDB store
- `src/features/alerts/alert-notify.js`: References loader.js comment

---

### `assets/vendor/`

| File | Size | Status | Purpose |
|------|------|--------|---------|
| `lightweight-charts.standalone.production.js` | 194 KB | Used (fallback) | Chart library; loads from CDN first, then local |

**CSP Policy** (index.html): Allows `https://*.jsdelivr.net`, `https://unpkg.com`, `https://*.cloudflare.com` for lightweight-charts.

**Referenced in**:
- `assets/js/loader.js` (tries CDN URLs first, then local copy)
- `scripts/serve.mjs:70` (protected asset)
- `scripts/build-pages.mjs:23` (published to GitHub Pages)

---

## 🔄 HTML Integration

```html
<!-- Favicons -->
<link rel="icon" href="assets/images/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="assets/images/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="assets/images/favicon-192.png">
<link rel="apple-touch-icon" href="assets/images/apple-touch-icon.png">

<!-- Bootstrap Scripts -->
<script defer src="assets/js/early-fetch.js"></script>
<script src="assets/js/pane-bootstrap.js"></script>
<script src="assets/js/static-session.js"></script>
```

---

## 🗑️ Cleanup Recommendations

### Remove (Save ~194 KB)
1. **`lightweight-charts.standalone.production.js`** (194 KB)
   - CSP allows only CDN URLs (jsdelivr, unpkg, cloudflare)
   - Loader prefers CDN, only uses local copy as last resort
   - **Action**: Can remove if confident CDN is always available; keep if offline reliability is critical

### Consolidate (Save ~12 KB)
1. **Favicon duplicates**
   - `favicon-192.png` and `apple-touch-icon.png` are identical (13 KB each)
   - Reuse one file for both references: `<link rel="icon"> <link rel="apple-touch-icon"> → same file`
   - **Savings**: ~13 KB

### Rename (No space savings, better DX)
1. **Coin-logo filenames** (cache-busting via metadata)
   - Current: `coin-logos-1dc991aca37d.webp`, etc. (hash-based)
   - Suggested: `coin-logos-small.webp`, `coin-logos-main.webp`, `coin-logos-large.webp`
   - Keep hashes in `logo-index.json` metadata for cache validation
   - Update `coin-logo-cache.js` regex to match semantic names
   - **Files affected**:
     - `assets/images/coin-logos-*.webp` (3 files)
     - `src/features/chart/cache.js` (regex pattern)
     - `logo-index.json` (update hash mappings)

---

## 📊 Size Breakdown

```
assets/
├── images/              1.2 MB  (1.2 KB min if only favicons)
│   ├── coin-logos       1.1 MB  (optional for trading features)
│   ├── favicons         33 KB
│   └── UI icons         2 KB
├── js/                  24 KB   (all required)
│   ├── feature modules  22 KB   (alert-database, static-session)
│   └── bootstrap        2 KB    (loader, pane-bootstrap, early-fetch)
└── vendor/              194 KB  (optional fallback)
    └── lightweight-charts

Total (required):        ~24 KB
Total (with coin-logos): ~1.2 MB
Total (with chart lib):  ~1.4 MB
```

---

## ✅ Next Steps

1. **Decision Required**: Remove `static-session.js` and/or `lightweight-charts.standalone.production.js`?
2. **If consolidating favicons**: Update `index.html` to reuse single 192×192 PNG
3. **If renaming coin-logos**: Update 3 files (images, cache.js, logo-index.json)
4. **If optimizing**: Profile CDN availability; keep vendor file if offline mode is priority

