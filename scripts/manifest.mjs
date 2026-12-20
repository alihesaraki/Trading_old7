// JavaScript dependencies are resolved from the entry; CSS order controls the cascade.
export const bundles = {
    app: { entry: 'src/app/application.js', out: 'dist/app.js' },
    // Standalone: runs at the top of <body>, long before app.js is downloaded, so the placeholder paints immediately.
    skeleton: { entry: 'src/features/loading-skeleton/boot.js', out: 'dist/skeleton.js' },
    styles: {
        dir: 'src/', out: 'dist/style.css',
        files: [
            // Base: tokens, breakpoints, resets, typography
            'shared/styles/base/tokens.css',
            'shared/styles/base/breakpoints.css',
            'shared/styles/base/reset.css',
            'features/loading-skeleton/styles/skeleton.css',
            
            // Layout: page structure, shells, containers
            'features/app-shell/styles/topbar.css',
            'features/chart/styles/chart.css',
            'features/watchlist/styles/watchlist.css',
            'features/app-shell/styles/responsive.css',
            'features/app-shell/styles/mobile.css',
            
            // Components: reusable UI elements
            'shared/styles/components/menus.css',
            'shared/styles/components/forms.css',
            'shared/styles/components/number-input.css',
            'shared/styles/components/confirm.css',
            'shared/styles/components/settings-tabs.css',
            'shared/styles/components/design-system.css',

            // Desktop shell (header / 5-80-15 body / footer): after design-system.css, which also sets --dtb for this range
            'features/app-shell/styles/shell.css',
            // Watchlist flags: after shell.css, whose #hd #flt rules they refine
            'features/watchlist/styles/flags.css',
            
            // Features: feature-specific styles
            'features/chart/styles/chart-settings.css',
            'features/drawings/styles/drawings.css',
            'features/replay/styles/replay.css',
            'features/alerts/styles/alerts.css',
            'features/multichart/styles/multichart.css',

            // One colour picker popover shared by every colour chip
            'shared/styles/components/color-picker.css',

            // One settings window shared by indicators, drawing tools and chart settings: loaded last so its tokens are the single source
            'shared/styles/components/settings-window.css',

            // Create-alert dialog: only what the shared .sw window does not already provide
            'features/alerts/styles/alert-dialog.css',

            // Phone overlays (drawing toolbar, legend, alerts, replay bar): the single phone source for these, so it loads last
            'features/app-shell/styles/phone-overlays.css',
        ],
    },
};
