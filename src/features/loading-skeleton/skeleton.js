/* The loading skeleton: what it looks like (as data), how it is built, and how it is removed. */
export const SKELETON_ID = 'skel';
const TOOLBAR_PILL_COUNT = 7;
/* Widths (percent) of the placeholder rows in the watchlist column; varied so the column reads as text. */
const WATCHLIST_ROW_WIDTHS = [90, 75, 85, 60, 80, 70, 88, 65, 78, 72];

const div = (documentRef, className, widthPercent) => {
    const element = documentRef.createElement('div');
    element.className = className;
    if (widthPercent !== undefined) element.style.width = `${widthPercent}%`; // CSSOM write: allowed under the page CSP, unlike an inline style attribute
    return element;
};
const repeat = (count, make) => Array.from({ length: count }, make);

/** Builds the skeleton element tree. It is hidden from assistive tech and never receives input. */
export function buildSkeleton(documentRef) {
    const root = div(documentRef, '');
    root.id = SKELETON_ID;
    root.setAttribute('aria-hidden', 'true');
    const toolbar = div(documentRef, 'sk-bar');
    toolbar.append(...repeat(TOOLBAR_PILL_COUNT, () => div(documentRef, 'sk-pill')));
    const main = div(documentRef, 'sk-main');
    main.append(toolbar, div(documentRef, 'sk-chart'));
    const side = div(documentRef, 'sk-side');
    side.append(...WATCHLIST_ROW_WIDTHS.map(width => div(documentRef, 'sk-row', width)));
    root.append(main, side);
    return root;
}

/** Shows the skeleton as the first child of <body>. Safe to call without a document or twice. */
export function showSkeleton(documentRef = globalThis.document) {
    if (!documentRef?.body || documentRef.getElementById(SKELETON_ID)) return;
    documentRef.body.prepend(buildSkeleton(documentRef));
}

/** Removes the skeleton. Safe to call many times and without a document. */
export function dropSkeleton(documentRef = globalThis.document) {
    documentRef?.getElementById(SKELETON_ID)?.remove();
}
