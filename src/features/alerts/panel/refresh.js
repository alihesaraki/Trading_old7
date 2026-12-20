import { appEvents, APP_EVENTS } from '../../../shared/platform/events.js';

// Keep refresh synchronous: toolbar handlers restore the active input after dispatch.
export function requestPanelRefresh() {
    appEvents.emit(APP_EVENTS.ALERT_PANEL_REFRESH);
}
