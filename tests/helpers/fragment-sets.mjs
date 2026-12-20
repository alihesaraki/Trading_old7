/* Fragment lists shared by several test files. Paths are relative to the bundle directory, as in scripts/manifest.mjs. */

/** Everything needed to have the real drawing-tool registry (TOOLS / TOOL_MAP / GROUPS) available. */
export const DRAWING_REGISTRY_FILES = [
  'features/drawings/core/types.js', 'features/drawings/core/math.js', 'features/drawings/core/tool-common.js', 'features/drawings/core/finance.js',
  'features/drawings/tools/lines.js', 'features/drawings/tools/fib.js', 'features/drawings/tools/shapes.js', 'features/drawings/tools/annotations.js', 'features/drawings/tools/position.js', 'features/drawings/tools/measure.js', 'features/drawings/tools/volume-profile.js',
  'features/drawings/runtime/registry.js',
];

/** Shared factory + the RSI maths it smooths with + exactly one concrete module ('sma' | 'ema' | 'smma'). */
export const movingAverageFiles = (moduleName) => [
  'features/indicators/core/kit.js', 'features/indicators/shared/ma-base.js', 'features/indicators/shared/rsi-core.js', `features/indicators/modules/${moduleName}.js`,
];

/** Globals the moving-average code reads at call time (timeframe grid and the symbol table used by value formatting). */
export const movingAverageGlobals = () => ({ tf: '1h', TFMS: { '1h': 3_600_000 }, map: {}, sym: 'TESTUSDT' });
