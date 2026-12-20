# Mobile layout (TradingView-app style)

Applies to `@media (max-width: 743px), (pointer: coarse) and (max-height: 500px)`: portrait phones, small tablets and landscape phones. The desktop shell is documented in `DESKTOP_SHELL.md`; the phone layout in the code ends at 743px (`max-width: 743px`), widths from 744px use the desktop shell. Source: `src/features/app-shell/styles/mobile.css`, `src/features/app-shell/mobile-nav.js` (loaded before `src/app/startup.js` on purpose).

- **Two pages**, Chart and Watchlist, switched by the bottom tab bar `#mnav`. Picking a coin jumps to the chart. In landscape the bar becomes a left rail.
- **Draw tab** opens the drawing tools as a bottom strip (`body.m-tools`); the chart shrinks above it.
- **Top bar:** timeframe picker, indicators (icon), replay.
- **Bottom sheets** with a dimmed backdrop: indicators menu, indicator settings, drawing settings, drawing group fly-outs.
- Safe-area insets, a fixed shell without `100dvh`, 16 px inputs (no iOS zoom), 44 px touch targets.
- The watchlist row height stays 42 px because the virtual scroller uses the JS constant `ROW`. Watchlist columns are three equal, centred columns.
- **Replay bar** is minimal on phones: icon-only buttons everywhere (the labels live in `title` / `aria-label`), "End replay" is a ✕ icon, 44 px controls, compact speed picker; the grip stays so the bar can be dragged.
- **Watchlist panel (laptop):** default width is `clamp(300px, 21vw, 70vw)` (`watchlist.css`); a dragged width (`sw2`) overrides it and the drag minimum stays 240 px. Symbol / Last / Chg% start as three equal columns (`--c1..--c3`, reset by double-clicking a divider); the equal-thirds grid also applies on phones.
- Old iPhones (iOS 12+): `inset`, `padding-inline` and `dvh` have explicit fallbacks.
- Breakpoints: 743 (phone layout), 380 (compact), landscape rail, 450 px-high compaction.
- The multi-chart control is hidden in the phone layout; iframe panes strip the `max-width` media rules so a narrow cell never gets the phone layout.
- `mobile` and `responsive` must stay late in the CSS order.
- Laptop header (desktop layout): all timeframes sit in one row at the left of `#bar`, followed by the icon tools; the phone picker `#btnTf` stays hidden. The rules are the last block of `mobile.css`.
