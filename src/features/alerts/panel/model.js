// Panel data transformations. No DOM, application singleton or persistence access.
export function watchlistPanelRows(pending) {
    const groups = new Map();
    const rows = [];
    for (const alert of pending) {
        if (!alert.watchlistId) {
            rows.push(alert);
            continue;
        }
        let group = groups.get(alert.watchlistId);
        if (!group) {
            group = { ...alert, s: 'Entire watchlist', members: [], paused: true };
            groups.set(alert.watchlistId, group);
            rows.push(group);
        }
        group.members.push(alert);
        group.paused &&= Boolean(alert.paused);
        group.lastTriggered = Math.max(group.lastTriggered || 0, alert.lastTriggered || 0);
    }
    return rows;
}

export function groupBySymbol(rows) {
    const groups = new Map();
    for (const row of rows) {
        if (!groups.has(row.s)) groups.set(row.s, []);
        groups.get(row.s).push(row);
    }
    return [...groups.keys()].sort().map(symbol => [symbol, groups.get(symbol)]);
}

const PAGE_SIZE = 50;
export function panelPage(rows, offset) {
    const last = Math.floor(Math.max(0, rows.length - 1) / PAGE_SIZE) * PAGE_SIZE;
    const start = Math.max(0, Math.min(last, offset));
    return { start, size: PAGE_SIZE, visible: rows.slice(start, start + PAGE_SIZE) };
}
