/* Loader (after Airtree's) — the screen starts green; as the page loads, the green shrinks into a wobbly
   liquid dot that settles between the words "Pradyumn" and "Dev". At 100 % the dot turns into a star and
   the visitor picks sound on or off (that click is what lets the browser play the site's sounds); then
   the star bursts into the hero's stars: they fly out from the centre on curved paths and land exactly
   on the hero's own stars, which take over (and keep twinkling) as the page shows.
   Progress is real: a target (how far loading has actually got: scripts 0.3, fonts 0.75, window load 1,
   with a 4 s safety net) and a value that chases it at a capped speed, so even an instant load takes
   ~1.7 s and the shrink can be seen. A repeat visit in the same tab (or ?quick) takes ~0.6 s.
   The blob is an SVG path: a circle pushed in and out at twelve points by slow, layered waves, joined
   with smooth curves. With reduced motion there's no loader at all.
   Events: "loader:reveal" as the burst starts (the hero intro plays behind it), "loader:done" when the
   page is clear; window.__sound + "sound:change" carry the sound choice. */
(() => {
  const loader = document.querySelector(".loader");
  if (!loader) return;
  const html = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // while the loader / gate is up, the page behind it is inert (no Tab, no clicks, hidden from screen
  // readers); freePage() gives it back (as soon as a choice is made, or at the end) and restores the
  // focus the visitor had before
  let releaseGate = null, prevFocus = null;
  const freePage = () => {
    if (!releaseGate) return;
    releaseGate(); releaseGate = null; window.__gateRelease = null;
    const back = prevFocus && prevFocus !== document.body && document.contains(prevFocus) ? prevFocus : null;
    if (back) back.focus({ preventScroll: true });
    // nothing to go back to: drop focus from the (leaving) gate button, so the next Tab starts at
    // the top of the page (the "Skip to work" link)
    else if (loader.contains(document.activeElement)) document.activeElement.blur();
  };
  const done = () => {
    freePage();
    loader.classList.add("is-done");
    document.body.classList.remove("is-loading");
    html.classList.remove("is-starring");
    window.dispatchEvent(new Event("loader:done"));
  };
  const announce = () => window.dispatchEvent(new Event("loader:reveal"));
  if (reduce) { announce(); done(); return; }
  // arriving from the projects page (pagetrans.js): the page transition is the intro this time, and the
  // visitor already chose sound on or off earlier in this visit, so that choice carries over
  if (window.__ptArrive) {
    let on = false;
    try { on = localStorage.getItem("site-sound") === "1" && sessionStorage.getItem("loader-seen") === "1"; } catch (e) {}
    window.__sound = on;
    announce(); done(); return;
  }
  html.classList.add("is-starring");                       // the hero's stars wait for the burst
  prevFocus = document.activeElement;
  releaseGate = window.__gateRelease = window.__a11y ? window.__a11y.isolate(loader) : null;

  const bg = loader.querySelector(".loader__bg");
  const blobSvg = loader.querySelector(".loader__blob");
  const blob = loader.querySelector(".loader__blob path");
  const words = loader.querySelector(".loader__words");
  const star = loader.querySelector(".loader__star");
  const countEl = loader.querySelector("[data-count]");
  const countWrap = loader.querySelector(".loader__count");
  const ask = loader.querySelector(".loader__enter");
  const DOT = 9;                                            // the settled dot's radius (px)

  let W = 0, H = 0, cx = 0, cy = 0, cover = 1;
  const size = () => {
    W = innerWidth; H = innerHeight; cx = W / 2; cy = H / 2; cover = Math.hypot(cx, cy) * 1.03;
    if (blobSvg) blobSvg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  };   // lock SVG user space to exact CSS px so dot/star/words share one center
  size();
  window.addEventListener("resize", size);

  /* ---------- the wobbly blob ---------- */
  const N = 12, seeds = Array.from({ length: N }, () => Math.random() * 10);
  function blobPath(R, t, wob) {
    const pts = [];
    for (let i = 0; i < N; i += 1) {
      const a = (i / N) * Math.PI * 2;
      const k = 1 + wob * (Math.sin(t * 1.7 + seeds[i]) * 0.6 + Math.sin(t * 2.9 + seeds[i] * 1.7) * 0.4);
      pts.push([cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k]);
    }
    // a smooth closed curve through the points (Catmull–Rom as cubic Béziers)
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < N; i += 1) {
      const p0 = pts[(i - 1 + N) % N], p1 = pts[i], p2 = pts[(i + 1) % N], p3 = pts[(i + 2) % N];
      d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return `${d}Z`;
  }
  let R = cover, settled = false;
  function render(v, t) {
    // the green zooms out with progress: a gentle start, quick through the middle, a long soft landing
    // on the dot (an in-out curve weighted to the end, like expo.inOut but softer)
    const e = v < 0.6 ? 0.5 * Math.pow(v / 0.6, 3) : 1 - 0.5 * Math.pow((1 - v) / 0.4, 2);   // (the halves meet at the same speed)
    R = DOT + (cover - DOT) * (1 - e);
    if (settled) R = DOT * (1 + Math.sin(t * 3.2) * 0.08);                 // the dot breathes
    blob.setAttribute("d", blobPath(R, t, R > 60 ? 0.05 : 0.09));
    // the words come in once the green has drawn back, and stay just clear of the dot
    words.style.opacity = Math.min(1, Math.max(0, (Math.min(W, H) * 0.42 - R) / (Math.min(W, H) * 0.22))).toFixed(3);
    words.style.setProperty("--gap", `${Math.max(2 * R + 22, 42).toFixed(1)}px`);
    const pct = Math.round(v * 100);
    countEl.textContent = pct;
    if (loader.getAttribute("role") === "progressbar") loader.setAttribute("aria-valuenow", String(pct));   // (not once it's the enter dialog)
  }

  /* ---------- progress: follows the real page load ---------- */
  let seen = false;
  try { seen = sessionStorage.getItem("loader-seen") === "1"; } catch (e) {}
  const quick = seen || new URLSearchParams(location.search).has("quick");
  const SPEED = quick ? 1.6 : 1.0;                         // progress per second, at most
  const state = { v: 0, target: quick ? 1 : 0.3 };         // 0.3 = the scripts have run
  const reach = (t) => { state.target = Math.max(state.target, t); };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => reach(0.75));
  if (document.readyState === "complete") reach(1);
  else window.addEventListener("load", () => reach(1), { once: true });
  setTimeout(() => reach(1), 3000);

  let last = performance.now(), t0 = last, finished = false, shown = 0;
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    state.v = Math.min(state.target, state.v + dt * SPEED);
    // what's drawn follows the real progress smoothly, so a pause in loading slows the zoom instead of
    // stopping it dead
    // (with a minimum pace, so it doesn't creep up on the end)
    const gap = state.v - shown;
    shown += Math.max(gap * (1 - Math.exp(-dt * (quick ? 14 : 10))), Math.min(gap, dt * (quick ? 1 : 0.55)));
    render(shown, (now - t0) / 1000);
    if (shown >= 1 && !finished) {
      finished = true;
      settled = true;
      try { sessionStorage.setItem("loader-seen", "1"); } catch (e) {}
      setTimeout(toStar, 160);
    }
    if (!loader.classList.contains("is-bursting")) requestAnimationFrame(tick);
  };
  render(0, 0);
  requestAnimationFrame(tick);

  /* ---------- the dot becomes a star, then the choice ---------- */
  function toStar() {
    countWrap.style.transition = "opacity .4s";
    countWrap.style.opacity = "0";
    const g = window.gsap;
    if (g) {
      g.to(blob, { scale: 0, svgOrigin: `${cx} ${cy}`, transformOrigin: "50% 50%", duration: 0.35, ease: "power2.in" });
      g.fromTo(star, { scale: 0, rotate: -120, transformOrigin: "50% 50%" }, { scale: 1, rotate: 0, duration: 0.55, ease: "back.out(2.2)", delay: 0.1, onComplete: askSound });
      g.to(star, { rotate: 45, scale: 0.8, duration: 1.4, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 0.9 });   // it twinkles while it waits
    } else { blob.style.display = "none"; star.style.transform = "none"; askSound(); }
  }
  function askSound() {
    if (!ask) { burst(); return; }
    loader.classList.add("is-asking");
    loader.style.animation = "none";                        // (loader.css's 10 s fallback stands down while it waits)
    document.body.style.animation = "none";
    loader.setAttribute("role", "dialog");                  // a progress bar can't hold buttons
    loader.setAttribute("aria-modal", "true");
    loader.setAttribute("aria-label", "Enter the site");
    ["aria-valuenow", "aria-valuemin", "aria-valuemax"].forEach((a) => loader.removeAttribute(a));   // (not allowed on a dialog)
    ask.hidden = false;
    const buttons = [...ask.querySelectorAll("button")];
    const without = buttons.find((b) => b.dataset.sound === "0") || buttons[0];
    // keyboard starts on "Enter without" (never a surprise sound); both buttons stay one Tab apart
    without.focus({ preventScroll: true });
    // the gate is modal: Tab / Shift+Tab wrap between its buttons, Escape = enter without sound
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); without.click(); return; }
      if (e.key !== "Tab") return;
      const i = buttons.indexOf(document.activeElement);
      e.preventDefault();
      buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKey);
    buttons.forEach((b) => b.addEventListener("click", () => {
      document.removeEventListener("keydown", onKey);
      const on = b.dataset.sound === "1";
      window.__sound = on;
      try { localStorage.setItem("site-sound", on ? "1" : "0"); } catch (e) {}
      window.dispatchEvent(new CustomEvent("sound:change", { detail: on }));
      buttons.forEach((x) => { x.disabled = true; });
      loader.classList.remove("is-asking");
      loader.removeAttribute("aria-modal");
      loader.inert = true;                                  // the gate is on its way out: the page is the keyboard's again
      freePage();
      burst();
    }, { once: true }));
  }

  /* ---------- the burst: the star becomes the hero's stars ---------- */
  function burst() {
    loader.classList.add("is-bursting");
    const g = window.gsap;
    const targets = [...document.querySelectorAll(".sparkle")].filter((el) => getComputedStyle(el).display !== "none");
    if (!g || !targets.length) { announce(); done(); return; }
    announce();
    g.killTweensOf(star);
    g.to([words, ask], { opacity: 0, y: 6, duration: 0.35, ease: "power2.in" });
    g.to(star, { scale: 1.6, opacity: 0, duration: 0.35, ease: "power2.out" });
    g.to(bg, { opacity: 0, duration: 0.9, delay: 0.2, ease: "power2.inOut" });
    const path = star.querySelector("path").getAttribute("d");
    const EASES = ["power2.out", "power3.out", "power4.out", "expo.out", "circ.out", "back.out(1.4)", "sine.out", "power2.inOut"];
    let left = targets.length;
    targets.forEach((el) => {
      const r = el.getBoundingClientRect();
      const tx = r.left + r.width / 2, ty = r.top + r.height / 2, s = r.width / 22;
      // a curved flight: out from the centre, bending to one side on the way
      // each star gets its own bend, spin, speed, start and easing, so the burst reads as random, not as a wave
      const bend = (Math.random() < 0.5 ? -1 : 1) * (0.1 + Math.random() * 0.4);
      const mx = (cx + tx) / 2 + (ty - cy) * bend, my = (cy + ty) / 2 - (tx - cx) * bend;
      const spin = (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 300);
      const fly = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      fly.setAttribute("viewBox", "0 0 24 24");
      fly.setAttribute("class", "loader__fly");
      fly.innerHTML = `<path d="${path}"/>`;
      loader.appendChild(fly);
      const o = { t: 0 };
      const place = () => {
        const u = o.t, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
        const x = a * cx + b * mx + c * tx, y = a * cy + b * my + c * ty;
        fly.style.transform = `translate(${(x - 11).toFixed(1)}px, ${(y - 11).toFixed(1)}px) scale(${(1 + (s - 1) * u).toFixed(3)}) rotate(${(u * spin).toFixed(0)}deg)`;
      };
      place();
      g.to(o, {
        t: 1, duration: 0.6 + Math.random() * 0.7, delay: Math.random() * 0.3, ease: EASES[(Math.random() * EASES.length) | 0], onUpdate: place,
        onComplete: () => { el.classList.add("is-lit"); fly.remove(); left -= 1; if (!left) setTimeout(done, 120); },
      });
    });
  }
})();
