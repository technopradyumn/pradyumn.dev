/* Services — a pinned index. While the stage is pinned, each stretch of scroll puts one service on
   stage: its name turns to ink, its number rolls up huge and faint behind, its details show, and its
   picture arrives like a flexible sheet: the old one slides away and the new one slides in, bending
   as it moves (the middle lags, the sides pinch, a hint of colour split) and settling flat. A ring of
   words orbits the picture's corner and turns with the scroll. Clicking a name scrolls to its stretch.
   How: one small WebGL canvas draws the picture swap (two textures, one pass) only while a swap is
   running; the ring is plain 3D CSS. Without WebGL the picture just cross-fades; with reduced motion
   nothing turns or bends. The text all lives in the HTML (index.html, .svc). */
(() => {
  const section = document.querySelector(".svc");
  const stage = section?.querySelector(".svc__stage");
  if (!section || !stage) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items = [...section.querySelectorAll(".svc__names li")];
  const buttons = items.map((li) => li.querySelector("button"));
  const details = [...section.querySelectorAll(".svc__detail")];
  const roll = [...section.querySelectorAll(".svc__roll span")];
  const progressEl = section.querySelector(".svc__progress");
  const img = section.querySelector(".svc__img");
  const canvas = section.querySelector(".svc__fx");
  const ring = section.querySelector(".svc__ring");
  const spin = section.querySelector(".svc__spin");
  const n = details.length;
  const pics = details.map((d) => d.dataset.img);

  /* ---------- the ring of words: each service has its own (all the same length, so the ring keeps its
     size); when the service changes the letters scramble round the ring and settle on the new words ---------- */
  const PHRASES = [
    "software · architecture · typescript · ship ·   ",
    "full-stack · next.js · react · node · deploy ·  ",
    "3d websites · three.js · webgl · glsl · gsap ·  ",
    "mobile apps · flutter · dart · play store ·     ",
    "backend · apis · jwt · docker · postgres · ai · ",
  ];
  const WORDS = PHRASES[0];
  const letters = [...WORDS].map((ch, i) => {
    const b = document.createElement("b");
    b.textContent = ch === " " ? " " : ch;
    b.style.setProperty("--r", `${(i / WORDS.length) * 360}deg`);
    spin.appendChild(b);
    return b;
  });
  const sizeRing = () => {
    // the letters sit about one character apart round the circle
    const ch = parseFloat(getComputedStyle(letters[0]).fontSize) * 0.78;
    ring.style.setProperty("--R", `${((ch * WORDS.length) / (2 * Math.PI)).toFixed(1)}px`);
  };
  sizeRing();
  let lastFacing = [];
  function turnRing(deg) {
    spin.style.setProperty("--a", `${deg.toFixed(2)}deg`);
    // letters on the far side of the ring fade back, so it reads as a ring
    letters.forEach((b, i) => {
      const f = Math.cos(((deg + (i / WORDS.length) * 360) * Math.PI) / 180);
      const o = f > 0 ? 1 : 0.16 + 0.1 * (1 + f);
      const v = o.toFixed(2);
      if (lastFacing[i] !== v) { lastFacing[i] = v; b.style.opacity = v; }
    });
  }

  /* ---------- the picture swap ---------- */
  let gl = null, U = null, tex = [], ready = 0;
  const swap = { from: 0, to: 0, p: 0, dir: 1, tween: null };
  if (!reduce) gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (gl) {
    const VS = "attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
    const FS = `
precision mediump float;
uniform sampler2D uA, uB;          // leaving, arriving
uniform float uP, uDir;            // progress 0 → 1; 1 = the new one comes up from below, -1 = from above
uniform vec2 uCover;               // cover-fit scale
varying vec2 vUv;
vec3 pic(sampler2D t, vec2 uv) { uv = (uv - 0.5) * uCover + 0.5; return texture2D(t, vec2(uv.x, 1.0 - uv.y)).rgb; }
vec3 at(vec2 uv, float c) { return c * uDir >= (uDir > 0.0 ? 0.0 : -1.0) ? pic(uA, vec2(uv.x, c)) : pic(uB, vec2(uv.x, c + uDir)); }
void main() {
  float k = sin(3.14159 * uP);                                   // how bent the sheet is (flat at rest)
  vec2 uv = (vUv - 0.5) * (1.0 + 0.05 * k) + 0.5;                // eases back a touch mid-swap
  float across = 1.0 - pow(2.0 * uv.x - 1.0, 2.0);                // 0 at the sides, 1 in the middle
  uv.x = (uv.x - 0.5) * (1.0 - 0.07 * k * (1.0 - pow(2.0 * uv.y - 1.0, 2.0))) + 0.5;   // the sides pinch in
  float shift = uP - 0.16 * k * across;                          // the middle lags behind the edges
  float c = uv.y - uDir * shift;
  float s = 0.006 * k;                                           // a hint of colour split while it moves
  vec3 col = vec3(at(uv + vec2(0.0, s), c + s).r, at(uv, c).g, at(uv - vec2(0.0, s), c - s).b);
  float seam = 1.0 - 0.35 * k * (1.0 - smoothstep(0.0, 0.05, abs(uDir > 0.0 ? c : c - 1.0)));   // soft shadow at the seam
  gl_FragColor = vec4(col * seam, 1.0);
}`;
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      U = {};
      ["uA", "uB", "uP", "uDir", "uCover"].forEach((k) => (U[k] = gl.getUniformLocation(prog, k)));
      gl.uniform1i(U.uA, 0);
      gl.uniform1i(U.uB, 1);
    } else gl = null;
  }
  // pictures decode off the main thread (a bitmap from the file's bytes), then go to the GPU
  const loadPic = (url) => (window.createImageBitmap
    ? fetch(url).then((r) => r.blob()).then((b) => createImageBitmap(b))
    : new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; }));
  if (gl && U) {
    tex = pics.map(() => gl.createTexture());
    pics.forEach((url, i) => loadPic(url).then((pic) => {
      gl.bindTexture(gl.TEXTURE_2D, tex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      tex[i].aspect = (pic.naturalWidth || pic.width) / (pic.naturalHeight || pic.height);
      pic.close?.();
      ready += 1;
      if (ready === n) { section.classList.add("has-fx"); size(); draw(); }
    }, () => {}));
  }
  function size() {
    if (!gl) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // cover: crop the picture's long side to the frame (the pictures share one shape)
    const ca = w / h, ia = tex[0]?.aspect || 2;
    gl.uniform2f(U.uCover, ia > ca ? ca / ia : 1, ia > ca ? 1 : ia / ca);
  }
  function draw() {
    if (!gl || ready < n) return;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[swap.from]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[swap.to]);
    gl.uniform1f(U.uP, swap.p);
    gl.uniform1f(U.uDir, swap.dir);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let queued = -1;                                 // where to go once the running slide has finished
  function showPicture(i, dir) {
    if (gl && ready === n && window.gsap) {
      // a slide already running is never cut short: it hurries to its end, then the picture slides on to
      // wherever the scroll has got to by then (only the latest stop is kept, so fast scrolling can't pile up)
      if (swap.tween) { queued = i; swap.tween.timeScale(1.8); return; }
      if (i === swap.from) return;
      swap.to = i; swap.dir = dir; swap.p = 0;
      swap.tween = gsap.to(swap, {
        p: 1, duration: 1, ease: "power3.inOut", onUpdate: draw,
        onComplete: () => {
          swap.from = i; swap.p = 0; swap.tween = null; draw();
          const next = queued;
          queued = -1;
          if (next >= 0 && next !== i) { showPicture(next, next > i ? 1 : -1); swap.tween?.timeScale(1.4); }
        },
      });
    } else {
      // no WebGL: a plain cross-fade
      img.style.transition = "opacity .25s ease";
      img.style.opacity = "0";
      setTimeout(() => { img.src = pics[i]; img.style.opacity = "1"; }, 250);
    }
  }

  /* ---------- which service is on stage ---------- */
  let active = 0;
  function setActive(i) {
    if (i === active) return;
    const dir = i > active ? 1 : -1;
    active = i;
    items.forEach((li, k) => li.classList.toggle("is-on", k === i));
    buttons.forEach((b, k) => { if (k === i) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    details.forEach((d, k) => {
      d.classList.toggle("is-on", k === i);
      d.querySelector(".svc__go").tabIndex = k === i ? 0 : -1;   // only the visible call to action is in the Tab order
    });
    roll.forEach((s) => s.style.setProperty("--k", String(i)));
    showPicture(i, dir);
    ringTo(i);
  }

  // the new words run round the ring in a wave: each letter flickers through a few random ones, then lands
  const GLYPHS = "abcdefghijklmnopqrstuvwxyz/*+=";
  let ringRaf = 0;
  function ringTo(i) {
    const to = [...(PHRASES[i] || WORDS)].map((c) => (c === " " ? "\u00a0" : c));   // (gaps as no-break spaces, like the first words)
    cancelAnimationFrame(ringRaf);
    if (reduce) { letters.forEach((b, k) => { b.textContent = to[k]; }); return; }
    const t0 = performance.now(), STAGGER = 0.45, EACH = 0.32;
    const tick = (now) => {
      const t = (now - t0) / 1000;
      let busy = false;
      letters.forEach((b, k) => {
        const local = t - (k / letters.length) * STAGGER;
        let ch = b.textContent;
        if (local >= EACH) ch = to[k];
        else if (local >= 0) {
          busy = true;
          // (a gap stays a gap; letters flicker about every 50 ms)
          if (to[k] !== "\u00a0" && Math.floor(local / 0.05) !== b._f) { b._f = Math.floor(local / 0.05); ch = GLYPHS[(Math.random() * GLYPHS.length) | 0]; }
          else if (to[k] === "\u00a0") ch = to[k];
        } else busy = true;
        if (b.textContent !== ch) b.textContent = ch;
      });
      if (busy) ringRaf = requestAnimationFrame(tick);
    };
    ringRaf = requestAnimationFrame(tick);
  }

  // scroll → progress through the pinned stretch
  const span = () => stage.offsetHeight - window.innerHeight;
  const progress = () => Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / Math.max(1, span())));
  // a name scrolls the page to the middle of its stretch
  buttons.forEach((b, i) => b.addEventListener("click", () => {
    const y = stage.getBoundingClientRect().top + window.scrollY + span() * ((i + 0.5) / n);
    if (window.lenis) window.lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
  }));

  let raf = 0, lastP = -1, angle = 0, last = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const p = progress();
    if (p !== lastP) {
      progressEl.style.setProperty("--p", p.toFixed(4));
      setActive(Math.min(n - 1, Math.floor(p * n)));
    }
    // the ring drifts on its own and is pushed round by the scroll
    if (!reduce) {
      angle += dt * 14 + (lastP >= 0 ? (p - lastP) * 540 : 0);
      turnRing(angle);
    }
    lastP = p;
  };
  if (reduce) turnRing(-24);
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(stage);
  new ResizeObserver(() => { size(); draw(); sizeRing(); }).observe(canvas);

  /* ---------- scroll-in (scrubbed, so it plays both ways) ----------
     The title's letters rise out of a mask and its count runs 00 → 04 while the rule underneath draws
     across; then, as the pinned stage slides up, the picture opens from a small rounded window to the
     full frame, the names rise in one by one and the big number lifts. Further down, the process steps,
     questions and call to action rise in. */
  if (!reduce && window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    const display = section.querySelector(".svc__display");
    const count = display.querySelector("span");
    const label = display.firstChild.textContent.trim();
    display.setAttribute("aria-label", label);
    const word = document.createElement("span");
    word.className = "svc__word";
    word.setAttribute("aria-hidden", "true");
    word.innerHTML = [...label].map((ch) => `<span class="svc__mask"><span class="svc__ch">${ch}</span></span>`).join("");
    display.firstChild.replaceWith(word);
    const total = count.textContent.replace(/\D/g, "");
    const num = { v: 0 };

    gsap.timeline({ scrollTrigger: { trigger: display, start: "top 92%", end: "top 38%", scrub: 0.6 } })
      .fromTo(word.querySelectorAll(".svc__ch"), { yPercent: 115, rotate: 8 }, { yPercent: 0, rotate: 0, ease: "power3.out", stagger: 0.06, duration: 0.6 }, 0)
      .fromTo(num, { v: 0 }, { v: +total, ease: "none", duration: 0.7, onUpdate: () => { count.textContent = `(${String(Math.round(num.v)).padStart(total.length, "0")})`; } }, 0.05)
      .fromTo(count, { autoAlpha: 0, yPercent: 40 }, { autoAlpha: 1, yPercent: 0, ease: "power2.out", duration: 0.5 }, 0.15)
      .fromTo(display, { "--svc-line": 0 }, { "--svc-line": 1, ease: "power2.inOut", duration: 0.8 }, 0.1)
      .fromTo(section.querySelectorAll(".svc__top > *"), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, ease: "power2.out", stagger: 0.1, duration: 0.4 }, 0.4);

    // the picture's window: animated as numbers (a clip-path string would be interpolated part by part)
    const frame = section.querySelector(".svc__frame");
    const win = { i: 1 };
    const paintWin = () => {
      const k = win.i;
      frame.style.clipPath = k > 0.001 ? `inset(${(k * 16).toFixed(2)}% ${(k * 24).toFixed(2)}% ${(k * 16).toFixed(2)}% ${(k * 24).toFixed(2)}% round ${(10 + k * 30).toFixed(1)}px)` : "";
    };
    paintWin();
    gsap.timeline({ scrollTrigger: { trigger: stage, start: "top 95%", end: "top top", scrub: 0.6 } })
      .to(win, { i: 0, ease: "power2.inOut", duration: 1, onUpdate: paintWin }, 0)
      .fromTo([img, canvas], { scale: 1.3 }, { scale: 1, ease: "power2.out", duration: 1 }, 0)
      .fromTo(items, { yPercent: 90, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, ease: "power3.out", stagger: 0.1, duration: 0.55 }, 0.1)
      .fromTo(progressEl, { scaleY: 0, transformOrigin: "50% 0%" }, { scaleY: 1, ease: "power2.out", duration: 0.6 }, 0.2)
      .fromTo(section.querySelector(".svc__bignum"), { yPercent: 45, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, ease: "power2.out", duration: 0.9 }, 0.1)
      .fromTo(section.querySelector(".svc__details"), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, ease: "power2.out", duration: 0.45 }, 0.12);

    const rise = (targets, trigger, opts = {}) => gsap.fromTo(targets, { y: 50, autoAlpha: 0, ...opts.from }, {
      y: 0, autoAlpha: 1, ease: "power2.out", stagger: 0.12, ...opts.to,
      scrollTrigger: { trigger, start: "top 88%", end: "top 50%", scrub: 0.6 },
    });
    const steps = section.querySelector(".svc__steps");
    rise(steps.children, steps);
    rise(section.querySelectorAll(".svc__faq-side > *, .svc__q"), section.querySelector(".svc__faq"), { from: { y: 30 } });
    const cta = section.querySelector(".svc__cta a");
    rise(cta, cta, { from: { y: 30, scale: 0.85 }, to: { scale: 1 } });
  }

  /* ---------- questions: one open at a time, sliding open and shut ----------
     (plain <details> underneath: without this, or with reduced motion, they simply snap) */
  const questions = [...section.querySelectorAll(".svc__q")];
  function toggleQuestion(d, open) {
    const body = d.querySelector(".svc__q-a");
    d._anim?.cancel();
    d.classList.remove("is-closing");
    if (open) {
      questions.forEach((o) => { if (o !== d && o.open && !o.classList.contains("is-closing")) toggleQuestion(o, false); });
      d.open = true;
      d._anim = body.animate([{ height: "0px", opacity: 0 }, { height: `${body.offsetHeight}px`, opacity: 1 }], { duration: 520, easing: "cubic-bezier(.2, .8, .2, 1)" });
    } else {
      d.classList.add("is-closing");             // (the row shows as closed straight away)
      d._anim = body.animate([{ height: `${body.offsetHeight}px`, opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 380, easing: "cubic-bezier(.4, 0, .2, 1)" });
    }
    d._anim.onfinish = () => {
      if (!open) { d.open = false; d.classList.remove("is-closing"); }
      d._anim = null;
      window.ScrollTrigger?.refresh();          // (the page below moved)
    };
  }
  if (!reduce && Element.prototype.animate) {
    questions.forEach((d) => d.querySelector("summary").addEventListener("click", (e) => {
      e.preventDefault();
      toggleQuestion(d, !d.open || d.classList.contains("is-closing"));
    }));
  }

  section.__svc = { setActive, active: () => active, swap };   // (lets tests step through the services)
})();
