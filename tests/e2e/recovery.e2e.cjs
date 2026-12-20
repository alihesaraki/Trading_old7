/* global map, sym, addAlert, activeAlerts, alertLogEntries */
const assert = require('node:assert/strict');
const path = require('node:path');
const { launchBrowser } = require('./browser.cjs');
const { openApp, serveRepository, clickChart, pushStream, aggTrade } = require('./smoke.e2e.cjs');

async function exercise(browser, published) {
  const server = await serveRepository(published ? path.resolve(__dirname, '../../_pages') : null);
  try {
    const { context, page, sockets, errors } = await openApp(browser, `http://127.0.0.1:${server.address().port}`);
    try {
      await page.waitForSelector('#chart canvas');
      await page.waitForSelector('.row');
      if (!published) {
        await page.waitForFunction(() => !!map[sym]);
        const symbol = await page.evaluate('sym');
        async function trade(price) {
          pushStream([sockets.at(-1)], aggTrade(symbol, price));
          await page.waitForFunction(p => Number(map[sym].p) === p, price);
        }
        await trade(100100);
        const count = sockets.length;
        await context.setOffline(true);
        await sockets.at(-1).close({ code: 1011, reason: 'test outage' });
        await page.waitForTimeout(500);
        await context.setOffline(false);
        for (let n = 0; sockets.length === count && n < 100; n++) await page.waitForTimeout(150);
        assert.ok(sockets.length > count, 'missing replacement connection');
        await trade(100110);
        console.log('PASS socket replacement and fresh tick');
        const before = await page.evaluate(() => alertLogEntries().length);
        assert.ok(await page.evaluate(() => Array.from({length: 12}, (_,i) => addAlert(sym, 101000+i).ok).every(Boolean)));
        await trade(102000);
        await trade(102010);
        await page.waitForFunction(n => alertLogEntries().length === n+12 && !activeAlerts().length, before);
        assert.equal(await page.evaluate(() => new Set(alertLogEntries().map(a => a.alertId)).size), 12);
        console.log('PASS alert burst');
      }
      for (let i = 0; i < 3; i++) {
        await page.click('#btnReplay');
        await page.waitForSelector('#rpBar');
        await clickChart(page, 0.45, 0.4);
        await page.waitForSelector('#rpStep:enabled');
        await page.evaluate(() => { for (let j = 0; j < 8; j++) document.querySelector('#rpStep').click(); });
        await page.click('#rpExit');
        await page.waitForSelector('#rpBar', { state: 'hidden' });
      }
      assert.deepEqual(errors, []);
      console.log('PASS replay cycles', published ? 'published' : 'instrumented');
    } finally { await context.close(); }
  } finally { server.close(); }
}
async function main() {
  const browser = await launchBrowser();
  try { await exercise(browser, process.argv.includes('--published')); }
  finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
