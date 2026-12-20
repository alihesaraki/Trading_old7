# Application Startup Order

## Overview

The application uses ES module side-effects for initialization. `src/app/application.js` imports all modules in a specific order, ensuring dependencies are available when needed.

## Initialization Phases

### Phase 1: Platform Foundation (Lines 1-10)
Core platform services that have no dependencies:
- `error-boundary.js` - Global error catching
- `bootstrap.js` - DOM utilities, logging, constants
- `events.js` - Event bus (appEvents)
- `http.js` - Fetch wrappers
- `dom.js` - DOM helpers
- `app-state.js` - User settings persistence
- `exchange.js` - Exchange configuration
- `color-palette.js` - Color utilities
- `time-format.js` - Time/date formatting
- `state.js` - Global state (symbol, timeframe)

### Phase 2: Chart Foundation (Lines 11-18)
Chart creation and basic services:
- `chart/chart.js` - Creates LightweightCharts instance, registers chart services
- `chart/chart-type.js` - Chart type switching (candlestick, line, etc.)
- `chart/candle-colors.js` - Candle color customization
- `chart/background.js` - Chart background settings
- `chart/fit.js` - Chart fit-to-data
- `chart/cache.js` - Candle history cache keyed by symbol and timeframe

**Critical**: Chart must be first feature to initialize because it registers global `chart` and `series` services that other features depend on.

### Phase 3: Market Data Layer (Lines 19-23)
Data fetching and synchronization:
- `market-data/candle-updates.js` - Live tick handling
- `market-data/history.js` - Historical data fetching
- `market-data/history-sync.js` - Data gap filling
- `market-data/older-history.js` - Extended history loading
- `market-data/candle-rollover.js` - Candle completion logic

### Phase 4: Chart UI Components (Lines 24-29)
Chart interface elements:
- `chart/countdown.js` - Candle close countdown
- `chart/context-menu.js` - Right-click menu
- `chart/plus-button.js` - Quick add button
- `chart/price-scale.js` - Price scale customization
- `chart/ui/toolbar.js` - Chart toolbar
- `chart/header.js` - Chart header

### Phase 5: Symbol & Watchlist (Lines 30-37)
Symbol switching and watchlist:
- `market-data/symbol-switch.js` - Symbol change coordination
- `replay/replay.js` - Replay mode
- `watchlist/core.js` - Watchlist state
- `market-data/daily-open.js` - Daily open price line
- `watchlist/sections.js` - Watchlist sections
- `watchlist/drag-drop.js` - Watchlist reordering
- `watchlist/columns.js` - Column visibility
- `watchlist/panel.js` - Watchlist panel UI

### Phase 6: Market Data UI (Lines 38-39)
Market data UI elements:
- `market-data/market-caps.js` - Market cap display
- `market-data/ticker-data.js` - Ticker list loading

### Phase 7: Alerts System (Lines 40-62)
Alert creation, storage, and notification:
- `alerts/alert-conditions.js` - Alert condition types
- `alerts/alert-storage.js` - LocalStorage persistence
- `alerts/alert-leader.js` - Cross-tab alert coordination
- `alerts/alert-state.js` - Active alerts state
- `alerts/alert-log.js` - Alert history
- `alerts/alert-normalize.js` - Alert data validation
- `alerts/alert-indicator.js` - Drawing alerts
- `alerts/alert-actions.js` - Alert CRUD operations
- `alerts/alert-eval.js` - Alert evaluation engine
- `alerts/alert-common.js` - Shared alert UI
- `alerts/alert-sound.js` - Alert sound effects
- `alerts/alert-notify.js` - Alert notifications
- `alerts/alert-dialog.js` - Alert editor dialog
- `alerts/alert-chart-lines.js` - Alert price lines on chart
- `alerts/alert-panel-state.js` - Alert panel state
- `alerts/alert-toolbar.js` - Alert toolbar
- `alerts/alert-rows.js` - Alert list UI
- `alerts/alert-panel-drag.js` - Draggable alert panel

### Phase 8: WebSocket & Watchdog (Lines 50, 63-64)
Live data stream:
- `market-data/websocket.js` - Binance WebSocket connection
- `market-data/watchdog.js` - Connection health monitoring

**Critical**: WebSocket must be loaded after all data consumers are ready to receive updates.

### Phase 9: Multichart & Mobile (Lines 65-67)
Multi-pane and mobile features:
- `multichart/pane-bridge.js` - Iframe communication
- `multichart/pane-mode.js` - Pane layout management
- `app-shell/mobile-nav.js` - Mobile navigation
- `multichart/multichart.js` - Multi-chart coordinator

### Phase 10: Indicators (Lines 68-81)
Technical indicators:
- `indicators/core/kit.js` - Indicator framework
- `indicators/shared/ma-base.js` - Moving average base
- `indicators/shared/rsi-core.js` - RSI calculation
- `indicators/modules/*` - Individual indicators (DMI, EMA, etc.)
- `indicators/core/engine-settings-panel.js` - Indicator settings UI
- `indicators/core/engine-oscillator-drag.js` - Oscillator pane resize
- `indicators/core/engine-menu.js` - Indicator menu
- `indicators/core/alert-signals.js` - Indicator-based alerts
- `indicators/core/engine.js` - Indicator engine

### Phase 11: Feature Index Modules (Lines 82-89)
Public API exports for each feature:
- `alerts/index.js`
- `market-data/index.js`
- `chart/index.js`
- `watchlist/index.js`
- `replay/index.js`
- `multichart/index.js`
- `app-shell/index.js`
- `indicators/index.js`
- `drawings/index.js`

These exports provide the public API for each feature but do not trigger initialization.

### Phase 12: Startup Signal (Line 90)
Final step:
- `startup.js` - Emits `APP_EVENTS.APP_START` event

Features that need deferred initialization (after all modules are loaded) subscribe to `APP_START`.

## Key Dependencies

```
Platform Services (bootstrap, events, state)
  ↓
Chart Foundation (chart.js registers chart/series services)
  ↓
Market Data Layer (history, candle-updates)
  ↓
Chart UI (header, toolbar, context-menu)
  ↓
Watchlist & Symbol Switching
  ↓
Alerts (depends on chart services)
  ↓
WebSocket (all consumers ready)
  ↓
Indicators & Drawings
  ↓
APP_START Event
```

## Testing Considerations

Unit tests use `test-registry.json` to load modules independently, so they don't follow this startup order. The startup order only matters for:
- Production bundle (`dist/min/app.js`)
- E2E tests (`smoke.e2e.cjs`, `full-hd.e2e.cjs`)
- Development mode (`npm run dev`)

## Modifying Startup Order

When adding or reordering imports:

1. **Platform services first** - No dependencies on features
2. **Chart before consumers** - Many features depend on `chart` and `series` services
3. **Data layer before UI** - market-data before chart UI components
4. **WebSocket after consumers** - Ensure handlers are registered before data arrives
5. **Index modules last** - Public APIs don't trigger side effects
6. **startup.js always last** - APP_START must fire after all modules loaded

## Debugging Startup Issues

If initialization fails:
1. Check browser console for module loading errors
2. Verify `chart` and `series` globals are available (registered by `chart/chart.js`)
3. Check Network tab for failed asset loads
4. Use `localStorage.debug = '*'` to enable verbose logging
5. Verify `APP_EVENTS.APP_START` fires (should see ticker data loading)
