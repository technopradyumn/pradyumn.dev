/* Autoplay — sit back and watch. The whole site plays itself like a short film: the page scrolls on its
   own, section by section, at a pace that lets every scroll animation run, and a cursor glides around
   doing what a visitor would — hovering the stone for its projects, dragging the reel, opening a question,
   waking the toolkit cards, spinning the paintings and opening one — before a "that's a wrap" card.
   How: a scripted run of scenes (async functions) built from three moves — glide the page, move the
   cursor, press. Every move is a GSAP tween, so pause holds them all and stop kills them. The cursor
   sends real pointer / mouse events (over, enter, move, down, up, leave…) to whatever is under it, so
   each section's own hover + drag code responds exactly as it would to a mouse. While it plays, a clear
   layer over the page keeps the real mouse out of the way; any real scroll, touch, click or key hands
   control straight back (Space pauses, Escape stops). Hidden with reduced motion. */
(() => {
  const btn = document.querySelector(".nav__play");
  if (!btn) return;
  if (!window.gsap || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { btn.hidden = true; return; }

  /* ---------- the overlay: letterbox, a clear layer, the cursor, the controls, the end card ---------- */
  const ui = document.createElement("div");
  ui.className = "ap";
  ui.hidden = true;
  ui.innerHTML = `
    <div class="ap__glass"></div>
    <div class="ap__bar ap__bar--top" aria-hidden="true"></div>
    <div class="ap__bar ap__bar--bottom" aria-hidden="true"></div>
    <div class="ap__cursor" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2.5l15.5 9.2-6.9 1.5 3.9 7.3-2.6 1.4-3.9-7.3-5 4.8z" fill="#fff" stroke="#111312" stroke-width="1.4" stroke-linejoin="round"/></svg><i></i></div>
    <div class="ap__controls" role="group" aria-label="Autoplay controls">
      <button class="ap__pause" type="button" aria-label="Pause"><span class="ap__i-pause" aria-hidden="true"></span><span class="ap__i-play" aria-hidden="true"></span></button>
      <p class="ap__now"><span>Now playing</span><b class="ap__scene">Opening</b></p>
      <span class="ap__progress" aria-hidden="true"><i></i></span>
      <button class="ap__stop" type="button" aria-label="Stop autoplay">Stop <span aria-hidden="true">✕</span></button>
    </div>
    <div class="ap__end" role="dialog" aria-label="Autoplay finished" hidden>
      <p class="ap__end-kicker">That's a wrap</p>
      <p class="ap__end-title">Thanks for <em>watching.</em></p>
      <div class="ap__end-actions">
        <button class="ap__replay" type="button">↺ Watch again</button>
        <a class="ap__hire" href="https://wa.me/919453283619?text=Hi%20Pradyumn%2C%20I%20just%20watched%20your%20portfolio%20and%20I%27d%20like%20to%20work%20with%20you." target="_blank" rel="noopener">Contact Me ↗</a>
        <button class="ap__close" type="button">Close</button>
      </div>
    </div>
    <p class="ap__live" aria-live="polite"></p>`;
  document.body.appendChild(ui);
  const $ = (s) => ui.querySelector(s);
  const glass = $(".ap__glass"), cursorEl = $(".ap__cursor"), sceneEl = $(".ap__scene"), barEl = $(".ap__progress i");
  const pauseBtn = $(".ap__pause"), endEl = $(".ap__end"), liveEl = $(".ap__live");

  /* ---------- the clock: every move is a tracked tween, so pause holds them all and stop ends them ---------- */
  const STOP = Symbol("stop");
  const live = new Map();                                   // tween → its promise's reject
  let playing = false, paused = false;
  function tween(target, vars) {
    return new Promise((resolve, reject) => {
      const t = gsap.to(target, { ...vars, onComplete: () => { live.delete(t); resolve(); } });
      live.set(t, reject);
      if (paused) t.pause();
    });
  }
  const wait = (s) => tween({}, { duration: s });
  const settle = (fn, s = 4) => new Promise((resolve, reject) => {   // wait (pausably) until fn() is true
    const t0 = { t: 0 };
    const check = () => (fn() || t0.t >= s ? resolve() : tween(t0, { t: t0.t + 0.1, duration: 0.1 }).then(check, reject));
    check();
  });

  /* ---------- the page: glide it (Lenis when it's on, the browser's own scroll otherwise) ---------- */
  const H = () => window.innerHeight, W = () => window.innerWidth;
  const maxScroll = () => document.documentElement.scrollHeight - H();
  const setScroll = (y) => (window.lenis ? window.lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y));
  const page = { y: 0 };
  function glide(y, duration, ease = "sine.inOut") {
    page.y = window.scrollY;
    const to = Math.max(0, Math.min(maxScroll(), y));
    return tween(page, { y: to, duration, ease, onUpdate: () => { setScroll(page.y); hover(); progress(); } });
  }
  const box = (sel) => document.querySelector(sel)?.getBoundingClientRect();
  const topOf = (sel) => { const r = box(sel); return r ? r.top + window.scrollY : 0; };
  const heightOf = (sel) => document.querySelector(sel)?.offsetHeight || 0;
  const progress = () => { barEl.style.transform = `scaleX(${(window.scrollY / Math.max(1, maxScroll())).toFixed(4)})`; };

  /* ---------- the cursor: real pointer events to whatever is under it ---------- */
  const cur = { x: 0, y: 0, down: false };
  let over = null;
  const fire = (type, el, bubbles = true) => {
    const Ev = type.startsWith("pointer") ? PointerEvent : MouseEvent;
    el.dispatchEvent(new Ev(type, {
      bubbles, cancelable: true, composed: true, view: window, clientX: cur.x, clientY: cur.y,
      pointerId: 7, pointerType: "mouse", isPrimary: true, button: 0, buttons: cur.down ? 1 : 0,
    }));
  };
  // what's under the cursor, looking through the overlay
  const under = () => document.elementsFromPoint(cur.x, cur.y).find((n) => !ui.contains(n)) || document.documentElement;
  const chain = (el) => { const a = []; for (let n = el; n; n = n.parentElement) a.push(n); return a; };
  function hover() {
    if (!playing) return;
    const el = under();
    if (el !== over) {
      const from = over ? chain(over) : [], to = chain(el);
      if (over) { fire("pointerout", over); fire("mouseout", over); }
      from.filter((n) => !to.includes(n)).forEach((n) => { fire("pointerleave", n, false); fire("mouseleave", n, false); });
      fire("pointerover", el); fire("mouseover", el);
      to.filter((n) => !from.includes(n)).reverse().forEach((n) => { fire("pointerenter", n, false); fire("mouseenter", n, false); });
      over = el;
    }
    fire("pointermove", el); fire("mousemove", el);
  }
  const paintCursor = () => { cursorEl.style.transform = `translate(${cur.x.toFixed(1)}px, ${cur.y.toFixed(1)}px)`; };
  function point(x, y, duration = 1, ease = "power2.inOut") {
    return tween(cur, { x, y, duration, ease, onUpdate: () => { paintCursor(); hover(); } });
  }
  const pointAt = (el, duration, dx = 0.5, dy = 0.5) => {
    const r = el.getBoundingClientRect();
    return point(r.left + r.width * dx, r.top + r.height * dy, duration);
  };
  async function press() {
    const el = under();
    cur.down = true; cursorEl.classList.add("is-down");
    fire("pointerdown", el); fire("mousedown", el);
    await wait(0.12);
    cur.down = false; cursorEl.classList.remove("is-down");
    fire("pointerup", el); fire("mouseup", el); fire("click", el);
  }
  async function drag(x, y, duration, ease = "power2.inOut") {
    const el = under();
    cur.down = true; cursorEl.classList.add("is-down");
    fire("pointerdown", el); fire("mousedown", el);
    await point(x, y, duration, ease);
    cur.down = false; cursorEl.classList.remove("is-down");
    const end = under();
    fire("pointerup", end); fire("mouseup", end);
  }
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.top > H() * 0.1 && r.bottom < H() * 0.9 && r.left > 0 && r.right < W(); };
  const scene = (name) => { sceneEl.textContent = name; };

  /* ---------- the film ---------- */
  async function film() {
    // Opening: back to the top, the stone in the hero (wait for its WebGL morph lens to initialize)
    scene("Opening");
    if (window.scrollY > 4) await glide(0, Math.min(2.4, 0.8 + window.scrollY / 9000));
    const stone = document.querySelector(".hero__stone");
    if (stone) {
      await settle(() => stone.__stoneFx, 5);
      await pointAt(stone, 1.2);
      await point(cur.x + W() * 0.09, cur.y - H() * 0.06, 0.9);
      await point(cur.x - W() * 0.14, cur.y + H() * 0.09, 1.0);
      await pointAt(stone, 0.8);
      await wait(0.5);
    }
    await wait(0.3);

    // Pradyumn.dev: glide in, wait for the branch morph shader, then sweep across the trees
    scene("Pradyumn.dev");
    await Promise.all([glide(topOf(".jungle"), 2.2), point(W() * 0.22, H() * 0.42, 2.2)]);
    await settle(() => document.querySelector(".jungle")?.__morph, 5);
    await point(W() * 0.78, H() * 0.52, 1.1);
    await point(W() * 0.42, H() * 0.62, 1.0);
    await point(W() * 0.68, H() * 0.36, 0.9);
    await wait(0.4);
    document.querySelector(".jungle")?.__morph?.leave?.();

    // Projects: drag the reel along a couple of cards, then one back
    scene("Projects");
    await glide(topOf(".reel") + heightOf(".reel") / 2 - H() / 2, 1.8);
    const reel = document.querySelector(".reel .flex-carousel");
    if (reel) {
      const r = reel.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      for (const dir of [-1, -1, 1]) {
        await point(W() * (dir < 0 ? 0.66 : 0.34), cy, 0.8);
        await drag(W() * (dir < 0 ? 0.34 : 0.66), cy, 0.6, "power2.in");
        await wait(1.3);
      }
    }

    // About: the head assembles as the page goes by
    scene("About");
    const me = topOf(".me");
    await glide(me, 1.6);
    await Promise.all([
      glide(me + heightOf(".me") - H(), 4, "power1.inOut"),
      (async () => { await point(W() * 0.5, H() * 0.4, 1.4); await point(W() * 0.62, H() * 0.55, 1.6); await point(W() * 0.4, H() * 0.5, 1.8); })(),
    ]);

    // Selected work: hover the stone's projects, then ride the island to its end
    scene("Selected work");
    const lab = topOf(".lab"), labSpan = heightOf(".lab") - H();
    await glide(lab + labSpan * 0.1, 2.6);
    await settle(() => document.querySelector(".lab")?.__lab);
    for (const m of [...document.querySelectorAll(".lab__marker")].filter(visible).slice(0, 4)) {
      await pointAt(m, 0.9);
      await wait(1.3);
    }
    await point(W() * 0.86, H() * 0.5, 0.8);
    await glide(lab + labSpan, 9, "power1.inOut");

    // Why me: the four reasons, one by one
    scene("Why me");
    const why = topOf(".why"), whySpan = heightOf(".why") - H();
    for (let i = 1; i <= 4; i += 1) {
      await glide(why + (whySpan * i) / 4.4, 1.6);
      await wait(1.2);
    }

    // Services: the title, each service in turn, the steps, a couple of questions
    scene("Services");
    await glide(topOf(".svc") - H() * 0.05, 2);
    await wait(0.6);
    const stage = topOf(".svc__stage"), stageSpan = heightOf(".svc__stage") - H();
    const frame = document.querySelector(".svc__frame");
    for (let i = 0; i < 4; i += 1) {
      await glide(stage + (stageSpan * (i + 0.5)) / 4, i ? 1.5 : 2);
      if (frame && i === 0) await pointAt(frame, 0.9, 0.4, 0.45);
      await wait(1.5);
    }
    await glide(topOf(".svc__steps") - H() * 0.35, 2.2);
    await wait(0.8);
    await glide(topOf(".svc__faq") - H() * 0.12, 1.6);
    for (const q of [...document.querySelectorAll(".svc__q summary")].slice(1, 3)) {
      if (!visible(q)) continue;
      await pointAt(q, 0.9, 0.35);
      await press();
      await wait(1.8);
    }

    // Toolkit: wake a few cards
    scene("Toolkit");
    await glide(topOf(".stack") + heightOf(".stack") / 2 - H() / 2, 2);
    for (const c of [...document.querySelectorAll(".stack__card")].filter(visible).slice(0, 3)) {
      await pointAt(c, 0.7);
      await wait(0.9);
    }

    // Muses: spin the paintings, open one, put it back
    scene("Muses");
    await glide(topOf(".muse"), 2);
    await settle(() => document.querySelector(".muse")?.__muses);
    await point(W() * 0.68, H() * 0.58, 0.9);
    await drag(W() * 0.3, H() * 0.58, 0.9);
    await wait(1.8);
    // pick a painting near the middle and follow it (the ring keeps drifting), then click it open
    const muses = document.querySelector(".muse")?.__muses;
    const field = document.querySelector(".muse__field")?.getBoundingClientRect();
    let k = -1;
    if (muses && field) {
      for (let y = 0.4; y < 0.8 && k < 0; y += 0.04) for (let x = 0.35; x < 0.75 && k < 0; x += 0.04) k = muses.pick(field.width * x, field.height * y);
    }
    const aim = (d) => { const r = muses.rectOf(k); return r ? point(r.left + r.width / 2, r.top + r.height / 2, d) : wait(d); };
    if (k >= 0) {
      await aim(1);
      await aim(0.35);
      await wait(0.4);
      await press();
      await wait(0.3);
      if (document.querySelector(".muse__detail").hidden) muses.open(muses.cards[k].art);   // (missed it: open it anyway)
      await wait(3.4);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await wait(1.8);
    }

    // Contact: down to the end
    scene("Contact");
    await Promise.all([glide(maxScroll(), 3), point(W() * 0.5, H() * 0.6, 2.6)]);
    await wait(1.4);
  }

  /* ---------- start / pause / stop ---------- */
  async function play() {
    if (playing) return;
    playing = true; paused = false;
    over = null;
    cur.x = W() * 0.5; cur.y = H() * 0.62; paintCursor();
    ui.hidden = false;
    endEl.hidden = true;
    pauseBtn.setAttribute("aria-label", "Pause"); ui.classList.remove("is-paused");
    document.documentElement.classList.add("is-autoplay");
    requestAnimationFrame(() => ui.classList.add("is-on"));
    liveEl.textContent = "Autoplay started. Scroll, tap or press any key to take over; Space pauses.";
    try {
      await wait(0.7);                                      // (the letterbox closes in first)
      await film();
      finish();
    } catch (e) {
      if (e !== STOP) throw e;
    }
  }
  function release() {
    // let go of whatever the cursor was over, so nothing is left hovered or held
    if (cur.down) { cur.down = false; const el = under(); fire("pointerup", el); }
    if (over) { chain(over).forEach((n) => { fire("pointerleave", n, false); fire("mouseleave", n, false); }); fire("pointerout", over); over = null; }
  }
  function halt() {
    live.forEach((reject, t) => { t.kill(); reject(STOP); });
    live.clear();
    release();
    playing = false;
  }
  function finish() {
    halt();
    ui.classList.add("is-ended");
    endEl.hidden = false;
    liveEl.textContent = "Autoplay finished.";
    endEl.querySelector(".ap__replay").focus({ preventScroll: true });
  }
  function stop() {
    if (!playing && ui.hidden) return;
    halt();
    ui.classList.remove("is-on", "is-ended", "is-paused");
    document.documentElement.classList.remove("is-autoplay");
    liveEl.textContent = "Autoplay stopped.";
    setTimeout(() => { if (!playing) ui.hidden = true; }, 500);
  }
  function togglePause() {
    if (!playing) return;
    paused = !paused;
    live.forEach((_, t) => (paused ? t.pause() : t.resume()));
    ui.classList.toggle("is-paused", paused);
    pauseBtn.setAttribute("aria-label", paused ? "Play" : "Pause");
  }

  btn.addEventListener("click", play);
  pauseBtn.addEventListener("click", togglePause);
  $(".ap__stop").addEventListener("click", stop);
  $(".ap__close").addEventListener("click", stop);
  $(".ap__hire").addEventListener("click", stop);
  $(".ap__replay").addEventListener("click", () => { ui.classList.remove("is-ended"); endEl.hidden = true; playing = false; play(); });

  // the real mouse stays out of the film (it moves under the clear layer without reaching the page)
  ["pointermove", "mousemove", "pointerover", "mouseover"].forEach((t) => glass.addEventListener(t, (e) => e.stopPropagation()));
  // any real scroll, touch, click or key takes over (Space pauses, Escape stops)
  const takeOver = (e) => {
    if (!e.isTrusted || !playing) return;
    if (e.target instanceof Node && ui.contains(e.target) && !glass.contains(e.target)) return;   // (its own buttons)
    if (e.type === "keydown") {
      if (e.key === " " || e.key === "Spacebar") { e.preventDefault(); togglePause(); return; }
      if (e.key === "Tab") return;
    }
    stop();
  };
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((t) => window.addEventListener(t, takeOver, { capture: true, passive: t !== "keydown" }));
  window.addEventListener("keydown", (e) => { if (e.isTrusted && e.key === "Escape" && !playing && !ui.hidden) stop(); });
})();
