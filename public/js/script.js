(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- the copyright year stays current (availability is plain text in index.html) ---------- */
  const today = new Date();
  // copyright years only: the Muses index buttons carry data-year too (the painting's own year)
  document.querySelectorAll("span[data-year]").forEach((el) => { el.textContent = today.getFullYear(); });

  /* ---------- UI sounds: a soft tick on hovering a button or link, a tap on pressing it ----------
     Synthesised, quiet, and only when the visitor entered "with sound" (window.__sound): the kind of
     sound a polished app makes. Hover = a tiny click + two glassy notes a fifth apart; press = one
     shorter, lower note. (The skill cards, the hero stone and the 3D rock have sounds of their own.) */
  const UI = ".nav__play, .nav__quote, .nav__cta, .nav__burger, .nav__logo, .line-sidebar__label, .menu__cta, .menu__social a, .jungle__scroll, .jungle__vlabel, .jungle__social a, .lab__pill, .lab__marker, .lab__card-link, .lab__links a, .reel a, .reel button, .svc__names button, .svc__go, .svc__q summary, .svc__faq-ask, .svc__cta a, .foot__mail, .foot__cta, .foot__bar a, .muse__close, .ap button, .ap a, .loader__go";
  let uiAc = null, uiOver = null, uiLast = 0;
  const uiSound = (kind) => {
    if (window.__sound !== true || document.hidden) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const now = performance.now();
    if (kind === "hover" && now - uiLast < 70) return;
    uiLast = now;
    if (!uiAc) uiAc = new Ctx();
    if (uiAc.state === "suspended") uiAc.resume();
    const ac = uiAc, t0 = ac.currentTime + 0.003;
    const out = ac.createBiquadFilter(), master = ac.createGain();
    out.type = "lowpass"; out.frequency.value = 5200;
    master.gain.value = kind === "hover" ? 0.07 : kind === "enter" ? 0.12 : 0.09;
    out.connect(master).connect(ac.destination);
    const notes = kind === "hover" ? [[1318.5, 0, 0.55], [1975.5, 0.04, 0.3]] : kind === "enter" ? [[987.8, 0, 0.5], [1318.5, 0.07, 0.45], [1975.5, 0.14, 0.3]] : [[784, 0, 0.6]];
    if (kind !== "enter") {                                 // the tiny click on top
      const n = Math.floor(ac.sampleRate * 0.004), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const c = ac.createBufferSource(), hp = ac.createBiquadFilter(), cg = ac.createGain();
      c.buffer = buf; hp.type = "highpass"; hp.frequency.value = 2500; cg.gain.value = 0.3;
      c.connect(hp).connect(cg).connect(out); c.start(t0);
    }
    notes.forEach(([f, delay, level]) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + delay, len = kind === "press" ? 0.08 : 0.13;
      o.type = "sine";
      o.frequency.setValueAtTime(f * 0.97, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.02);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + len + 0.02);
    });
  };
  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const el = e.target.closest?.(UI);
    if (el === uiOver) return;
    uiOver = el;
    if (el) uiSound("hover");
  });
  document.addEventListener("pointerdown", (e) => { if (e.target.closest?.(UI) && !e.target.closest(".loader__go")) uiSound("press"); });
  // the loader's "Enter with sound": a small rising confirmation, the first sound of the visit
  window.addEventListener("sound:change", (e) => { if (e.detail) uiSound("enter"); });

  /* ---------- the phone number: a call on phones; with no phone to dial, it copies and says so ---------- */
  const toast = Object.assign(document.createElement("p"), { className: "toast" });
  toast.setAttribute("role", "status");
  document.body.appendChild(toast);
  let toastTimer = 0;
  const say = (text, isError = false) => {
    toast.textContent = text;
    toast.classList.toggle("is-error", isError);
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-on"), 3200);
  };
  document.querySelectorAll('a[href^="tel:"]').forEach((a) => a.addEventListener("click", (e) => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    const number = a.textContent.trim();
    // (the older way, if the browser refuses the clipboard API)
    const copyOld = () => {
      const t = Object.assign(document.createElement("textarea"), { value: number });
      t.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      if (!ok) throw new Error("copy refused");
    };
    (navigator.clipboard ? navigator.clipboard.writeText(number) : Promise.reject())
      .catch(copyOld)
      .then(() => say(`Number copied: ${number}`), () => say(`Couldn't copy it. The number is ${number}`, true));
  }));
  const disp = document.getElementById("grain-disp");
  const blurWord = document.querySelector(".hero__blur");

  /* ---------- Menu window (hamburger → LineSidebar panel) ---------- */
  const burger = document.querySelector(".nav__burger");
  const burgerLabel = burger.querySelector(".nav__burger-label");
  const menu = document.getElementById("site-menu");
  const panel = menu.querySelector(".menu__panel");
  const isOpen = () => menu.classList.contains("is-open");
  let releaseMenu = null;      // while open, everything but the window + its close button is inert
  const setMenu = (open) => {
    if (open && !releaseMenu && window.__a11y) releaseMenu = window.__a11y.isolate(menu, burger);
    if (!open && releaseMenu) { releaseMenu(); releaseMenu = null; }
    menu.classList.toggle("is-open", open);
    menu.inert = !open;
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    burgerLabel.textContent = open ? "Close" : "Menu";
    document.documentElement.classList.toggle("menu-open", open);   // locks the page scroll (touch)
    if (window.lenis) open ? window.lenis.stop() : window.lenis.start();
    if (open) setTimeout(() => menu.querySelector(".line-sidebar__label[aria-current]")?.focus({ preventScroll: true }), 60);
  };
  burger.addEventListener("click", () => setMenu(!isOpen()));
  // a link closes the window first, so the page can scroll to its section
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a") || !panel.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") { setMenu(false); burger.focus(); return; }
    if (e.key !== "Tab") return;
    // keep Tab inside the window (+ the close button)
    const stops = [burger, ...panel.querySelectorAll("a[href]")];
    const i = stops.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); stops[stops.length - 1].focus(); }
    else if (!e.shiftKey && i === stops.length - 1) { e.preventDefault(); stops[0].focus(); }
  });

  /* ---------- Scroll-driven page state: menu scroll-spy + the red theme ----------
     Both run from scrollY against section positions measured once (and again whenever the page's
     size changes), coalesced to one update per frame, so scrolling never forces a layout. */
  const sidebar = menu.querySelector(".line-sidebar");
  const spyLinks = [...menu.querySelectorAll("a[data-spy]")];
  const spyTargets = spyLinks.map((a) => (a.dataset.spy === "top" ? document.querySelector(".hero") : document.getElementById(a.dataset.spy)));
  // lab.js writes the point of death as data-death-at (fraction of the lab's scroll); 0.66 until it loads
  const labSec = document.querySelector(".lab");
  let tops = null, lab = null;
  const measure = () => {
    const y = window.scrollY;
    tops = spyTargets.map((el) => (el ? el.getBoundingClientRect().top + y : Infinity));
    lab = labSec ? { top: labSec.getBoundingClientRect().top + y, span: labSec.offsetHeight - window.innerHeight } : null;
  };
  let spied = -1;
  const spy = (y) => {
    const line = y + window.innerHeight * 0.4;
    let current = 0;
    tops.forEach((t, i) => { if (t <= line) current = i; });
    if (current === spied) return;
    spied = current;
    sidebar.__lineSidebar?.setActive(sidebar.__lineSidebar.items.indexOf(spyLinks[current].closest(".line-sidebar__item")));
  };
  // red theme: once the lab's garden has died (its "Life left" hits 000)
  const theme = (y) => {
    if (!lab) return;
    const red = lab.span > 0 && y - lab.top > lab.span * (+labSec.dataset.deathAt || 0.66);
    if (red === document.documentElement.classList.contains("theme-red")) return;
    document.documentElement.classList.toggle("theme-red", red);
    window.dispatchEvent(new CustomEvent("themechange", { detail: { red } }));
  };
  // the header steps out of the way while you scroll down (it is transparent, so it would sit on
  // top of headings) and comes back as soon as you scroll up; it always stays near the top, with
  // the menu open, during autoplay, and while it has keyboard focus
  const root = document.documentElement;
  const navEl = document.querySelector(".nav");
  let lastY = window.scrollY;
  const header = (y) => {
    const d = y - lastY;
    if (Math.abs(d) < 6 && y > 200) return;
    lastY = y;
    const keep = y < Math.min(200, window.innerHeight * 0.3) || root.classList.contains("menu-open") || root.classList.contains("is-autoplay") || navEl?.contains(document.activeElement);
    root.classList.toggle("nav-away", !keep && d > 0);
    // below the hero the header gets a frosted backing, so when it comes back it never sits on bare text
    root.classList.toggle("nav-solid", y > window.innerHeight * 0.6);
  };
  navEl?.addEventListener("focusin", () => root.classList.remove("nav-away"));
  let queued = false;
  const update = () => {
    queued = false;
    if (!tops) measure();
    spy(window.scrollY);
    theme(window.scrollY);
    header(window.scrollY);
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", queue, { passive: true });
  new ResizeObserver(() => { tops = null; queue(); }).observe(document.body);
  window.addEventListener("resize", () => { tops = null; queue(); });
  update();

  if (reduceMotion || !window.gsap) return;
  const perf = window.__PERF || { level: 2 };

  /* ---------- Smooth scroll (Lenis), driven by GSAP's ticker so ScrollTrigger stays in sync ----------
     touch devices keep the browser's own (already smooth, already GPU-driven) scrolling, and so does
     the low tier: when frames are expensive, native scrolling stays responsive where an eased one lags */
  let lenis = null;
  const lenisRaf = (time) => lenis?.raf(time * 1000);
  const startLenis = () => {
    if (lenis || !window.Lenis || window.matchMedia("(pointer: coarse)").matches || perf.level === 0) return;
    lenis = window.lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.7, gestureOrientation: "vertical", syncTouch: false });
    if (window.ScrollTrigger) lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(lenisRaf);
    gsap.ticker.lagSmoothing(0);
  };
  const stopLenis = () => {
    if (!lenis) return;
    gsap.ticker.remove(lenisRaf);
    lenis.destroy();
    lenis = window.lenis = null;
  };
  startLenis();
  // in-page links glide instead of jumping (Lenis when it's on, the browser's smooth scroll otherwise —
  // asked for per call: a page-wide CSS scroll-behavior: smooth would also turn ScrollTrigger's
  // measuring jumps into glides and throw every trigger off by the scroll position)
  document.addEventListener("click", (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute("href");
    const target = href === "#" ? null : document.querySelector(href);
    if (href !== "#" && !target) return;
    e.preventDefault();
    // (a section with data-preroll spends its first screens under the one before it: land after that)
    const y = target ? target.getBoundingClientRect().top + window.scrollY + (+target.dataset.preroll || 0) * window.innerHeight : 0;
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });   // (# = Home / logo / back to top)
    else nativeGlide(y);
    // keyboard: the next Tab continues from the section that was jumped to (skip link, menu, footer links)
    if (target) {
      if (!target.matches("a[href], button, input, select, textarea, [tabindex]")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  });
  // The browser's own glide can be interrupted on the way (a section's script arriving makes ScrollTrigger
  // re-measure, which stops it short): if the page comes to rest before the target, glide the rest of the
  // way. A finger or wheel on the page calls it off.
  let glideId = 0;
  function nativeGlide(y) {
    const id = (glideId += 1), t0 = performance.now();
    let last = -1, still = 0;
    window.scrollTo({ top: y, behavior: "smooth" });
    const check = () => {
      if (id !== glideId || performance.now() - t0 > 8000) return;
      still = window.scrollY === last ? still + 1 : 0;
      last = window.scrollY;
      if (still >= 10) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        if (Math.abs(last - Math.min(y, max)) <= 2) return;
        still = 0;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }
  ["touchstart", "wheel"].forEach((t) => window.addEventListener(t, () => { glideId += 1; }, { passive: true }));

  /* ---------- Intro timeline ---------- */
  const grain = { scale: 140 };
  const setGrain = () => disp.setAttribute("scale", grain.scale.toFixed(1));

  // the hero intro plays as the loader's burst opens (loader:reveal), so the page animates in behind it
  // (loader:done too, in case the loader is skipped)
  const loaderEl = document.querySelector(".loader");
  const waiting = loaderEl && !loaderEl.classList.contains("is-done");
  const tl = gsap.timeline({ defaults: { ease: "power3.out" }, paused: waiting, onComplete: () => window.dispatchEvent(new Event("intro:done")) });
  if (waiting) ["loader:reveal", "loader:done"].forEach((ev) => window.addEventListener(ev, () => { if (tl.paused()) tl.play(); }, { once: true }));
  tl.from(".bg__lines span", { scaleY: 0, duration: 1.4, stagger: 0.06, ease: "power2.inOut" })
    .from(".nav", { y: -40, opacity: 0, duration: 0.9, clearProps: "transform,opacity", onComplete: () => document.documentElement.classList.add("nav-live") }, 0.3)   // (cleared, so the scroll hide in style.css can move it)
    .from(".hero__sharp .char", { yPercent: 110, duration: 1.1, stagger: 0.07, ease: "power4.out" }, 0.5)
    .from(blurWord, { opacity: 0, x: 60, duration: 1.4 }, 0.7)
    // (re-running the grain filter every frame is costly: the low tier just sets its final value)
    .to(grain, { scale: 38, duration: perf.level === 0 ? 0 : 2, ease: "power2.out", onUpdate: setGrain }, 0.7)
    .from(".hero__stone", { opacity: 0, y: 80, scale: 0.9, duration: 1.6, ease: "power3.out" }, 1)
    .from(".hero__copy p", { y: 24, opacity: 0, duration: 0.9, stagger: 0.15 }, 1.2)
    .from(".hero__meta", { y: 20, opacity: 0, duration: 0.8 }, 1.4)
    // (the stars arrive with the loader's burst: loader.js flies them in)
    .from(".scroll-cue", { opacity: 0, duration: 0.8 }, 1.8);

  /* ---------- Stone gentle float ---------- */
  gsap.to(".hero__stone", { y: "-=14", rotate: 1.5, duration: 3.2, repeat: -1, yoyo: true, ease: "sine.inOut", delay: 2.6 });

  /* ---------- Background blobs drift ---------- */
  // endless drifting of big blurred blobs: high tier only (on the others the blur is baked once, see
  // responsive.css html.lite — moving it would re-blur every frame)
  let drift = [];
  const startDrift = () => {
    if (drift.length || perf.level < 2) return;
    drift = [
      gsap.to(".bg__blob--1", { x: "6vw", y: "-4vw", duration: 9, repeat: -1, yoyo: true, ease: "sine.inOut" }),
      gsap.to(".bg__blob--2", { x: "-5vw", y: "5vw", duration: 11, repeat: -1, yoyo: true, ease: "sine.inOut" }),
      gsap.to(".bg__blob--3", { x: "-8vw", y: "-3vw", duration: 13, repeat: -1, yoyo: true, ease: "sine.inOut" }),
    ];
  };
  const stopDrift = () => { drift.forEach((t) => t.kill()); drift = []; gsap.set(".bg__blob", { clearProps: "transform" }); };
  startDrift();

  // the tier can change while you browse (see index.html): follow it
  window.addEventListener("perftier", () => {
    if (perf.level < 2) stopDrift(); else startDrift();
    if (perf.level === 0) stopLenis(); else startLenis();
  });

  /* ---------- Stars belong to the landing page: they fade out as you scroll past the hero ---------- */
  if (window.ScrollTrigger && document.querySelector(".sparkles")) {
    gsap.to(".sparkles", {
      autoAlpha: 0, ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "45% top", scrub: true },
    });
  }

  /* ---------- Pointer: glow follow, parallax, focus-pull on blurred word ---------- */
  if (!window.matchMedia("(pointer: fine)").matches) return;
  // the hero-only effects (title parallax, focus-pull) only run while the hero is on screen
  let heroOn = true;
  new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; }).observe(document.querySelector(".hero"));

  const glowX = gsap.quickTo(".bg__cursor", "x", { duration: 0.8, ease: "power3" });
  const glowY = gsap.quickTo(".bg__cursor", "y", { duration: 0.8, ease: "power3" });
  const titleX = gsap.quickTo(".hero__title", "x", { duration: 1.2, ease: "power3" });
  const stoneX = gsap.quickTo(".hero__design", "x", { duration: 1.3, ease: "power3" });
  const sparkX = gsap.quickTo(".sparkles", "x", { duration: 1.4, ease: "power3" });
  const sparkY = gsap.quickTo(".sparkles", "y", { duration: 1.4, ease: "power3" });

  /* ---------- Crosshair cursor: lines + point trail the pointer with a lerp (as on heronaiapp.com) ---------- */
  const xhair = document.querySelector(".xhair");
  if (xhair && window.innerWidth > 991) {
    const lineH = xhair.querySelector(".xhair__line--h");
    const lineV = xhair.querySelector(".xhair__line--v");
    const point = xhair.querySelector(".xhair__point");
    const outX = xhair.querySelector('[data-xhair="x"]');
    const outY = xhair.querySelector('[data-xhair="y"]');
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const cur = { ...target };

    xhair.classList.add("is-on");
    document.documentElement.classList.add("has-xhair");

    window.addEventListener("pointermove", (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      xhair.classList.add("is-visible");
      xhair.classList.toggle("is-link", !!(e.target.closest && e.target.closest("a, button")));
    });
    document.documentElement.addEventListener("pointerleave", () => xhair.classList.remove("is-visible"));

    gsap.ticker.add((time, dt) => {
      const k = 1 - Math.pow(0.9, dt / 16.67); // 0.1 per 60fps frame, framerate independent
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      lineH.style.transform = `translateY(${cur.y}px)`;
      lineV.style.transform = `translateX(${cur.x}px)`;
      point.style.transform = `translate(${cur.x}px, ${cur.y}px)`;
      outX.textContent = Math.round(cur.x);
      outY.textContent = Math.round(cur.y);
    });
  }

  let focusTween;
  window.addEventListener("pointermove", (e) => {
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    glowX(e.clientX);
    glowY(e.clientY);
    sparkX(nx * 24);
    sparkY(ny * 24);
    if (!heroOn) return;
    titleX(nx * -18);
    stoneX(nx * -10);

    if (tl.isActive() || perf.level === 0) return;
    // The closer the cursor is to the blurred word, the more it comes into focus
    const r = blurWord.getBoundingClientRect();
    const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
    const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
    const dist = Math.hypot(dx, dy);
    const target = gsap.utils.clamp(4, 38, gsap.utils.mapRange(0, 260, 4, 38, dist));
    focusTween?.kill();
    focusTween = gsap.to(grain, { scale: target, duration: 0.6, ease: "power2.out", onUpdate: setGrain });
  });
})();
