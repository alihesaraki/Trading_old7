# Phase 5 — stability checkpoint

Bitunix heartbeat and subscription messages share a single scheduler. Only decoded market frames and recognized pongs refresh feed health. A closed socket loses ownership before notifying listeners, so late callbacks are ignored and a synchronous reset cannot leave a second retry armed.

- `node --test src/features/market-data/bitunix-feed.test.mjs`: includes 10,000 sync requests, 50,000 synthetic ticker events, invalid input, close, backoff and reentrant reset.
- `node --test tests/e2e/feed-soak.mjs`: one virtual hour, 80 rotating subscriptions updated every simulated second. Observed 24 socket instances including planned churn replacements, 7,676 sends and 430 pings. Checked spacing, subscription ceiling and final membership. No exchange traffic.
- `npm run test:e2e`: Chromium smoke passed 88/88 including two charts, alerts and drawing tools. The initial run timed out checking HalfTrend. The test now captures the marker count synchronously with calculation before history callbacks can change the synthetic series. It still requires positive marker count; it does not test persistence after later updates. No change to indicator logic.

## Browser lifecycle follow-up

`node tests/e2e/stability.e2e.cjs` after building: six Chromium rounds with mocked market data, 1 → 4 → 2 → 1 panes, adding all seven indicator types and removing them together. Explicit close and removal with settings open alternate. No uncaught page errors; all child frames detached. Settings now release their alert refresh callback on close and disposal, and bulk disposal cancels pending tick and history warm-up timers.

After forced GC, JS heap (MiB) for rounds 1–6: 8.59, 9.19, 11.00, 11.30, 12.94, 13.48. DOM listeners: 301, 294, 296, 294, 294, 294. Document count stayed at 2. Growth is unresolved: compare heap snapshots and a no-churn control before attributing retention to a leak. CDP TaskDuration is cumulative task time, not CPU utilization. The full 88-check smoke result above predates these changes.

Idle control: `node tests/e2e/stability.e2e.cjs --idle` starts a fresh page without layout or indicator changes. Across 38 seconds the fixture expanded from 250 to 2250 candles and heap grew from 3.55 to 5.59 MiB by the first interval, ending at 6.14 MiB with 280 listeners throughout. Startup alone changes heap. This shorter run is not time-matched to the stress run; do not subtract the two. Future runs log elapsed time and main chart candle counts in both modes.

## Phase 5 acceptance (local, synthetic market)

- 5.01–5.04 and 5.10: feed race, stale socket, invalid-message and timer checks above; concurrent HTTP sharing scoped to cancellation lifetime. The HTTP suites also cover host isolation, 418/429 cooldowns, Retry-After, abort and failed-request eviction.
- 5.05–5.09: 426/426 Node tests, including integration and module boundary checks. `tests/e2e/recovery.e2e.cjs` toggles Chromium offline for 500 ms and explicitly closes the mock Binance socket. The test requires a new socket and verifies a fresh trade reaches the table. This is not a physical outage or live Bitunix test.
- 5.11–5.14: both consecutive Chromium smoke runs passed 88/88. Recovery test passed a burst of 12 distinct one-shot alerts with two above-threshold ticks, then three Replay open/step/exit cycles (eight step clicks each). The first draft incorrectly counted a nonexistent log field; the final check uses alertId. Replay cycles check UI transitions and page errors, not each computed candle.
- 5.15: normal and minified builds, distribution verification, integrity, syntax, registry and lint passed. The local Pages build also passed three Replay cycles with chart and watchlist rendered, using its actual minified bundle rather than the instrumented test entry. No deployment or live backend validation.

### Profile comparison

`node tests/e2e/stability.e2e.cjs --profile` samples renderer process counters and compares two V8 snapshot summaries. A first pass under parallel browser load timed out waiting 30 s for panes. Profiling alone allows 120 s for pane startup; normal checks retain 30 s. The completed run lasted about 252 s including snapshot overhead. Rounds 1 and 6: bars 4250 → 8250, JS heap 8.46 → 13.37 MiB, DOM nodes 1372 → 1369, listeners 298 → 294, documents 2 → 2. Renderer RSS 356404 → 393772 KiB (peak sampled 406700 KiB); same PID cumulative CPU time 19.78 → 144.21 seconds, including profiling. Not total machine RAM or CPU utilization.

V8 shallow bytes grew for plain objects (1295492 → 2321852), concatenated strings (989020 → 1948980) and numbers (1063920 → 1928256). Growth coincides with additional candle batches; the summaries cannot establish ownership or exclude leaks. DOM counters do not show accumulating panes. For release monitoring use fixed history and longer wall-clock runs before setting memory budgets.

### Reproduce

After npm ci, installing Playwright Chromium, npm run build and npm run build:min, run `npm test`, `npm run test:e2e` twice, `npm run test:stability`, and `npm run test:published`. Run profiling separately. The one-hour feed exercise uses virtual time. A live network soak, real exchange credentials and production host configuration are outside these results.
