# Phase 3 — performance checks

Scope: targeted performance changes, no layout redesign.

- 3.01–03: skip redundant countdown hide writes, reuse replaced indicator snapshots, avoid sorting a single ordered marker source, suppress identical ordered pane subscriptions.
- 3.04–05: share concurrent string GETs only under the same request policy and cancellation lifetime; settle and evict on success or failure. No persistent response cache.
- 3.06–07: retain shared pane sockets and Bitunix batching; stop scanning at subscription capacity. Synthetic 2,000-key workload, capacity 280: 16,000 → 2,240 channel checks, seven messages in both cases.
- 3.08–09: cancel stale pane readiness retries, release unused startup replies after 30 seconds and interrupt HTTP pacing, cooldown and backoff waits on cancellation. Not a long-term leak certification.
- 3.10–11: avoid temporary arrays during candle validation, respect stored Binance cooldown before speculative startup requests.
- 3.12–14: skip absent auxiliary series on live updates; cancel obsolete waits on timeframe changes; copy historical prefix directly into the recovery array. Synthetic 100 x 100,000-row copy benchmark (three trials, ms): 349.9/276.5/335.8 before, 172.7/163.0/223.1 after. Not an end-to-end latency measurement.

## Browser snapshot

Chromium headless, smoke harness openApp, local server and mocked exchanges, 1400x900, three fresh contexts. Sample performance.now() when window.map.BTCUSDT and #chart canvas exist. Enable CDP Performance; compare TaskDuration at this point and two seconds later, and sample JSHeapUsedSize at the end.

- Readiness (ms): 920.7, 990.3, 885.0.
- TaskDuration delta (seconds): 0.482, 0.529, 0.397.
- Final JS heap (bytes): 8252748, 8218100, 8289252.

These are final-state observations, not before/after browser speedups, process RAM or live exchange measurements. No sustained multi-pane soak test was performed.

Validation: npm test, npm run test:e2e, build, build:min, check:dist, check:integrity, check:syntax, test:registry and lint.
