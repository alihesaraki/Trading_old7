import assert from 'node:assert/strict';
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
assert.ok(owner && repo, 'Set GITHUB_REPOSITORY to owner/repo');
const host = `${owner.toLowerCase()}.github.io`;
const site = `https://${host}/${repo.toLowerCase() === host ? '' : `${repo}/`}`;
for (const name of ['tickers', 'trading_pairs', 'BTCUSDT-1h']) {
    const res = await fetch(`${site}bitunix/${name}.json`, { redirect: 'error', signal: AbortSignal.timeout(20000) });
    assert.equal(res.status, 200);
    const file = await res.json();
    assert.ok(file.code === 0 && Array.isArray(file.data) && file.data.length && Number.isFinite(file.saved));
    console.log(name, file.data.length, new Date(file.saved).toISOString());
}
