# Desktop shell (header / main body / footer)

Source: `src/features/app-shell/styles/shell.css`, `src/features/app-shell/tehran-clock.js`, the `#appFooter` markup in `index.html`.
Phones (up to 743px wide, and landscape phones: `pointer: coarse` with height up to 500px) keep their layout unchanged (`mobile.css`);
the shell applies from 744px up. The DOM is the same on every device: the shell is a CSS grid on `<body>`.

```
Chart header (#bar)                  | Watchlist header (#hd)   row 1   --hdr-h (38px)
Tools 40px | Chart                   | Watchlist 300-340px      rows 2-3
Footer (#appFooter): Tehran clock                      LOG REG   row 4   --ftr-h (26px)
```

- Left column = the drawing toolbar (`.dr-tb`, inside `#cw`): fixed 40px (`--dtb`), like TradingView.
- Right column = `#side`, `clamp(300px, 19vw, 340px)` (`--side-default`); the chart takes the rest. Dragging `#rs` still resizes it.
- Multi-chart iframe panes never get the shell (`html.pane` hides the footer; `pane-bootstrap.js` drops the pointer/height media rules).
- Why `shell.css` is in `@layer components` and listed after `design-system.css`: that file also sets `--dtb` for this range.

Design tokens ("Midnight Azure" palette, radii, shadows, type, spacing) live in `src/shared/styles/base/tokens.css`; change colours only there.

Test: `npm run build && npm run test:e2e:shell` (17 widths from 320 to 2560).

## Latest refinements
- Watchlist width: min(360px, 38vw).
- Header 34px, footer 22px, column header 24px; no "Watchlist" title in `#hd`.
- Watchlist rows use four equal-weight tracks (flag, symbol+logo, last, change%) driven by `--c1..--c3`, never by coin-name length; the Symbol header starts above the logo.
- LOG/REG is a dark sliding toggle; state is `aria-pressed` on the two buttons.
- Axes: no tick marks, subtle border `#1d2940`.
- Indicator legend (desktop only): transparent rows, action buttons appear on hover/focus.
