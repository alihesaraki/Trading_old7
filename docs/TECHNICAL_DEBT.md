# Technical debt and review findings

**Last updated:** 2026-12-13
**Status:** feature-based architecture migration complete; items below are what's actually still open.

This file lists only items verified against the current code. An item is removed once it's fixed, not marked "resolved" and kept — a stale "resolved" note still costs a reader time. If you fix one of the open items below, delete it instead of checking it off.

---

## Open

### 1. Stale listener on the floating drawing toolbar

**File:** `src/features/drawings/ui/panel-floating.js` (`updateFloating()`, the alert-bell block)
**Severity:** low

Every time the selection's style/lock state changes, `updateFloating()` rebuilds the floating toolbar's `innerHTML` and adds a fresh `window.addEventListener('alerts-ui-updated', onAlertsChanged)` for the new bell button. The previous listener is only removed lazily, the next time that event fires and finds its bell disconnected from the DOM — so between two rebuilds, stale listeners accumulate.

Two other places in the codebase handle the same event correctly by keeping a reference and removing it before creating the next one:
- `src/features/indicators/core/engine.js:236` (`$('iset')._alertRefresh`)
- `src/features/drawings/ui/panel-settings.js:186` (`this.settings._refreshDrawingAlerts`)

**Fix:** store the current `onAlertsChanged` on `this` (or the `fb` element) and `removeEventListener` it at the top of `updateFloating()`'s rebuild branch, before adding the new one.

### 2. Opacity-slider drag can merge into the wrong undo step

**File:** `src/features/drawings/ui/panel-floating.js` (`addColorPicker`, the `range` handlers) + `src/features/drawings/runtime/store.js` (`begin`/`end`)

The opacity slider calls `store.begin()` on `pointerdown` and `store.end()` on `change`. `begin()` is idempotent (it only snapshots if nothing is already pending) and `end()` clears `pending` once it commits. If the gesture is interrupted before `change` fires (pointer released outside the element, `pointercancel`, the panel closing), `pending` is left set. The next unrelated `begin()` call anywhere in the drawing tools then reuses that leftover snapshot instead of taking a fresh one, silently folding two unrelated edits into a single undo entry.

**Fix:** also commit on `pointerup`/`pointercancel` (or anything that signals the drag ended without a `change`), not only on `change`.

### 3. Large files with more than one concern

**Files:**
- `src/features/indicators/core/engine.js` (519 lines) — indicator engine + settings UI
- `src/features/alerts/alert-dialog.js` (380 lines) — alert UI + logic

Not blocking anything; incremental split, one responsibility per file, is still worth doing for easier testing and editing.

---

## Checked and found current (no action needed)

Kept briefly so the next review doesn't re-check the same ground:
- Cross-feature coupling (`chart/context-menu.js`, `chart/plus-button.js`, `alerts/alert-chart-lines.js`) goes through `src/shared/platform/chart-registry.js` (`getService`/`getChartService`), not direct imports between features — no circular dependency.
- `window.TVDR`/`MC`/`DR`/`DRX`/`PaneBridge`/`isDrawingAlertable` are registered in `chart-registry.js` for backward compatibility; the registry, not the window globals, is the real access path now.
- `tests/e2e/*.cjs` reference the current `src/features/...` paths; no stale paths found.
- `npm run test:unit` (307 tests) and `npm run test:integration` (62 tests) both pass in full.

## See also

- [Architecture](ARCHITECTURE.md) for the current module layout and dependency rules.
- [Testing](TESTING.md) for which commands to run and when.
