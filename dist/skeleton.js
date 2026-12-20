"use strict";
(() => {
  // src/features/loading-skeleton/skeleton.js
  var SKELETON_ID = "skel";
  var TOOLBAR_PILL_COUNT = 7;
  var WATCHLIST_ROW_WIDTHS = [90, 75, 85, 60, 80, 70, 88, 65, 78, 72];
  var div = (documentRef, className, widthPercent) => {
    const element = documentRef.createElement("div");
    element.className = className;
    if (widthPercent !== void 0) element.style.width = `${widthPercent}%`;
    return element;
  };
  var repeat = (count, make) => Array.from({ length: count }, make);
  function buildSkeleton(documentRef) {
    const root = div(documentRef, "");
    root.id = SKELETON_ID;
    root.setAttribute("aria-hidden", "true");
    const toolbar = div(documentRef, "sk-bar");
    toolbar.append(...repeat(TOOLBAR_PILL_COUNT, () => div(documentRef, "sk-pill")));
    const main = div(documentRef, "sk-main");
    main.append(toolbar, div(documentRef, "sk-chart"));
    const side = div(documentRef, "sk-side");
    side.append(...WATCHLIST_ROW_WIDTHS.map((width) => div(documentRef, "sk-row", width)));
    root.append(main, side);
    return root;
  }
  function showSkeleton(documentRef = globalThis.document) {
    if (!documentRef?.body || documentRef.getElementById(SKELETON_ID)) return;
    documentRef.body.prepend(buildSkeleton(documentRef));
  }

  // src/features/loading-skeleton/boot.js
  showSkeleton();
})();
