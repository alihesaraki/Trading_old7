/**
 * Browser test — desktop application shell (header / tool rail + chart + watchlist / footer) across the required viewport widths.
 *
 * Why: the shell is pure CSS grid on top of unchanged DOM, so only a real browser can prove that the column
 * proportions, header alignment, footer widgets and the untouched phone layout hold at every size.
 * Run (after `npm run build`, with Playwright + Chrome available, see docs/TESTING.md):
 *     node tests/e2e/shell-layout.e2e.cjs
 * Binance is mocked (no real network). Exit code is 0 only when every check passed.
 */
const assert = require('node:assert/strict');
const { serveRepository, installNetworkMocks } = require('./rendering.e2e.cjs');
const { launchBrowser } = require('./browser.cjs');

/* [width, height]: every width required by the redesign brief, each with a realistic height. */
const VIEWPORTS = [
  [320, 640], [360, 800], [375, 812], [390, 844], [414, 896], [430, 932], [480, 960], [576, 1024],
  [768, 1024], [820, 1180], [1024, 768], [1280, 800], [1366, 768], [1440, 900], [1600, 900], [1920, 1080], [2560, 1440],
];
const PHONE_MAX_WIDTH = 743; /* mobile.css: phone layout up to and including this width */
const TOOL_RAIL_WIDTH = 40; /* fixed, TradingView-like */
const WATCHLIST_DEFAULT_WIDTH = 360; /* min(360px, 38vw): narrower windows shrink it so the chart stays the majority */
const WATCHLIST_WIDTH_VW_CAP = 0.38;
const TOLERANCE_PX = 1.5;

const rect = (selector) => `(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom, display: getComputedStyle(e).display }; })()`;

async function measure(page) {
  return page.evaluate(`(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    viewport: { w: innerWidth, h: innerHeight },
    bar: ${rect('#bar')}, hd: ${rect('#hd')}, tb: ${rect('.dr-tb')}, chart: ${rect('#chart')}, side: ${rect('#side')},
    footer: ${rect('#appFooter')}, mnav: ${rect('#mnav')}, list: ${rect('#list')}, cols: ${rect('#cols')},
  }))()`);
}

function checkDesktop(label, m) {
  const { w, h } = m.viewport;
  assert.equal(m.overflow, 0, `${label}: horizontal overflow`);
  assert.ok(Math.abs(m.bar.y) < 0.5 && Math.abs(m.hd.y) < 0.5, `${label}: both header sections start at the top`);
  assert.ok(Math.abs(m.bar.b - m.hd.b) < 0.5, `${label}: chart header and watchlist header share one bottom edge`);
  assert.ok(m.bar.r <= m.side.x + 0.5, `${label}: chart header stays left of the watchlist column`);
  assert.ok(m.hd.x >= m.side.x - 0.5 && m.hd.r <= m.side.r + 0.5, `${label}: watchlist header stays inside its column (${JSON.stringify(m.hd)} vs ${JSON.stringify(m.side)})`);
  assert.notEqual(m.footer.display, 'none', `${label}: footer visible`);
  assert.ok(Math.abs(m.footer.b - h) < 0.5 && m.footer.w >= w - 0.5, `${label}: footer spans the bottom edge`);
  assert.ok(m.chart.b <= m.footer.y + 0.5 && m.side.b <= m.footer.y + 0.5, `${label}: columns end above the footer`);
  const columnSum = m.tb.w + m.chart.w + m.side.w;
  assert.ok(Math.abs(columnSum - w) <= TOLERANCE_PX, `${label}: tools + chart + watchlist fill the width (${columnSum} vs ${w})`);
  assert.ok(m.chart.w > 0 && m.chart.h > 0 && m.chart.x >= -1 && m.chart.r <= w + 1, `${label}: chart inside the viewport`);
  assert.ok(Math.abs(m.tb.w - TOOL_RAIL_WIDTH) <= TOLERANCE_PX, `${label}: tool rail is ${TOOL_RAIL_WIDTH}px (${m.tb.w})`);
  const expectedSide = Math.min(WATCHLIST_DEFAULT_WIDTH, w * WATCHLIST_WIDTH_VW_CAP);
  assert.ok(Math.abs(m.side.w - expectedSide) <= TOLERANCE_PX + 1, `${label}: watchlist width ${m.side.w} is ${expectedSide}`);
  assert.ok(m.chart.w >= w * 0.5, `${label}: the chart keeps the majority of the width`);
}

function checkPhone(label, m) {
  assert.equal(m.overflow, 0, `${label}: horizontal overflow`);
  assert.equal(m.footer.display, 'none', `${label}: the desktop footer must not appear on phones`);
  assert.notEqual(m.mnav.display, 'none', `${label}: bottom navigation present`);
  assert.ok(m.chart.w > 0 && m.chart.x >= -1 && m.chart.r <= m.viewport.w + 1, `${label}: chart inside the viewport`);
}

async function checkTehranClock(page, label) {
  const shown = await page.textContent('#tehranTime');
  assert.match(shown, /^\d{2}:\d{2}:\d{2}$/, `${label}: clock format`);
  const expected = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date());
  const toSeconds = (t) => t.split(':').reduce((acc, part) => acc * 60 + Number(part), 0);
  const drift = Math.abs(toSeconds(shown) - toSeconds(expected));
  assert.ok(Math.min(drift, 86400 - drift) <= 2, `${label}: clock ${shown} follows Asia/Tehran (${expected})`);
  const first = await page.textContent('#tehranTime');
  await page.waitForTimeout(1300);
  assert.notEqual(await page.textContent('#tehranTime'), first, `${label}: clock ticks`);
}

/* The app's `store` wrapper prefixes the key with window.tradingScope and JSON-encodes the value. */
const readStoredScaleMode = (page) => page.evaluate(() => JSON.parse(localStorage.getItem((window.tradingScope || '') + 'tview-price-scale-mode')));

async function checkLogRegSwitch(page, label) {
  const canvasShot = () => page.locator('#chart').screenshot({ animations: 'disabled' });
  const pressed = (id) => page.getAttribute(id, 'aria-pressed');
  assert.equal(await pressed('#scaleRegBtn'), 'true', `${label}: REG starts active`);
  const regBefore = await canvasShot();
  await page.click('#scaleLogBtn');
  assert.equal(await pressed('#scaleLogBtn'), 'true', `${label}: LOG active after click`);
  assert.equal(await pressed('#scaleRegBtn'), 'false', `${label}: REG inactive after LOG click`);
  assert.equal(await readStoredScaleMode(page), 'log', `${label}: mode persisted through the existing setter`);
  await page.waitForTimeout(300);
  assert.ok(!regBefore.equals(await canvasShot()), `${label}: the chart's price scale really changed`);
  await page.click('#scaleRegBtn');
  assert.equal(await pressed('#scaleRegBtn'), 'true', `${label}: REG active after click`);
  assert.equal(await readStoredScaleMode(page), 'linear', `${label}: linear persisted`);
}

async function checkIndicatorMenuInViewport(page, label, viewport) {
  await page.click('#btnInd');
  const box = await page.locator('#imenu').boundingBox();
  assert.ok(box && box.x >= -1 && box.y >= -1 && box.x + box.width <= viewport.w + 1 && box.y + box.height <= viewport.h + 1, `${label}: indicator menu inside the viewport ${JSON.stringify(box)}`);
  await page.keyboard.press('Escape');
}

(async () => {
  const server = await serveRepository();
  let browser;
  let failures = 0;
  try {
    browser = await launchBrowser();
    for (const [width, height] of VIEWPORTS) {
      const label = `${width}x${height}`;
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width <= PHONE_MAX_WIDTH });
      try {
        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', (error) => pageErrors.push(String(error)));
        await installNetworkMocks(page, []);
        await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
        await page.waitForFunction(() => window.TVDR?.bars().length && document.querySelector('#chart canvas'));
        const m = await measure(page);
        if (width <= PHONE_MAX_WIDTH) checkPhone(label, m);
        else {
          checkDesktop(label, m);
          await checkTehranClock(page, label);
          await checkIndicatorMenuInViewport(page, label, m.viewport);
          if (width === 1440) await checkLogRegSwitch(page, label);
        }
        assert.deepEqual(pageErrors, [], `${label}: uncaught page errors`);
        console.log(`PASS ${label}`);
      } catch (error) {
        failures++;
        console.error(`FAIL ${label}: ${error.message}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser?.close();
    server.close();
  }
  if (failures) { console.error(`${failures} viewport(s) failed`); process.exitCode = 1; }
  else console.log(`all ${VIEWPORTS.length} viewports passed`);
})().catch((error) => { console.error(error); process.exitCode = 1; });
