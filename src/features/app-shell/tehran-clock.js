import { $ } from '../../shared/platform/bootstrap.js';
/* ---------- Footer clock: live wall-clock time in Tehran ----------
   Uses the IANA zone `Asia/Tehran` through Intl, so the UTC offset (+03:30, no daylight saving since 2022) comes from the
   platform's tz database instead of a hand-written offset. Latin digits (en-GB) keep the readout consistent with the chart. */
const TEHRAN_TIME_ZONE = 'Asia/Tehran';
const TEHRAN_TIME_FORMAT = new Intl.DateTimeFormat('en-GB', { timeZone: TEHRAN_TIME_ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
/* Solar Hijri (Shamsi) date with Latin letters, e.g. 27 Azar 1405; the era suffix "AP" is dropped. */
const TEHRAN_SHAMSI_FORMAT = new Intl.DateTimeFormat('en-US-u-ca-persian', { timeZone: TEHRAN_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' });
const CLOCK_MS_PER_SECOND = 1000;

/* Pure formatter (unit-tested): returns the Tehran time, date and a machine-readable ISO instant for <time datetime>. */
export function formatTehranClock(date) {
    const part = type => TEHRAN_SHAMSI_FORMAT.formatToParts(date).find(p => p.type === type)?.value ?? '';
    const shamsi = `${part('day')} ${part('month')} ${part('year')}`;
    return { time: TEHRAN_TIME_FORMAT.format(date), date: shamsi, iso: date.toISOString() };
}

const clockElement = $('tehranClock'), timeElement = $('tehranTime'), dateElement = $('tehranDate');
let clockTimerId = 0;

function paintClock() {
    const { time, date, iso } = formatTehranClock(new Date());
    /* Write only what changed: the date text changes once a day, the time every second. */
    if (timeElement.textContent !== time) timeElement.textContent = time;
    if (dateElement.textContent !== date) dateElement.textContent = date;
    clockElement.setAttribute('datetime', iso);
}

/* Re-arm on the next whole second so the display never drifts behind the real clock (a fixed setInterval would). */
function tickClock() {
    paintClock();
    clockTimerId = setTimeout(tickClock, CLOCK_MS_PER_SECOND - (Date.now() % CLOCK_MS_PER_SECOND));
}

function startClock() {
    clearTimeout(clockTimerId);
    tickClock();
}

if (clockElement && timeElement && dateElement) {
    startClock();
    /* Background tabs throttle timers: repaint immediately when the page becomes visible again. */
    document.addEventListener('visibilitychange', () => { if (!document.hidden) startClock(); });
}
