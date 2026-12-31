/* Page transition between the home page and the projects page (after lxlcreative.co.uk's).
   Leaving: a thick ribbon of colour sweeps in from the bottom left, curls into a loop and winds back
   and forth until the screen is one solid colour; then the browser goes to the other page.
   Arriving: the page starts under that colour (the inline snippet in <head> paints it before anything
   else), and the ribbon pulls away along the same path, its tail chasing its head.
   Only links between the two pages use it (same tab, no modifier keys); everything else is untouched.
   With reduced motion it does nothing. */
(() => {
  const html = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const GREEN = "#3ed39a";
  let svg = null, path = null, L = 0, wide = 0;

  const pageOf = (p) => (/\/(index\.html)?$/.test(p) ? "home" : /\/projects(\.html|\/[\w-]+(\.html)?)?\/?$/.test(p) ? "projects" : null);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function build(color) {
    if (!svg) {
      svg = document.createElementNS(NS, "svg");
      svg.setAttribute("aria-hidden", "true");
      Object.assign(svg.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", zIndex: "2147483646", pointerEvents: "none", overflow: "visible" });
      path = document.createElementNS(NS, "path");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      svg.appendChild(path);
      document.body.appendChild(svg);
    }
    const W = window.innerWidth, H = window.innerHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const P = (x, y) => `${(x * W).toFixed(1)} ${(y * H).toFixed(1)}`;
    // in from the bottom left, a loop, a curl over the top, then three passes (top, middle, bottom)
    // that are each wider than a third of the screen, so the end of the stroke covers everything
    path.setAttribute("d", [
      `M ${P(-0.2, 1.2)}`,
      `C ${P(0.05, 0.8)} ${P(0.32, 1)} ${P(0.33, 0.64)}`,
      `C ${P(0.34, 0.3)} ${P(0.04, 0.26)} ${P(0.08, 0.52)}`,
      `C ${P(0.12, 0.82)} ${P(0.55, 0.86)} ${P(0.68, 0.55)}`,
      `C ${P(0.8, 0.26)} ${P(0.62, 0.02)} ${P(0.4, 0.12)}`,
      `C ${P(0.18, 0.22)} ${P(-0.1, 0.1)} ${P(-0.15, 0.12)}`,
      `C ${P(0.3, 0.12)} ${P(0.8, 0.1)} ${P(1.2, 0.14)}`,
      `C ${P(1.3, 0.3)} ${P(1.3, 0.5)} ${P(1.1, 0.5)}`,
      `C ${P(0.7, 0.5)} ${P(0.3, 0.5)} ${P(-0.15, 0.5)}`,
      `C ${P(-0.3, 0.6)} ${P(-0.3, 0.86)} ${P(-0.1, 0.86)}`,
      `C ${P(0.3, 0.86)} ${P(0.8, 0.86)} ${P(1.25, 0.88)}`,
    ].join(" "));
    path.setAttribute("stroke", color);
    wide = Math.max(H * 0.46, W * 0.2);
    L = path.getTotalLength();
    path.style.strokeDasharray = `${L} ${L}`;
    path.style.strokeDashoffset = String(L);                    // starts hidden
  }

  // "in": the ribbon draws itself (and thickens) until it covers the screen
  // "out": its tail follows the head off the end (and it thins), uncovering the page
  function run(dir, ms, done) {
    const thin = wide * 0.42, t0 = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms), e = ease(t);
      if (dir === "in") {
        path.style.strokeDashoffset = L * (1 - e);
        path.setAttribute("stroke-width", thin + (wide - thin) * Math.min(1, e * 1.4));
      } else {
        path.style.strokeDashoffset = -L * e;
        path.setAttribute("stroke-width", wide - (wide - thin) * Math.max(0, (e - 0.3) / 0.7));
      }
      if (t < 1) requestAnimationFrame(step); else if (done) done();
    };
    requestAnimationFrame(step);
  }

  const cover = (color) => { build(color); path.style.strokeDashoffset = "0"; path.setAttribute("stroke-width", wide); };
  const clear = () => { if (svg) { svg.remove(); svg = null; path = null; } html.classList.remove("pt-in"); };

  /* ---------- arriving ---------- */
  if (html.classList.contains("pt-in")) {
    const color = getComputedStyle(html).getPropertyValue("--pt").trim() || GREEN;
    try { sessionStorage.removeItem("pt"); } catch (e) {}
    if (reduce) clear();
    else {
      cover(color);
      html.classList.remove("pt-in");                          // the ribbon now holds the cover
      let started = false;
      const start = () => { if (started) return; started = true; setTimeout(() => run("out", 950, clear), 90); };
      (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
      setTimeout(start, 900);                                    // don't wait on slow fonts
    }
  }
  // back / forward from the browser's page cache: the page may still be covered from leaving it
  window.addEventListener("pageshow", (e) => { if (e.persisted) clear(); });

  /* ---------- leaving ---------- */
  let leaving = false;
  document.addEventListener("click", (e) => {
    if (reduce || leaving || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    const from = pageOf(location.pathname), to = pageOf(url.pathname);
    if (!from || !to || from === to) return;
    e.preventDefault();
    leaving = true;
    // to the projects: the site's green · back home: the colour of the project on screen
    const color = to === "projects" ? GREEN : getComputedStyle(html).getPropertyValue("--green").trim() || "#111312";
    try { sessionStorage.setItem("pt", color); } catch (err) {}
    build(color);
    run("in", 850, () => { location.href = url.href; setTimeout(() => { leaving = false; }, 3000); });
  });
})();
