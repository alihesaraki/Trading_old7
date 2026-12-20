/**
 * Global Service Registry
 * Provides runtime access to cross-feature services without circular dependencies
 * Replaces window.TVDR, window.MC, window.DR, window.DRX, window.PaneBridge, window.MCP, window.isDrawingAlertable
 * 
 * Features register on boot, others query on demand. Maintains backward compatibility with window globals.
 */

const services = {
  // Chart services
  chart: null,
  series: null,
  bars: null,
  chartState: null,
  
  // Drawing services (from drawings feature)
  drawingsController: null,
  drawingsToolbar: null,
  
  // Multichart services
  multichart: null,
  paneBridge: null,
  multiChartPane: null,
  
  // Feature engines (indicators, replay)
  indicatorsEngine: null,
  replayEngine: null,
  
  // Alert services
  isDrawingAlertable: null,
  
  // Callbacks
  listeners: {}
};

/**
 * Register chart services after chart initialization
 */
export function registerChartServices(chart, series, bars, state) {
  services.chart = chart;
  services.series = series;
  services.bars = bars;
  services.chartState = state;
}

/**
 * Register alert utility
 */
export function registerAlertServices(isDrawingAlertable) {
  services.isDrawingAlertable = isDrawingAlertable;
}

/**
 * Get service by name
 */
export function getService(name) {
  if (!(name in services)) {
    console.warn(`Service '${name}' not registered`);
    return undefined;
  }
  if (!services[name]) {
    console.warn(`Service '${name}' not yet initialized`);
    return undefined;
  }
  return services[name];
}

/**
 * Get chart service by name (backward compatible)
 */
export function getChartService(name) {
  const mapping = {
    'chart': 'chart',
    'series': 'series',
    'bars': 'bars',
    'state': 'chartState'
  };
  return getService(mapping[name] || name);
}

// Late subscribers need the current instance too: drawing tools can load before or after the chart UI.
export function onServiceReady(serviceName, callback) {
  if (!services.listeners[serviceName]) {
    services.listeners[serviceName] = [];
  }
  services.listeners[serviceName].push(callback);
  
  if (services[serviceName]) {
    callback(services[serviceName]);
  }
}

/**
 * Internal: notify listeners when service is registered
 */
function notifyListeners(serviceName) {
  if (services.listeners[serviceName]) {
    services.listeners[serviceName].forEach(cb => cb(services[serviceName]));
  }
}

/**
 * Update existing service
 */
export function updateService(name, value) {
  if (name in services) {
    services[name] = value;
    notifyListeners(name);
  }
}

// Maintain backward compatibility with window globals
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'TVDR', {
    get() {
      const chart = services.chart;
      return chart ? {
        keys: chart.TVDR?.keys,
        chart,
        series: services.series,
        bars: services.bars,
        sym: () => services.chartState?.sym,
        dec: () => services.chartState?.map?.[services.chartState.sym]?.dec ?? 2,
        store: chart.TVDR?.storage
      } : null;
    },
    configurable: true
  });
  
  Object.defineProperty(window, 'MC', {
    get() { return services.multichart; },
    set(v) { services.multichart = v; notifyListeners('multichart'); },
    configurable: true
  });
  
  Object.defineProperty(window, 'DR', {
    get() { return services.drawingsController; },
    set(v) { services.drawingsController = v; notifyListeners('drawingsController'); },
    configurable: true
  });
  
  Object.defineProperty(window, 'DRX', {
    get() { return services.drawingsToolbar; },
    set(v) { services.drawingsToolbar = v; notifyListeners('drawingsToolbar'); },
    configurable: true
  });
  
  Object.defineProperty(window, 'PaneBridge', {
    get() { return services.paneBridge; },
    set(v) { services.paneBridge = v; notifyListeners('paneBridge'); },
    configurable: true
  });
  
  Object.defineProperty(window, 'MCP', {
    get() { return services.multiChartPane; },
    set(v) { services.multiChartPane = v; notifyListeners('multiChartPane'); },
    configurable: true
  });
  
  Object.defineProperty(window, 'isDrawingAlertable', {
    get() { return services.isDrawingAlertable; },
    set(v) { services.isDrawingAlertable = v; notifyListeners('isDrawingAlertable'); },
    configurable: true
  });
}
