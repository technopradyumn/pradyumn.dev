/* Shared accessibility helper (no dependencies), used by the loader gate, the menu, the Muses painting
   window and the projects story sheet.

   __a11y.isolate(...keep) makes everything on the page except the `keep` elements (and their ancestors)
   inert: not focusable, not clickable, hidden from screen readers. It returns a release() function.
   - It walks up from each kept element to <body> and marks every sibling along the way, so a dialog
     nested deep in a section still works.
   - Elements that were inert already (the closed menu, the lab card) are left alone, and release() only
     undoes what this call did.
   - A count per element means two overlapping overlays can't un-inert each other's background.
   Call release() BEFORE moving focus back to the opener: browsers refuse to focus an inert element. */
(() => {
  const counts = new WeakMap();   // element -> how many isolate() calls currently hold it inert

  function isolate(...keep) {
    keep = keep.filter(Boolean);
    const marked = [];
    const mark = (el) => {
      const n = counts.get(el) || 0;
      if (n === 0 && el.inert) return;          // inert for its own reasons: not ours to touch
      counts.set(el, n + 1);
      el.inert = true;
      marked.push(el);
    };
    const holdsKeep = (el) => keep.some((k) => el === k || el.contains(k));
    const seen = new Set();
    keep.forEach((k) => {
      for (let node = k; node && node !== document.body; node = node.parentElement) {
        const parent = node.parentElement;
        if (!parent || seen.has(parent)) continue;
        seen.add(parent);
        [...parent.children].forEach((sib) => {
          if (holdsKeep(sib) || /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/.test(sib.tagName)) return;
          mark(sib);
        });
      }
    });
    let released = false;
    return function release() {
      if (released) return;
      released = true;
      marked.forEach((el) => {
        const n = (counts.get(el) || 1) - 1;
        counts.set(el, n);
        if (n === 0) el.inert = false;
      });
    };
  }

  window.__a11y = { isolate };
})();
