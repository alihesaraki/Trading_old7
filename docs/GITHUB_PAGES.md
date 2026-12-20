# GitHub Pages deployment

[راهنمای فارسی انتشار بدون Worker و تست زنده](PAGES-FA.md)

No Worker or Actions variables are needed. The deploy workflow runs `node scripts/pages-market.mjs` after the static build. If direct REST is blocked by CORS, Bitunix uses same-site deployment snapshots (up to 20 symbols and 200 candles per interval, not continuous history). WebSocket remains direct. Re-deploy to refresh the snapshot. See PAGES-FA.md for limitations.

The app can be published as a static site on GitHub Pages. GitHub Pages serves plain files to anyone, so the published site is **public**. The app has no sign-in, on Pages or on the local Node server (`scripts/serve.mjs`).

## Publish (one-time setup)

1. Create a new repository on GitHub and push this project to its `main` branch. `.gitignore` already excludes `node_modules/`, `.env` and the generated `_pages/` folder.
2. In the repository open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. This cannot be done from the workflow itself.
3. Push to `main` (or run **Actions → Deploy to GitHub Pages → Run workflow**). The workflow `.github/workflows/deploy-pages.yml` installs dependencies, lints, tests, runs `npm run build:pages` and deploys `_pages/`.
4. The site is available at `https://<user>.github.io/<repository>/` once the workflow is green (the URL is also shown on the workflow run). A custom domain works the same way.

## Preview locally

```sh
npm ci
npm run build:pages
python3 -m http.server 8080 --directory _pages
```

Open `http://localhost:8080/`. Market data is requested by the browser directly from Binance and CoinGecko, so a network connection is required; Binance may refuse requests from some regions.

## What the static build does

`scripts/build-pages.mjs` writes `_pages/` and never modifies the source files. It copies the source `index.html` unchanged (same CSP) plus an explicit list of files: `dist/min/` (app, skeleton, style), `assets/images/`, the vendored chart library and four small scripts (`loader.js`, `alert-database.js`, `early-fetch.js`, `pane-bootstrap.js`, `static-session.js`). Nothing server-side is copied.

Browser storage is namespaced per site path (`/<repository>/`) by `assets/js/static-session.js`, so several sites or copies on `<user>.github.io` do not overwrite each other's settings, drawings and alerts.

The build fails if the published page or loader references a file that is missing from the output.

Two browser-storage keys are intentionally shared and not namespaced: the cross-tab Binance request budget (`binance.market.budget.v1`) and the public logo cache (`watchlist.logo-index.v1`). Neither holds user data.

## Security notes

- Everything in the Pages artifact is public, including the minified application code and source maps. The static build contains no secret; `config/`, `scripts/` and `.env` are never copied (`tests/integration/pages-build.test.mjs` enforces this).
- A repository can be private while its Pages site is still public, unless your GitHub plan offers access-controlled Pages.
- Alerts only fire while a browser tab is open; the static site has no server-side worker.

## CI gate and action versions

`.github/workflows/deploy-pages.yml` runs on every push and pull request to `main`: `npm run lint`, `npm run check:integrity`, the full `npm test` suite and `npm run build:pages`. Pull requests are only verified. A push to `main` (or a manual run) also uploads `_pages/` and deploys it; any failing step stops the deployment.

The workflow builds with Node.js 24 (`NODE_VERSION` at the top of the file; `package.json` requires 22.13 or newer, and the suite also passes on 22). GitHub removed the Node 20 runtime for actions in September 2026, so every action is pinned to a major that runs on Node 24: `checkout@v6`, `setup-node@v6`, `configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`. When GitHub announces a new Node runtime, bump these majors and `NODE_VERSION` together and let the workflow run once on a pull request.

The browser end-to-end tests (`tests/e2e/`) need a browser and are not part of the workflow.

## Troubleshooting

- **404 or the README is shown**: Pages source is not set to *GitHub Actions* (step 2), or the workflow has not completed yet.
- **Workflow cannot deploy**: the first deployment must be allowed for the `github-pages` environment; check **Settings → Environments** if a protection rule blocks `main`.
- **Blank chart and "Chart unavailable"**: the browser cannot reach Binance or the chart library; check the network, VPN or regional restrictions.
