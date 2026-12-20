// White-box smoke probes only. Bundled in memory by the test server, never shipped in dist.
import '../../src/app/application.js';
import {state} from '../../src/shared/platform/state.js';
import {appEvents, APP_EVENTS} from '../../src/shared/platform/events.js';
import {chart,series} from '../../src/features/chart/chart.js';
import {setBars,setChartType,CHART_TYPES} from '../../src/features/chart/chart-type.js';
import {openBgSet} from '../../src/features/chart/candle-colors.js';
import {wanted} from '../../src/features/market-data/websocket.js';
import {addAlert} from '../../src/features/alerts/alert-normalize.js';
import {duplicateAlert,pauseAlert,resumeAlert,updateAlert,removeAlert,restoreAlertSnapshots} from '../../src/features/alerts/alert-actions.js';
import {commitAlertEntries,fireAlert,alertLogEntries} from '../../src/features/alerts/alert-log.js';
import {activeAlerts,alertFireListeners,alertNow,runAlertTransaction,reloadAlertsFromStorage} from '../../src/features/alerts/alert-state.js';
import {getService} from '../../src/shared/platform/chart-registry.js';



// Direct assignment to prevent minification renaming
globalThis.appEvents = appEvents;
globalThis.APP_EVENTS = APP_EVENTS;
globalThis.chart = chart;
globalThis.series = series;
globalThis.setBars = setBars;
globalThis.setChartType = setChartType;
globalThis.CHART_TYPES = CHART_TYPES;
globalThis.openBgSet = openBgSet;
globalThis.wanted = wanted;
globalThis.addAlert = addAlert;
globalThis.pauseAlert = pauseAlert;
globalThis.resumeAlert = resumeAlert;
globalThis.updateAlert = updateAlert;
globalThis.duplicateAlert = duplicateAlert;
globalThis.removeAlert = removeAlert;
globalThis.restoreAlertSnapshots = restoreAlertSnapshots;
globalThis.commitAlertEntries = commitAlertEntries;
globalThis.fireAlert = fireAlert;
globalThis.alertLogEntries = alertLogEntries;
globalThis.activeAlerts = activeAlerts;
globalThis.alertFireListeners = alertFireListeners;
globalThis.alertNow = alertNow;
globalThis.runAlertTransaction = runAlertTransaction;
globalThis.reloadAlertsFromStorage = reloadAlertsFromStorage;
globalThis.IND = getService('indicatorsEngine');
globalThis.getIND = () => getService('indicatorsEngine');

// Expose state properties as global getters/setters
for (const key of ['sym','map','data','wsIdle','chartAlts']) {
    Object.defineProperty(globalThis,key,{
        configurable:true,
        get:()=>state[key],
        set:v=>{state[key]=v;}
    });
}
