/* Projects page.
   1. Stacking cards (after ethiack.com's SEE / TEST / ACT): one sticky card per project; each header
      lands just under the one before, so the headers pile up into an index as you scroll. The card on
      top is "active": its screenshot resolves from big pixels into the sharp image.
   2. The story window: click a card and a panel slides up from the bottom with the story, the
      problem, the fix, the stack and the live link. Esc / ✕ / the backdrop / browser Back close it,
      and every project has its own address (projects.html#slug). */
(() => {
  const data = window.PROJECTS || [];
  const stack = document.querySelector("[data-stack]");
  if (!stack) return;
  if (!data.length) {
    // the project list didn't load (blocked / network error): say so instead of showing an empty page
    stack.innerHTML = '<p class="stack__fail">The project list didn\'t load. <a href="">Try again</a> or <a href="/#reel">see the projects on the home page</a>.</p>';
    document.querySelectorAll("[data-count]").forEach((el) => { el.closest(".eyebrow")?.replaceChildren("Selected work"); });
    return;
  }
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("pg-js");   // the curtain below takes over the page colour

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const host = (url) => { try { return new URL(url).host.replace(/^www\./, ""); } catch (e) { return url; } };
  const num = (i) => String(i + 1).padStart(2, "0");
  const img = (p, size = "") => `/assets/projects/${p.slug}${size}.webp`;   // (root-absolute: also used from /projects/<slug>)
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  /* the nav's liquid shapes: a copy of the row (same sizes), drawn only as dark pills, behind the goo filter */
  const gooNav = document.querySelector("[data-goo-nav]");
  if (gooNav) {
    const row = gooNav.querySelector(".top__row"), goo = gooNav.querySelector(".top__goo");
    goo.innerHTML = row.innerHTML.replace(/\s(id|aria-[a-z]+)="[^"]*"/g, "");
    goo.querySelectorAll("a, nav").forEach((el) => { const d = document.createElement("div"); d.className = el.className; d.innerHTML = el.innerHTML; el.replaceWith(d); });
    // the links left inside the copy keep their href (an <a> without one is an uncrawlable link), but the
    // copy is inert: never focused, never clicked, and already hidden from screen readers (aria-hidden)
    goo.querySelectorAll("a").forEach((a) => a.setAttribute("tabindex", "-1"));
    goo.inert = true;
  }

  // the white pill behind the hovered nav link: it slides from link to link, and fades out on leaving
  const navIn = document.querySelector(".top__row .top__links .top__in");
  if (navIn) {
    const hl = navIn.querySelector(".top__hl");
    const links = [...navIn.querySelectorAll("a")];
    const go = (a) => {
      links.forEach((l) => l.classList.toggle("is-hl", l === a));
      if (!a) { hl.classList.remove("is-on"); return; }
      const first = !hl.classList.contains("is-on");
      if (first) hl.style.transition = "opacity .25s, transform .35s cubic-bezier(.16, 1, .3, 1)";   // appear in place, no slide
      hl.style.left = `${a.offsetLeft}px`;
      hl.style.width = `${a.offsetWidth}px`;
      if (first) { void hl.offsetWidth; hl.style.transition = ""; }
      hl.classList.add("is-on");
    };
    links.forEach((a) => { a.addEventListener("pointerenter", () => go(a)); a.addEventListener("focus", () => go(a)); a.addEventListener("blur", () => go(null)); });
    navIn.addEventListener("pointerleave", () => go(null));
  }

  document.querySelectorAll("[data-count]").forEach((el) => { el.textContent = data.length; });
  document.querySelectorAll("span[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });
  document.documentElement.style.setProperty("--n", data.length);

  // one small icon per project (instead of numbers), drawn in that project's own colour
  const ICONS = {
    bloomi: '<path d="M12 21s-6.5-4.3-8.5-8.2C2 9.7 3.8 6 7.4 6c2 0 3.6 1.1 4.6 2.7C13 7.1 14.6 6 16.6 6 20.2 6 22 9.7 20.5 12.8 18.5 16.7 12 21 12 21z"/>',
    "lume-video-backend": '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m10 9.5 5 2.5-5 2.5z"/>',
    "resume-iq": '<path d="M6 3.5h9l4 4V20.5H6z"/><path d="M14 3.5v4h4M9 12h6M9 15.5h4"/>',
    copyclip: '<rect x="7" y="4" width="10" height="3.5" rx="1.2"/><path d="M7 6H5.5A1.5 1.5 0 0 0 4 7.5V20a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 20V7.5A1.5 1.5 0 0 0 18.5 6H17"/>',
    "kalaframe-studio": '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/><path d="m7 15 3-3 2 2 3-3 2 2"/>',
    "adisakti-roadlines": '<path d="M3 16h12V7H3zM15 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
    "agentic-ai-platform": '<circle cx="12" cy="12" r="2.5"/><circle cx="5" cy="6" r="1.8"/><circle cx="19" cy="7" r="1.8"/><circle cx="7" cy="19" r="1.8"/><path d="M6.4 7.2 10 10.4M17.4 7.9 14.2 10.7M8 17.4l2.6-3.2"/>',
    "aitoxr-mobile-app": '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18h3"/>',
    "ev-station-map": '<path d="M13 2 4.5 13H11l-1 9 8.5-11H13z"/>',
  };
  const icon = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[p.slug] || '<path d="M12 3c.5 6 3.5 8.5 9 9-5.5.5-8.5 3-9 9-.5-6-3.5-8.5-9-9 5.5-.5 8.5-3 9-9z"/>'}</svg>`;

  /* ---------- 1. the cards ---------- */
  stack.innerHTML = data.map((p, i) => `
    <article class="pcard" id="${esc(p.slug)}" style="--i:${i}" data-i="${i}">
      <h2 class="pcard__h"><button type="button" class="pcard__head" data-open="${i}" aria-haspopup="dialog">
        <span class="pcard__icon" aria-hidden="true">${icon(p)}</span>
        <span class="pcard__title">${esc(p.title)}<span class="vh">, </span></span>
        <span class="pcard__kind">${esc(p.kind)}</span>
        <span class="vh"> — read the story</span>
        <span class="pcard__arrow" aria-hidden="true">${arrow}</span>
      </button></h2>
      <div class="pcard__body">
        <div class="pcard__text">
          <p class="pcard__summary">${esc(p.summary)}</p>
          <dl class="pcard__rows">
            <div class="pcard__row"><dt>Role</dt><dd>${esc(p.role)}</dd></div>
            <div class="pcard__row"><dt>Built with</dt><dd>${esc((p.stack || []).slice(0, 5).join(" · "))}</dd></div>
          </dl>
          <div class="pcard__actions">
            <button type="button" class="btn btn--main" data-open="${i}" aria-haspopup="dialog">Read the story ↑</button>
            <a class="btn btn--ghost" href="${esc(p.live)}" target="_blank" rel="noopener">${p.slug === "bloomi" ? "Google Play ↗" : "Live site ↗"}</a>
          </div>
        </div>
        <div class="pcard__fx" aria-hidden="true"><canvas></canvas></div>
      </div>
    </article>`).join("");

  const cards = [...stack.querySelectorAll(".pcard")];

  // a click anywhere on a card opens its story (links inside it still go where they point)
  stack.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    const card = e.target.closest(".pcard");
    if (card) open(+card.dataset.i);
  });

  /* ---------- the preview (pixfield.js, after ethiack.com's service cards) ----------
     Each card body is one pixel field: dim accent rings in big square cells as the background,
     with the screenshot on the right. When a card comes to the top, the rings sweep in first and
     the screenshot shows up in pixels, cell by cell. Hovering sends a bright band of cells out from
     the pointer, the rings follow it, and the image breaks into blocks under it. Only the card on
     top animates; a card that leaves the top freezes as it is. */
  const sheetIsHidden = () => !document.querySelector("[data-sheet]") || document.querySelector("[data-sheet]").hidden;
  const narrow = () => window.matchMedia("(max-width: 760px)").matches;
  // tablets (761–1100px): the screenshot starts further right, or the summary (48% of the card) runs into it
  const mid = () => window.matchMedia("(max-width: 1100px)").matches;
  // portrait card bodies (tablets held upright, e.g. 820×1180): a landscape screenshot cover-cropped into the
  // tall right-hand column lost both its sides, so it goes full width under the text instead, as on phones
  const cardArea = (W, H) => (narrow()
    ? { x: 0, y: H * 0.46, w: W, h: H * 0.54, fade: "top", alpha: 0.55 }
    : W / H < 1.1
      ? { x: 0, y: H * 0.42, w: W, h: H * 0.58, fade: "top", alpha: 1 }
      : { x: W * (mid() ? 0.46 : 0.38), y: 0, w: W * (mid() ? 0.54 : 0.62), h: H, fade: "left", alpha: 1 });
  let fx = [];
  function makeFx() {
    fx = cards.map((card, i) => {
      const body = card.querySelector(".pcard__body"), canvas = body.querySelector(".pcard__fx canvas");
      const f = PixelField.create(canvas, { src: img(data[i]), accent: pals[i].accent.map(Math.round), area: cardArea, cell: () => (narrow() ? 16 : 22), rest: 0.42 });
      const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      body.addEventListener("pointermove", (e) => { if (card.classList.contains("is-active") && e.pointerType !== "touch") f.point(...at(e)); });
      body.addEventListener("pointerleave", () => f.point(null));
      return f;
    });
  }
  function activate(i, on) {
    const f = fx[i];
    if (!f) return;
    if (!on) { f.point(null); f.stop(); return; }                 // freeze (no snap while it slides away)
    if (sheetIsHidden()) f.run();
    if (!f.show) f.reveal();                                      // first time up (or back from below): show up in pixels
  }
  const resumeCard = () => { if (active >= 0 && fx[active]) fx[active].run(); };

  /* ---------- the stack: only the last few headers stay on screen ----------
     Every card sticks just under the one before. Once more than VISIBLE are stacked, the whole stack
     slides up by one header per card (in step with the scroll), so the oldest headers move away
     under the glass bar and the open card always has room. */
  const VISIBLE = 1;
  let active = -1, T = 0, HH = 0, BB = 0, stackTop = 0, maxShift = 0, shownShift = -1;
  function measure() {
    const c0 = cards[0];
    T = parseFloat(getComputedStyle(c0).top) || 0;
    HH = c0.querySelector(".pcard__head").offsetHeight;
    BB = c0.querySelector(".pcard__body").offsetHeight;
    let top = 0;
    for (let el = stack; el; el = el.offsetParent) top += el.offsetTop;   // (offsetTop ignores the transform)
    stackTop = top;
    maxShift = Math.max(0, data.length - VISIBLE) * HH;
    stack.style.marginBottom = `${-maxShift}px`;        // the footer follows the stack's end once it has slid up
    shownShift = -1;
  }
  /* ---------- the page takes on the open project's colours ----------
     Each project has a palette (projects-data.js, picked from its screenshot); every card is filled
     with its own solid colour. As the next card rises into place, the page's background and accent
     blend smoothly into the next project's, in step with the scroll. Above the cards the page keeps
     the homepage's off-white, so the page opens in the same light as the portfolio and dims into the
     first project's colour as its card rises (one deliberate transition, not a different site). */
  const hex = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const css = (c) => `rgb(${c.map((v) => Math.round(v)).join(", ")})`;
  const toPal = (t) => {
    const p = { accent: hex(t.accent), ink: hex(t.ink), bg: hex(t.bg), card: hex(t.card) };
    p.sheet = mixc(p.bg, p.card, 0.5);
    return p;
  };
  const BASE = toPal({ accent: "#3ed39a", ink: "#9ff5c9", bg: "#f1f3f2", card: "#111816" });
  const pals = data.map((p) => (p.theme ? toPal(p.theme) : BASE));
  cards.forEach((c, i) => { c.style.setProperty("--own", css(pals[i].card)); c.style.setProperty("--own-accent", css(pals[i].accent)); });
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const applyPal = (el, p) => {
    el.style.setProperty("--green", css(p.accent));
    el.style.setProperty("--green-ink", css(p.ink));
    el.style.setProperty("--bg", css(p.bg));
    el.style.setProperty("--card", css(p.card));
    el.style.setProperty("--sheet", css(p.sheet));
  };
  // the page colour: one solid layer behind everything
  const curtain = document.createElement("div");
  curtain.className = "curtain";
  curtain.setAttribute("aria-hidden", "true");
  curtain.innerHTML = '<div class="curtain__base"></div>';
  document.body.prepend(curtain);
  const cBase = curtain.children[0];
  const palAt = (k) => (k < 0 ? BASE : pals[Math.min(k, pals.length - 1)]);
  let shownTint = null;
  const introEl = document.querySelector(".intro");
  const ease = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  function tint(a) {
    // a = which card is on top, as a float. The colours blend smoothly from one project to the next
    // during the second half of each step, while the next card rises into place.
    const k = Math.floor(a), from = palAt(k), to = palAt(k + 1);
    let t = from === to ? 0 : ease((a - k - 0.45) / 0.55);
    // leaving the off-white intro: only dim once it has actually scrolled away (on tall screens the
    // first card is already on screen at the top of the page)
    if (k < 0 && introEl) t = Math.min(t, ease(window.scrollY / (introEl.offsetHeight * 0.9)));
    const key = `${k}:${t.toFixed(3)}`;
    if (key === shownTint) return;
    shownTint = key;
    const p = {};
    for (const n of ["accent", "ink", "bg", "card", "sheet"]) p[n] = mixc(from[n], to[n], t);
    cBase.style.background = css(p.bg);
    document.documentElement.style.backgroundColor = css(p.bg);    // (the page itself too: overscroll, and what contrast checkers read)
    if (introEl) introEl.style.opacity = k < 0 ? (1 - t).toFixed(3) : "0";   // the dark intro text leaves as the light does
    applyPal(document.documentElement, p);
    if (themeMeta) themeMeta.setAttribute("content", css(p.bg));
  }

  // cards below the screen go blank again, so their screenshot shows up in pixels when they next come up
  function rest() {
    for (let i = Math.max(0, active + 1); i < fx.length; i += 1) {
      const f = fx[i];
      if (!f.show || cards[i].getBoundingClientRect().top < innerHeight) continue;
      f.stop();
      f.reset();
    }
  }
  function update() {
    const a = (window.scrollY - (stackTop - T)) / BB;   // which card is on top, as a float
    tint(a);
    const shift = Math.min(maxShift, Math.max(0, (a - (VISIBLE - 1)) * HH));
    if (Math.abs(shift - shownShift) > 0.25) { stack.style.transform = shift ? `translate3d(0, ${-shift.toFixed(1)}px, 0)` : ""; shownShift = shift; }
    let idx = Math.floor(a + 0.02);
    if (idx < 0) idx = cards[0].getBoundingClientRect().top < innerHeight * 0.75 ? 0 : -1;
    idx = Math.min(idx, data.length - 1);
    rest();
    if (idx === active) return;
    if (active >= 0) { cards[active].classList.remove("is-active"); activate(active, false); }
    active = idx;
    if (idx >= 0) { cards[idx].classList.add("is-active"); activate(idx, true); }
  }
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  }, { passive: true });
  let rz = 0;
  window.addEventListener("resize", () => {
    clearTimeout(rz);
    rz = setTimeout(() => { stack.style.transform = ""; measure(); fx.forEach((f) => { f.size(); if (!f.running && f.show) f.paint(); }); update(); }, 120);
  });
  makeFx();
  measure();
  update();
  (document.fonts?.ready || Promise.resolve()).then(() => { measure(); update(); });


  /* ---------- the cursor pill: a small accent circle with an arrow, over the cards ----------
     Hovering a project builds it out of glitchy pixels (blocks pop in, slices tear sideways, then it
     settles into the clean circle); it trails the pointer and stretches a little with its speed, like
     soft jelly; leaving the card breaks it back up into pixels while it keeps following the pointer.
     Mouse/trackpad only. */
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const SIZE = 64;                                     // the circle's diameter (CSS px)
    const pill = document.createElement("div");
    pill.className = "cpill";
    pill.setAttribute("aria-hidden", "true");
    pill.innerHTML = '<span class="cpill__in"><span class="cpill__blob"><svg viewBox="0 0 24 24"><path d="M12 18.5V5.5M6 11.5l6-6 6 6"/></svg></span></span>';
    document.body.appendChild(pill);
    const blob = pill.querySelector(".cpill__blob");
    const glitch = document.createElement("canvas");
    glitch.className = "cpill-glitch";
    glitch.setAttribute("aria-hidden", "true");
    document.body.appendChild(glitch);
    const gctx = glitch.getContext("2d");
    const off = document.createElement("canvas"), octx = off.getContext("2d", { willReadFrequently: true });

    // state: "off" · "building" (pixels assembling) · "on" (the real circle) · "breaking" (pixels falling apart)
    let state = "off", px = -999, py = -999, x = -999, y = -999, raf = 0;
    let lx = 0, ly = 0, ang = -Math.PI / 2, st = 0, sv = 0, lastT = 0;   // ang: where the arrow points (starts up)
    let run = null;                                      // the current glitch run
    const want = (target) => !!target && !!target.closest(".pcard") && !target.closest("a") && sheetIsHidden();
    const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--green").trim() || "#3ed39a";

    // soft jelly: stretches along the way it moves (a little more when faster), settles on a firm spring
    function jelly(dt) {
      const vx = x - lx, vy = y - ly;
      lx = x; ly = y;
      const speed = Math.hypot(vx, vy) * (16.7 / dt);
      if (speed > 0.4) {
        let d = Math.atan2(vy, vx) - ang;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        ang += d * 0.35;
      }
      const target = Math.min(0.25, speed * 0.009);
      sv += (target - st) * 0.2;
      sv *= 0.62;
      st = Math.max(-0.08, st + sv);
      // turned to face the movement, then stretched along it: the arrow points where the pointer is heading
      blob.style.transform = `rotate(${ang.toFixed(3)}rad) scale(${(1 + st).toFixed(3)}, ${(1 - st * 0.5).toFixed(3)})`;
    }

    // the circle + arrow, drawn into the offscreen canvas for the glitch runs
    function paint(S) {
      const c = S / 2, R = SIZE / 2, col = accent();
      octx.save();
      octx.translate(c, c); octx.rotate(ang); octx.scale(1 + st, 1 - st * 0.5); octx.rotate(Math.PI / 2);   // (the arrow is drawn pointing up)
      octx.fillStyle = col;
      octx.beginPath(); octx.arc(0, 0, R, 0, Math.PI * 2); octx.fill();
      octx.strokeStyle = "#0b0d0c"; octx.lineWidth = 2.4; octx.lineCap = "round"; octx.lineJoin = "round";
      octx.beginPath(); octx.moveTo(0, 7); octx.lineTo(0, -7); octx.moveTo(-6, -1); octx.lineTo(0, -7); octx.lineTo(6, -1); octx.stroke();
      octx.restore();
    }

    // start a glitch run: "in" assembles the circle out of pixels, "out" breaks it apart
    function startRun(mode) {
      const dpr = Math.min(2, window.devicePixelRatio || 1), pad = 26, S = SIZE + pad * 2;
      glitch.width = off.width = S * dpr; glitch.height = off.height = S * dpr;
      glitch.style.width = glitch.style.height = `${S}px`;
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      octx.clearRect(0, 0, S, S);
      paint(S);
      const alpha = octx.getImageData(0, 0, off.width, off.height).data;
      const B = 5, n = Math.ceil(S / B);                 // pixel blocks (CSS px)
      const ox = Math.random() * S, oy = Math.random() * S;   // the damage / build spreads from a random point
      const when = new Float32Array(n * n);              // per block: when it dies ("out") or appears ("in"), 0..1
      for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
        const sx = Math.min(off.width - 1, Math.round((i * B + B / 2) * dpr)), sy = Math.min(off.height - 1, Math.round((j * B + B / 2) * dpr));
        const inside = alpha[(sy * off.width + sx) * 4 + 3] > 40;
        const d = Math.hypot(i * B - ox, j * B - oy) / S;
        when[j * n + i] = !inside ? -1 : mode === "out" ? 0.1 + d * 0.5 + Math.random() * 0.4 : Math.min(0.88, 0.04 + d * 0.45 + Math.random() * 0.35);
      }
      run = { mode, S, B, n, dpr, when, t0: performance.now(), dur: mode === "in" ? 380 : 480 };
      glitch.style.display = "block";
    }
    function drawRun(now) {
      const { mode, S, B, n, dpr, when } = run;
      const t = Math.min(1, (now - run.t0) / run.dur);
      glitch.style.transform = `translate3d(${(x - S / 2).toFixed(1)}px, ${(y - S / 2).toFixed(1)}px, 0)`;
      gctx.setTransform(1, 0, 0, 1, 0, 0);
      gctx.clearRect(0, 0, glitch.width, glitch.height);
      if (t >= 1) return true;
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rough = mode === "out" ? 0.4 + t : 1.4 - t;  // how torn it looks: grows while breaking, calms while building
      const tears = [];
      for (let k = 0; k < 1 + Math.floor(rough * 2.5); k += 1) tears.push({ y: Math.random() * S, h: 2 + Math.random() * 8, dx: (Math.random() - 0.5) * 16 * rough });
      for (let j = 0; j < n; j += 1) {
        const by = j * B;
        let dx = 0;
        for (const tr of tears) if (by + B > tr.y && by < tr.y + tr.h) dx = tr.dx;
        for (let i = 0; i < n; i += 1) {
          const w = when[j * n + i];
          if (w < 0) continue;
          const alive = mode === "out" ? w > t : w <= t;
          if (!alive) continue;
          const bx = i * B;
          const jit = Math.random() < 0.08 * rough ? (Math.random() - 0.5) * 7 : 0;
          gctx.drawImage(off, bx * dpr, by * dpr, B * dpr, B * dpr, bx + dx + jit, by, B, B);
          // blocks flash white or dark as they appear / just before they go
          const edge = mode === "out" ? w - t : t - w;
          if (edge < 0.07 && Math.random() < 0.5) { gctx.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.8)" : "rgba(0,0,0,.5)"; gctx.fillRect(bx + dx, by, B, B); }
        }
      }
      // a faint colour ghost, offset sideways
      gctx.globalCompositeOperation = "lighter";
      gctx.globalAlpha = 0.22 * Math.min(1, rough);
      gctx.drawImage(glitch, 0, 0, glitch.width, glitch.height, -2 - rough * 3, 0, S, S);
      gctx.globalAlpha = 1;
      gctx.globalCompositeOperation = "source-over";
      return false;
    }

    function tick(now) {
      const dt = lastT ? Math.min(50, now - lastT) : 16.7;
      lastT = now;
      x += (px - x) * 0.22; y += (py - y) * 0.22;
      pill.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      if (state === "on") jelly(dt);
      if ((state === "building" || state === "breaking") && drawRun(now)) {
        glitch.style.display = "none";
        if (state === "building") { state = "on"; lx = x; ly = y; pill.classList.add("is-on"); }
        else state = "off";
      }
      if (state !== "off") raf = requestAnimationFrame(tick);
      else { raf = 0; lastT = 0; }
    }
    const loop = () => { if (!raf) raf = requestAnimationFrame(tick); };

    function show() {
      if (state === "on" || state === "building") return;
      if (state === "off") { x = lx = px; y = ly = py; }  // appear right at the pointer (still facing where it last went)
      st = sv = 0;
      if (reduce) { state = "on"; pill.classList.add("is-on"); loop(); return; }
      state = "building";
      startRun("in");
      loop();
    }
    function hidePill() {
      if (state === "off" || state === "breaking") return;
      pill.classList.remove("is-on");
      if (reduce) { state = "off"; return; }
      state = "breaking";
      startRun("out");
      loop();
    }

    let lastTarget = null;
    const check = () => { if (want(lastTarget)) show(); else hidePill(); };
    document.addEventListener("pointermove", (e) => {
      px = e.clientX; py = e.clientY; lastTarget = e.target;
      check();
    }, { passive: true });
    document.addEventListener("pointerleave", () => { lastTarget = null; hidePill(); });
    // scrolling moves the cards under a still pointer
    window.addEventListener("scroll", () => {
      if (px < 0) return;
      lastTarget = document.elementFromPoint(px, py);
      check();
    }, { passive: true });
    // opening a story: the pill breaks up as the window slides in
    stack.addEventListener("click", (e) => { if (!e.target.closest("a")) setTimeout(() => { lastTarget = null; hidePill(); }, 0); });
  }

  /* ---------- 2. the story window ---------- */
  const sheet = document.querySelector("[data-sheet]");
  const panel = sheet.querySelector(".sheet__panel");
  const inner = sheet.querySelector("[data-sheet-inner]");
  const scroller = sheet.querySelector("[data-sheet-scroll]");
  const crumbIcon = sheet.querySelector('[data-s="icon"]');
  const crumbKind = sheet.querySelector('[data-s="kind"]');
  let current = -1, lastFocus = null, closeTimer = 0, pushed = false, release = null;   // release: un-inerts the page
  // on a case page (/projects/<slug>) the document is still the projects list; a story's address there
  // is the list's own (/projects#slug), so a copied link always works
  const CASE = !!document.documentElement.dataset.project;
  const storyUrl = (i) => (CASE ? `/projects#${data[i].slug}` : `#${data[i].slug}`);
  let viewFx = null;                                   // the preview's pixel field (pixfield.js)
  let bgFx = null;                                     // the same field behind the title (the top of the window)
  const bgCanvas = sheet.querySelector(".sheet__bgfx canvas");
  scroller.addEventListener("pointermove", (e) => {
    if (!bgFx || e.pointerType === "touch") return;
    const r = bgCanvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    // only over the top part, and not while the pointer is on the preview (that one has its own)
    if (y < 0 || y > r.height * 0.8 || e.target.closest("[data-view]")) bgFx.point(null); else bgFx.point(x, y);
  });
  scroller.addEventListener("pointerleave", () => bgFx && bgFx.point(null));

  function story(i) {
    const p = data[i], next = data[(i + 1) % data.length];
    const facts = [
      ["Type", esc(p.kind)],
      ["Role", esc(p.role)],
      p.year ? ["Year", esc(p.year)] : ["Live at", esc(host(p.live))],
      ["Built with", `<ul class="sheet__chips">${(p.stack || []).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`],
    ];
    const parts = [["Why I built it", p.story], ["The problem", p.problem], ["How I fixed it", p.fix]];
    if (p.result) parts.push(["The result", p.result]);           // (projects-data.js: shown only once it's filled)
    const proc = p.process && p.process.src
      ? `<figure class="sheet__process rise" style="--r:8"><img src="${esc(p.process.src)}" alt="${esc(p.process.alt || "")}" width="${+p.process.width || 1440}" height="${+p.process.height || 900}" loading="lazy" decoding="async" />${p.process.caption ? `<figcaption>${esc(p.process.caption)}</figcaption>` : ""}</figure>`
      : "";
    return `
      <div class="sheet__hero">
        <div>
          <h2 class="sheet__title rise" id="sheet-title" style="--r:0">${esc(p.title)}</h2>
          <p class="sheet__summary rise" style="--r:1">${esc(p.summary)}</p>
        </div>
        <div class="sheet__cta rise" style="--r:2">
          <a class="btn btn--main" href="${esc(p.live)}" target="_blank" rel="noopener">Visit live site ↗</a>
        </div>
      </div>
      <figure class="view rise" style="--r:3" data-view data-mode="shot">
        <div class="view__bar">
          <span class="view__dots" aria-hidden="true"><i></i><i></i><i></i></span>
          <a class="view__url" href="${esc(p.live)}" target="_blank" rel="noopener" aria-label="${esc(host(p.live))}: open ${esc(p.title)} in a new tab">
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
            <b>${esc(host(p.live))}</b><span aria-hidden="true">↗</span>
          </a>
          ${p.embed === false ? "<span></span>" : `<div class="view__modes" role="group" aria-label="Preview">
            <button type="button" data-mode="shot" aria-pressed="true">Shot</button>
            <button type="button" data-mode="desk" aria-pressed="false">Desktop</button>
            <button type="button" data-mode="phone" aria-pressed="false">Phone</button>
          </div>`}
        </div>
        <div class="view__screen" data-screen>
          <img src="${img(p)}" srcset="${img(p, "-720")} 720w, ${img(p)} 1440w" sizes="(max-width: 1680px) 100vw, 1680px" width="1440" height="900" alt="${esc(p.title)} landing page" decoding="async" />
          <canvas class="view__fx" aria-hidden="true"></canvas>
          <div class="view__live" data-live></div>
          ${p.embed === false
            ? `<a class="view__try" href="${esc(p.live)}" target="_blank" rel="noopener"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg></span>Try it live</a>`
            : `<button type="button" class="view__try" data-mode="${matchMedia("(max-width: 760px)").matches ? "phone" : "desk"}"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg></span>Try it live</button>`}
          <div class="view__load" aria-hidden="true"></div>
          <p class="view__note">Slow to load? <a href="${esc(p.live)}" target="_blank" rel="noopener">Open it in a new tab ↗</a></p>
        </div>
      </figure>
      <dl class="sheet__facts rise" style="--r:4">
        ${facts.map(([k, v]) => `<div class="sheet__fact"><dt>${k}</dt><dd>${v}</dd></div>`).join("")}
      </dl>
      ${parts.map(([h, t], k) => `
      <section class="sheet__part rise" style="--r:${5 + k}">
        <div><h3>${h}</h3></div>
        <p>${esc(t)}</p>
      </section>`).join("")}
      ${proc}
      <button type="button" class="sheet__next rise" style="--r:9" data-next="${(i + 1) % data.length}">
        <span><small>Next project</small><strong>${esc(next.title)}</strong></span><i aria-hidden="true">→</i>
      </button>`;
  }

  // the preview: screenshot by default; "Desktop" / "Phone" load the real site inside the frame
  let slowTimer = 0;
  function fitView(fig) {
    const scr = fig && fig.querySelector("[data-screen]"), fr = fig && fig.querySelector("iframe");
    if (!fr) return;
    const W = scr.clientWidth, H = scr.clientHeight;
    let vw, vh, k;
    if (fig.dataset.mode === "phone") { vw = 390; vh = 844; k = Math.min(1, (H - 48) / vh, (W - 48) / vw); }
    else { vw = Math.max(W, 1366); k = W / vw; vh = H / k; }   // a desktop-sized page, shrunk to fit
    fr.style.width = `${vw}px`;
    fr.style.height = `${Math.round(vh)}px`;
    fr.style.transform = `translate(-50%, -50%) scale(${k})`;
  }
  function setMode(fig, mode) {
    const was = fig.dataset.mode;
    fig.dataset.mode = mode;
    if (viewFx && mode !== was) { if (mode === "shot") viewFx.reveal(fig.querySelector(".view__fx").clientWidth * 0.5, 0); else viewFx.showImage(false); }
    fig.querySelectorAll(".view__modes button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
    if (mode === "shot") return;
    let fr = fig.querySelector("iframe");
    if (!fr) {
      const p = data[current];
      fr = document.createElement("iframe");
      fr.title = `${p.title}, live`;
      fr.src = p.live;
      fr.allow = "fullscreen; autoplay";
      fr.referrerPolicy = "strict-origin-when-cross-origin";
      fr.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox");
      fig.classList.add("is-loading");
      clearTimeout(slowTimer);
      slowTimer = setTimeout(() => fig.classList.add("is-slow"), 7000);
      fr.addEventListener("load", () => {
        clearTimeout(slowTimer);
        fig.classList.remove("is-loading", "is-slow");
        fig.classList.add("is-loaded");
      }, { once: true });
      fig.querySelector("[data-live]").appendChild(fr);
    }
    fitView(fig);
  }
  const viewRO = new ResizeObserver(() => fitView(inner.querySelector("[data-view]")));
  viewRO.observe(scroller);

  function fill(i) {
    current = i;
    applyPal(sheet, pals[i]);
    crumbIcon.innerHTML = icon(data[i]);
    crumbKind.textContent = data[i].kind;
    inner.innerHTML = story(i);
    scroller.scrollTop = 0;
    // the preview: the accent rings sweep in as the background, then the screenshot shows up in pixels
    if (bgFx) bgFx.destroy();
    bgFx = PixelField.create(bgCanvas, { accent: pals[i].accent.map(Math.round), cell: () => (narrow() ? 16 : 24), rest: 0.62 });
    bgFx.run();
    // the opening sweep: from the top right, once the window has slid most of the way up
    const f0 = bgFx;
    setTimeout(() => { if (bgFx === f0) bgFx.wave(bgCanvas.clientWidth * 0.82, 0); }, sheet.hidden ? 380 : 120);
    if (viewFx) viewFx.destroy();
    const fig = inner.querySelector("[data-view]"), cv = fig.querySelector(".view__fx");
    viewFx = PixelField.create(cv, { src: img(data[i]), accent: pals[i].accent.map(Math.round), cell: () => (narrow() ? 14 : 20), rest: 0.45, lead: sheet.hidden ? 620 : 300 });
    fig.classList.add("has-fx");
    const scr = fig.querySelector("[data-screen]");
    scr.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; const r = cv.getBoundingClientRect(); viewFx.point(e.clientX - r.left, e.clientY - r.top); });
    scr.addEventListener("pointerleave", () => viewFx.point(null));
    viewFx.run();
    requestAnimationFrame(() => viewFx && viewFx.reveal(cv.clientWidth * 0.5, 0));
  }

  function open(i, push = true) {
    if (i < 0 || i >= data.length) return;
    clearTimeout(closeTimer);
    if (sheet.hidden) {
      lastFocus = document.activeElement;
      if (fx[active]) fx[active].stop();
      fill(i);
      sheet.hidden = false;
      if (!release && window.__a11y) release = window.__a11y.isolate(sheet);
      document.documentElement.classList.add("is-sheet");
      void panel.offsetWidth;                          // start the slide from below
      sheet.classList.add("is-open");
      panel.focus({ preventScroll: true });
      scroller.focus({ preventScroll: true });
    } else if (i !== current) {
      swap(i);
    }
    const url = storyUrl(i);
    if (push && location.hash !== `#${data[i].slug}`) { history.pushState({ project: i }, "", url); pushed = true; }
  }

  // next project inside the open window: the story slides out and the new one rises in
  function swap(i) {
    if (reduce) { fill(i); return; }
    inner.classList.add("is-swapping");
    setTimeout(() => {
      fill(i);
      inner.classList.remove("is-swapping");
    }, 280);
  }

  function hide() {
    if (sheet.hidden) return;
    sheet.classList.remove("is-open");
    document.documentElement.classList.remove("is-sheet");
    closeTimer = setTimeout(() => { sheet.hidden = true; inner.innerHTML = ""; current = -1; clearTimeout(slowTimer); if (viewFx) { viewFx.destroy(); viewFx = null; } if (bgFx) { bgFx.destroy(); bgFx = null; } resumeCard(); }, reduce ? 10 : 760);
    if (release) { release(); release = null; }      // the page is usable again (before focusing back into it)
    // back to the card that was opened, so the place in the page isn't lost
    (lastFocus && document.contains(lastFocus) ? lastFocus : cards[current]?.querySelector(".pcard__head"))?.focus({ preventScroll: true });
  }

  function close() {
    if (pushed && history.state && history.state.project != null) history.back();   // popstate hides it
    else { hide(); history.replaceState(null, "", (CASE ? "/projects" : location.pathname) + location.search); }
  }

  sheet.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) { close(); return; }
    const md = e.target.closest("[data-view] [data-mode]");
    if (md) { setMode(md.closest("[data-view]"), md.dataset.mode); return; }
    const nx = e.target.closest("[data-next]");
    if (nx) {
      const i = +nx.dataset.next;
      swap(i);
      history.replaceState({ project: i }, "", storyUrl(i));
    }
  });
  stack.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  document.addEventListener("keydown", (e) => {
    if (sheet.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    // Allow PageDown / PageUp / Home / End to scroll the modal even when focus is on the dialog shell
    if ((e.key === "PageDown" || e.key === "PageUp" || e.key === "Home" || e.key === "End") && document.activeElement === panel) {
      e.preventDefault();
      const step = Math.round(scroller.clientHeight * 0.85);
      if (e.key === "PageDown") scroller.scrollBy({ top: step, behavior: reduce ? "auto" : "smooth" });
      else if (e.key === "PageUp") scroller.scrollBy({ top: -step, behavior: reduce ? "auto" : "smooth" });
      else if (e.key === "Home") scroller.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      else scroller.scrollTo({ top: scroller.scrollHeight, behavior: reduce ? "auto" : "smooth" });
      return;
    }
    if (e.key !== "Tab") return;
    // keep Tab inside the window
    const f = [...panel.querySelectorAll("a[href], button:not([disabled])")].filter((el) => el.offsetParent);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // browser Back / Forward, and arriving at projects.html#slug or at a case page /projects/<slug>
  const fromHash = () => {
    const h = data.findIndex((p) => `#${p.slug}` === decodeURIComponent(location.hash));
    if (h >= 0 || location.hash) return h;
    const m = location.pathname.match(/\/projects\/([\w-]+?)(?:\.html)?\/?$/);
    return m ? data.findIndex((p) => p.slug === m[1]) : -1;
  };
  window.addEventListener("popstate", () => {
    const i = fromHash();
    if (i >= 0) open(i, false); else { pushed = false; hide(); }
  });
  const start = fromHash();
  if (start >= 0) {
    cards[start].scrollIntoView({ block: "start" });
    open(start, false);
  }

  // swipe the window down (from the top of its content) to close it, on touch screens
  let y0 = null;
  panel.addEventListener("touchstart", (e) => { y0 = scroller.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  panel.addEventListener("touchmove", (e) => {
    if (y0 == null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy > 0) { panel.style.transition = "none"; panel.style.transform = `translateY(${dy}px)`; }
  }, { passive: true });
  panel.addEventListener("touchend", (e) => {
    if (y0 == null) return;
    const dy = e.changedTouches[0].clientY - y0;
    panel.style.transition = "";
    panel.style.transform = "";
    y0 = null;
    if (dy > 110) close();
  });

  /* ---------- the footer's big link: the same pixel field ----------
     The words are drawn into the field (in the page's current colours): when the footer comes into
     view the accent rings sweep in and the words show up in pixels, from the left; hovering sends a
     band of pixels through them. The real link text stays in place (transparent), so it still reads,
     clicks and selects as normal. */
  const big = document.querySelector(".foot__big");
  if (big && window.PixelField) {
    const wrap = document.createElement("span");
    wrap.className = "foot__fx";
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = "<canvas></canvas>";
    big.appendChild(wrap);
    const cv = wrap.querySelector("canvas");
    const label = big.firstChild.textContent.trim();
    const rootVar = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const rgbOf = (str) => (str.match(/\d+(\.\d+)?/g) || [62, 211, 154]).slice(0, 3).map((v) => Math.round(+v));
    const pad = () => ({ x: -wrap.offsetLeft, y: -wrap.offsetTop });
    const textImage = () => {
      const cs = getComputedStyle(big), w = big.offsetWidth, h = big.offsetHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const c = document.createElement("canvas");
      c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
      const g = c.getContext("2d");
      g.scale(dpr, dpr);
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if ("letterSpacing" in g) g.letterSpacing = cs.letterSpacing;
      g.fillStyle = rootVar("--green-ink") || "#9ff5c9";
      // same baseline as the real text: with line-height 1 the font's ascent + descent sit centred in the box
      const txt = cs.textTransform === "uppercase" ? label.toUpperCase() : label;
      const m = g.measureText(txt);
      g.textBaseline = "alphabetic";
      g.fillText(txt, 0, h / 2 + ((m.fontBoundingBoxAscent || m.actualBoundingBoxAscent) - (m.fontBoundingBoxDescent || m.actualBoundingBoxDescent)) / 2);
      return c;
    };
    const ff = PixelField.create(cv, {
      image: textImage(), accent: rgbOf(rootVar("--green")), rest: 0.5, lead: 120,
      cell: () => (narrow() ? 6 : 9),
      area: (W, H) => { const p = pad(); return { x: p.x, y: p.y, w: W - 2 * p.x, h: H - 2 * p.y, fade: null, alpha: 1 }; },
    });
    let shown = false;
    const showUp = () => {
      ff.o.accent = rgbOf(rootVar("--green"));
      ff.setImage(textImage());
      big.classList.add("is-fx");
      ff.run();
      ff.reveal(pad().x, cv.clientHeight / 2);
    };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !shown) { shown = true; showUp(); }
      else if (!e.isIntersecting && shown) { shown = false; ff.stop(); ff.reset(); }
    }, { threshold: 0.6 }).observe(big);
    big.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; const r = cv.getBoundingClientRect(); ff.point(e.clientX - r.left, e.clientY - r.top); });
    big.addEventListener("pointerleave", () => ff.point(null));
    let rz2 = 0;
    window.addEventListener("resize", () => { clearTimeout(rz2); rz2 = setTimeout(() => { if (shown) { ff.setImage(textImage()); ff.showImage(true); } }, 150); });
  }
})();

/* ---------- the floating nav steps up while you scroll down (it would cover card titles) and comes
   back when you scroll up; it stays near the top, with a story open, and while it has focus ---------- */
(() => {
  const top = document.querySelector(".top");
  if (!top) return;
  const root = document.documentElement;
  let lastY = window.scrollY, queued = false;
  const update = () => {
    queued = false;
    const y = window.scrollY, d = y - lastY;
    if (Math.abs(d) < 6 && y > 120) return;
    lastY = y;
    const keep = y < 120 || top.contains(document.activeElement) || document.querySelector("[data-sheet]:not([hidden])");
    root.classList.toggle("nav-away", !keep && d > 0);
  };
  window.addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  top.addEventListener("focusin", () => root.classList.remove("nav-away"));
})();
