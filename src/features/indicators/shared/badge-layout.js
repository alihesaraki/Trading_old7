// @ts-check
/** Position visible badges in-place, keeping the axis order even in short panes.
 * @param {{y: number}[]} items
 * @param {number} top
 * @param {number} bottom
 */
export function layoutBadges(items, top, bottom) {
    if (!items.length) return;
    items.sort((a, b) => a.y - b.y);
    const height = Math.max(0, bottom - top);
    const gap = Math.min(18, height / Math.max(1, items.length - 1));
    // Reserve space for all remaining badges instead of repeatedly shifting them back.
    let minimum = top;
    for (let i = 0; i < items.length; i++) {
        const maximum = bottom - gap * (items.length - i - 1);
        items[i].y = Math.max(minimum, Math.min(maximum, items[i].y));
        minimum = items[i].y + gap;
    }
}
