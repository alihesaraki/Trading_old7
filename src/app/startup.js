import { appEvents, APP_EVENTS } from '../shared/platform/events.js';
import { currentTimeZone } from '../shared/platform/time-format.js';
/* The date dialog names the zone the chart really uses (a saved 'auto' shows the browser's zone) and follows later changes from Settings or another tab. */
const timezoneLabel = document.getElementById('replay-tz-label');
if (timezoneLabel) {
    const showTimeZone = () => { timezoneLabel.textContent = currentTimeZone(); };
    showTimeZone();
    addEventListener('tzchange', showTimeZone);
}
appEvents.emit(APP_EVENTS.APP_START);
