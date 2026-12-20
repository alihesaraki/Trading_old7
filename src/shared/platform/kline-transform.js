/* ---------- Kline Data Transformations ----------
   Pure utility functions to transform kline data between different formats.
   REST API format: [timestamp, open, high, low, close, volume]
   WebSocket format: { t, o, h, l, c, v, T }
   Chart format: { time (seconds), open, high, low, close, v, T? } */

/* REST kline array -> chart candle (v = volume, used by the Volume indicator) */
export const candle = k => ({ time: k[0] / 1000, open: +k[1], high: +k[2], low: +k[3], close: +k[4], v: +k[5] });

/* WebSocket kline object -> chart candle (T = close time, used for the countdown) */
export const bar = k => ({ time: k.t / 1000, open: +k.o, high: +k.h, low: +k.l, close: +k.c, v: +k.v, T: k.T });
