// Runs before the chart starts. Only the CSS side lives here: the application parses ?pane= itself (PANE in core/bootstrap.js),
// so nothing is published as a global.
(() => {
    const isPane = /[?&]pane=[1-3](?:&|$)/.test(location.search);
    if (!isPane) return;
    document.documentElement.classList.add('pane');
    /* Panes take their layout from the iframe (container queries), never from device/phone media queries. All styles live inside
       @layer blocks, so the media rules are nested one level down: walk into every grouping rule, not just the top level. */
    const isDeviceQuery = text => /max-(width|height)|pointer:\s*coarse|orientation/.test(text);
    const purge = container => {
        const rules = container.cssRules;
        for (let i = rules.length - 1; i >= 0; i--) {
            const rule = rules[i];
            if (rule.type === CSSRule.MEDIA_RULE) {
                if (isDeviceQuery(rule.media.mediaText)) { container.deleteRule(i); continue; }
                if (/min-width:\s*821px/.test(rule.media.mediaText)) rule.media.mediaText = 'all';
            }
            if (rule.cssRules) purge(rule);
        }
    };
    for (const sheet of document.styleSheets) {
        try { purge(sheet); } catch { /* A cross-origin stylesheet may not expose its rules. */ }
    }
})();
