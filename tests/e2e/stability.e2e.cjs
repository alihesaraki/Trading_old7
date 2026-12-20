/* global MC, IND, data -- injected by smoke-entry.mjs in browser callbacks */
const assert = require('node:assert/strict');
const { launchBrowser } = require('./browser.cjs');
const { openApp, serveRepository, INDICATOR_IDS } = require('./smoke.e2e.cjs');

async function run(browser, url) {
  const { context, page, errors } = await openApp(browser, url);
  await page.waitForFunction(() => window.IND && window.DR && window.MC && data.length > 2);
  const client = await context.newCDPSession(page);
  const fixed = process.argv.includes('--fixed');
  const size = await page.evaluate(() => data.length);
  if (fixed) await page.route('**/klines?*endTime=*', route => route.fulfill({ json: [], headers: { 'Access-Control-Allow-Origin': '*' } }));
  const idle = process.argv.includes('--idle');
  const profile = process.argv.includes('--profile');
  const system = profile && await browser.newBrowserCDPSession();
  async function snapshot(round) {
    const chunks = [];
    const append = event => chunks.push(event.chunk);
    client.on('HeapProfiler.addHeapSnapshotChunk', append);
    try { await client.send('HeapProfiler.takeHeapSnapshot'); }
    finally { client.off('HeapProfiler.addHeapSnapshotChunk', append); }
    const { snapshot, nodes, strings } = JSON.parse(chunks.join(''));
    const { node_fields: fields, node_types: types } = snapshot.meta;
    const totals = new Map();
    for (let i = 0; i < nodes.length; i += fields.length) {
      const type = types[0][nodes[i]];
      const name = type === 'object' ? strings[nodes[i + fields.indexOf('name')]] : `(${type})`;
      const row = totals.get(name) || { name, bytes: 0, count: 0 };
      row.count++;
      row.bytes += nodes[i + fields.indexOf('self_size')];
      totals.set(name, row);
    }
    console.log(JSON.stringify({ round, largest: [...totals.values()].sort((a,b) => b.bytes-a.bytes).slice(0,16) }));
  }
  const started = Date.now();
  await client.send('Performance.enable');
  async function sample(round) {
    await page.waitForTimeout(350);
    await client.send('HeapProfiler.collectGarbage');
    const { metrics } = await client.send('Performance.getMetrics');
    const values = Object.fromEntries(metrics.map(m => [m.name, m.value]));
    const { documents, nodes, jsEventListeners } = await client.send('Memory.getDOMCounters');
    if (profile) {
      const { processInfo } = await system.send('SystemInfo.getProcessInfo');
      const renderers = processInfo.filter(p => p.type === 'renderer').map(p => {
        let rssKiB;
        try { rssKiB = Number(require('node:fs').readFileSync(`/proc/${p.id}/status`, 'utf8').match(/VmRSS:\s+(\d+)/)[1]); }
        catch { /* unavailable outside Linux or after process exit */ }
        return { id: p.id, cpuSeconds: p.cpuTime, rssKiB };
      });
      console.log(JSON.stringify({ round, renderers }));
      if (round === 1 || round === 6) await snapshot(round);
    }
    const bars = await page.evaluate(() => data.length);
    if (fixed) assert.equal(bars, size, 'history size changed');
    console.log(JSON.stringify({ round, idle, bars, elapsedMs: Date.now() - started, documents, nodes, jsEventListeners,
      heapMiB: +(values.JSHeapUsedSize / 1048576).toFixed(2), taskSeconds: +values.TaskDuration.toFixed(2) }));
  }
  await sample(0);
  for (let round = 1; round <= (fixed ? 12 : 6); round++) {
    if (idle) {
      await page.waitForTimeout(5000);
      await sample(round);
      assert.deepEqual(errors, []);
      continue;
    }
    await page.evaluate(() => MC.apply('4'));
    await page.waitForFunction(() => MC.count() === 4 && [1, 2, 3].every(i => {
      const pane = MC.frame(i);
      return pane?.MCP && pane.DR && pane.data?.length > 2;
    }), undefined, { timeout: profile ? 120000 : 30000 });
    await page.evaluate(() => { MC.activate(3); MC.apply('2v'); MC.apply('1'); });
    await page.waitForFunction(() => MC.count() === 1 && !document.querySelector('iframe'));
    assert.equal(page.frames().length, 1);
    await page.evaluate(ids => {
      for (const id of ids) {
        document.querySelector('#btnInd').click();
        document.querySelector(`#imenu button[data-t="${id}"]`).click();
      }
      document.querySelector('#lg .lr button[data-a="s"]').click();
    }, INDICATOR_IDS);
    assert.ok(await page.evaluate(() => !!document.querySelector('#iset')._alertRefresh));
    if (round % 2) await page.evaluate(() => document.querySelector('#iset button[data-a="close"]').click());
    assert.equal(await page.evaluate(() => IND.count()), INDICATOR_IDS.length);
    await page.evaluate(() => IND.removeAll());
    assert.equal(await page.evaluate(() => IND.count()), 0);
    assert.ok(await page.evaluate(() => !document.querySelector('#iset')._alertRefresh));
    await sample(round);
    assert.deepEqual(errors, []);
  }
}

async function main() {
  const server = await serveRepository();
  try {
    const browser = await launchBrowser();
    try { await run(browser, `http://127.0.0.1:${server.address().port}`); }
    finally { await browser.close(); }
  } finally { server.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
