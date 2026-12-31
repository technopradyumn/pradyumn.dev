/* Ink text reveal — inspired by bleibtgleich.dev. Each text block is split into lines; every line
   gets an SVG "goo" filter (heavy gaussian blur + an alpha threshold). As it scrolls into view the
   blur sharpens back to zero, so the words bleed in like ink blobs and settle into crisp type.
   Elements that contain other markup are revealed as one block instead of line by line. */
(() => {
  if (!window.gsap) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const TARGETS = [
    ".hero__lead", ".hero__sub", ".hero__meta",
    ".jungle__title", ".jungle__mark-name",
    ".me__eyebrow", ".me__meta", ".me__copy", ".me__caption", ".me__facts li",
    ".lab__title", ".lab__callout", ".lab__box", ".lab__threads-title", ".lab__about-body",
    ".why__title", ".why__copy",
    ".stack__eyebrow", ".stack__title",
    ".svc__title", ".svc__lead",
    ".foot__line", ".foot__caption", ".foot__mail",
  ];
  const DUR = 1.5;           // seconds for a line to settle
  const STAGGER = 0.09;      // between lines
  const AMP = 20, OFF = -8;  // alpha threshold while inked (a' = AMP·a + OFF)
  const SVGNS = "http://www.w3.org/2000/svg";

  const defs = document.createElementNS(SVGNS, "svg");
  defs.setAttribute("aria-hidden", "true");
  defs.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  document.body.prepend(defs);
  const matrix = (a, o) => `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${a} ${o}`;

  let uid = 0;
  function addFilter(el, blur) {
    const id = `ink-${uid += 1}`;
    const f = document.createElementNS(SVGNS, "filter");
    f.setAttribute("id", id);
    for (const [k, v] of [["x", "-20%"], ["y", "-40%"], ["width", "140%"], ["height", "180%"], ["color-interpolation-filters", "sRGB"]]) f.setAttribute(k, v);
    f.innerHTML = `<feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/><feColorMatrix in="b" mode="matrix" values="${matrix(AMP, OFF)}"/>`;
    defs.appendChild(f);
    el.style.filter = `url(#${id})`;
    return { f, blurEl: f.firstElementChild, cm: f.lastElementChild, blur };
  }

  // split plain-text elements into line spans (measured from where words actually wrap)
  function splitLines(el) {
    if ([...el.childNodes].some((n) => n.nodeType === 1 && n.tagName !== "BR")) return null;
    const original = el.innerHTML;
    // words, with hyphenated words split after each hyphen (the browser may wrap there: "micro-|interactions")
    const words = el.textContent.trim().split(/\s+/).map((w) => w.split(/(?<=-)(?=\S)/));
    el.innerHTML = words.map((w) => w.map((p) => `<span class="ink-w">${p}</span>`).join("")).join(" ");   // plain inline: wraps exactly like the text
    const lines = [];
    let top = null;
    for (const w of el.querySelectorAll(".ink-w")) {
      const glued = w.previousSibling?.nodeType === 1;   // no space before it: the rest of a hyphenated word
      if (top === null || Math.abs(w.offsetTop - top) > 2) { lines.push(""); top = w.offsetTop; }
      else if (!glued) lines[lines.length - 1] += " ";
      lines[lines.length - 1] += w.textContent;
    }
    // (only the first line keeps the paragraph's text-indent: each line is its own block, and would inherit it)
    el.innerHTML = lines.map((l, i) => `<span class="ink-l" style="display:block;white-space:nowrap${i ? ";text-indent:0" : ""}">${l}</span>`).join("");
    const spans = [...el.querySelectorAll(".ink-l")];
    // only undo the split if nothing else rewrote the element meanwhile (e.g. lab.js filling its callouts).
    // (Checked by node, not by innerHTML: setting style.filter re-serialises the spans' style attributes.)
    const intact = () => el.childNodes.length === spans.length && spans.every((s) => s.parentNode === el);
    return { lines: spans, restore: () => { if (intact()) el.innerHTML = original; } };
  }

  function prepare(el) {
    if (el.dataset.ink) return el._ink;
    el.dataset.ink = "1";
    const size = parseFloat(getComputedStyle(el).fontSize) || 16;
    const blur = Math.min(40, Math.max(6, size * 0.45));
    const split = splitLines(el);
    const parts = (split ? split.lines : [el]).map((p) => ({ el: p, ...addFilter(p, blur) }));
    el._ink = { parts, split, played: false };
    return el._ink;
  }

  // Hidden until revealed: nothing is split or filtered up front, so page load stays cheap.
  // [data-ink-hidden] is filter: opacity(0) (style.css): invisible, but unlike visibility: hidden the
  // text stays readable to screen readers, and unlike opacity it doesn't fight the hero intro's tweens.
  function hide(el) {
    el.dataset.inkHidden = "1";
  }

  function reveal(el, delay = 0) {
    // low tier (index.html): a cheap top-down wipe instead of per-line blur filters
    if (window.__PERF?.level === 0) {
      delete el.dataset.inkHidden;
      return gsap.fromTo(el, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9, delay, ease: "power3.out", clearProps: "clipPath" });
    }
    const ink = prepare(el);                 // split + filters are created now, at full blur,
    delete el.dataset.inkHidden;             // then the element is shown in the same frame
    ink.played = true;
    const tl = gsap.timeline({ delay });
    ink.parts.forEach((p, i) => {
      const at = i * STAGGER;
      const s = { b: p.blur }, a = { amp: AMP, off: OFF };
      tl.to(s, { b: 0, duration: DUR, ease: "power3.out", onUpdate: () => p.blurEl.setAttribute("stdDeviation", s.b.toFixed(2)) }, at);
      tl.to(a, {
        amp: 1, off: 0, duration: DUR * 0.4, ease: "none",
        onUpdate: () => p.cm.setAttribute("values", matrix(a.amp.toFixed(3), a.off.toFixed(3))),
      }, at + DUR * 0.55);
    });
    tl.add(() => {
      // drop the filters (and line wrappers) once settled so text stays crisp and reflows freely
      ink.parts.forEach((p) => { p.el.style.filter = ""; p.f.remove(); });
      if (ink.split) ink.split.restore();
      delete el.dataset.ink;
      el._ink = null;
    });
    return tl;
  }

  /* ---------- wire it up ---------- */
  // Reveal when an element comes into view. An IntersectionObserver reads live positions, so it stays
  // correct even if the layout shifts after load (late-built sections, fonts swapping in, resizes).
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      reveal(e.target, 0.05);
    });
  }, { rootMargin: "0px 0px -12% 0px" });

  const start = () => {
    const els = TARGETS.flatMap((s) => [...document.querySelectorAll(s)]);
    els.forEach((el) => {
      const step = el.closest(".why__step");
      hide(el);
      if (step) return;                       // handled by the step switcher below
      const inHero = el.closest(".hero");
      if (inHero) {
        let went = false;
        const go = () => { if (!went) { went = true; reveal(el, 1.2 + els.filter((e) => e.closest(".hero")).indexOf(el) * 0.15); } };
        const ld = document.querySelector(".loader");
        // (with the loader's burst, as the hero is uncovered; loader:done too, in case it's skipped)
        if (ld && !ld.classList.contains("is-done")) ["loader:reveal", "loader:done"].forEach((ev) => window.addEventListener(ev, go, { once: true }));
        else go();
        return;
      }
      io.observe(el);
    });

    // "Why me": the active step's number, headline + copy ink in — each time a step becomes active, and
    // the first time only once the section can actually be seen: it waits pinned under the lab, whose
    // ending washes away over it (lab.js sends "labreveal", 0 → 1). Until that ink has mostly cleared
    // the text stays hidden; scroll back up under the lab and it hides again, to ink in once more.
    // (Without the lab's ending — no WebGL, or the lab off screen, e.g. after the menu link — it's
    // simply visible.)
    const lab = document.querySelector(".lab");
    const steps = [...document.querySelectorAll(".why__step")];
    const parts = (step) => step.querySelectorAll(".why__num, .why__title, .why__copy");
    let labOnScreen = false, cleared = 0, shown = false;
    const uncovered = () => !lab?.classList.contains("has-finale") || !labOnScreen || cleared >= 0.45;
    const run = (step) => parts(step).forEach((el, i) => { hide(el); reveal(el, 0.08 + i * 0.12); });
    const sync = () => {
      const step = steps.find((s) => s.classList.contains("is-on"));
      if (!step) return;
      const open = uncovered();
      if (open && !shown) { shown = true; run(step); }
      else if (!open && shown) { shown = false; parts(step).forEach(hide); }
    };
    steps.forEach((step) => {
      parts(step).forEach(hide);
      new MutationObserver(() => {
        if (!step.classList.contains("is-on")) return;
        if (uncovered()) { shown = true; run(step); } else { shown = false; parts(step).forEach(hide); }
      }).observe(step, { attributes: true, attributeFilter: ["class"] });
    });
    window.addEventListener("labreveal", (e) => { cleared = e.detail; sync(); });
    if (lab) new IntersectionObserver(([e]) => { labOnScreen = e.isIntersecting; sync(); }).observe(lab);
    sync();

  };

  // wait for the new fonts so lines are measured with the real typeface
  (document.fonts?.ready || Promise.resolve()).then(start);
})();
