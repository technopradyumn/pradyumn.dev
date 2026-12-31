/* Muses — the paintings that shape how I see, hung on the inside of a giant cylinder around you. It
   turns on its own, with the page's scroll and under a drag (with momentum), and tilts a little toward
   the pointer; seen through a wide lens the paintings bend and stretch as they swing past the edges.
   A tilted ring of words turns with it in the middle. Hovering a painting lifts it toward you; clicking
   it flies it out into a big card with the painting, its artist + year on a 1400–1950 timeline, and a note.
   How: one small WebGL program draws every painting in one instanced call from a single texture atlas
   (assets/muses/paintings.webp, made at build time: every painting whole, in the index's order): each is
   a strip of thin columns bent round the cylinder at its own radius, height and size, in the painting's
   own proportions (never cropped). A depth buffer sorts them. Clicks are matched by casting the
   pointer's ray onto each painting's cylinder in JS. The ring of words is plain 3D CSS. The index list
   in the HTML is the content (and the way in for keyboards / screen readers); without WebGL it's shown
   instead of the field. */
(() => {
  const section = document.querySelector(".muse");
  const canvas = section?.querySelector(".muse__field");
  if (!section || !canvas) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const perf = window.__PERF || { level: 2, mobile: false, pick: (l, m, h) => h, active() {} };

  /* ---------- the paintings (from the index) ---------- */
  const buttons = [...section.querySelectorAll(".muse__index button")];
  const P = buttons.map((b) => ({
    slug: b.dataset.slug,
    title: b.firstChild.textContent.trim(),
    artist: b.dataset.artist,
    year: b.dataset.year,
    note: b.dataset.note,
    at: Math.min(1, Math.max(0, ((+(b.dataset.year.match(/\d{4}/) || [1700])[0]) - 1400) / 550)),
    ratio: +b.dataset.ratio || 1,                           // width / height
  }));
  // atlas layout: each painting whole, fitted and centred in its own 320 px cell (8 across, an 8 px gutter)
  const COLS = 8, ROWS = Math.ceil(P.length / COLS), CELL = 320, AREA = CELL - 16;
  P.forEach((p, i) => {
    const w = Math.round(p.ratio >= 1 ? AREA : AREA * p.ratio), h = Math.round(p.ratio >= 1 ? AREA / p.ratio : AREA);
    p.box = { x: (i % COLS) * CELL + 8 + Math.round((AREA - w) / 2), y: Math.floor(i / COLS) * CELL + 8 + Math.round((AREA - h) / 2), w, h };
  });

  /* ---------- the big card ---------- */
  const detail = section.querySelector(".muse__detail");
  const card = detail.querySelector(".muse__card");
  const art = detail.querySelector(".muse__art");
  const img = art.querySelector("img");
  const closeBtn = detail.querySelector(".muse__close");
  const words = [...card.querySelectorAll(".muse__d-title, .muse__d-meta, .muse__d-time, .muse__d-note, .muse__close")];
  const ATLAS_URL = `assets/muses/${perf.level === 0 ? "paintings-half" : "paintings"}.webp`;
  let openIdx = -1, opener = null, flown = -1, release = null;   // release: gives the page back to the keyboard           // flown: the field card that flew out (hidden while open)
  let field = null;                                         // the WebGL field's helpers, once it's running
  let rest = null, tl = null;                               // the big card's resting box; its running animation
  const dim = { v: 0 };                                     // the field fades back while a painting is open

  // full-size pictures are fetched as soon as a card is hovered, so they're usually in by the click
  const fetched = new Set();
  const preload = (i) => { if (!fetched.has(i)) { fetched.add(i); new Image().src = `assets/muses/${P[i].slug}.webp`; } };

  // under the full picture, the small painting itself straight from the atlas: the big card starts as an
  // exact copy of the small one and only sharpens when the full image arrives
  function placeholder(i) {
    const b = P[i].box, k = art.clientWidth / b.w;          // atlas px → css px
    art.style.backgroundImage = `url(${ATLAS_URL})`;
    art.style.backgroundSize = `${COLS * CELL * k}px ${ROWS * CELL * k}px`;
    art.style.backgroundPosition = `${-b.x * k}px ${-b.y * k}px`;
  }

  /* The morph between the small painting and the big card is one number, fold (0 = the card at rest,
     1 = folded onto the small painting): the card is moved and scaled so its picture lies exactly over the
     small one, and clipped to just that picture, so the dark card and its words unfold around it as it
     grows (and fold away as it flies back). Written out each frame from fold, so the move and the clip
     can't drift apart. */
  let small = null, artIn = null;                           // the small painting's box; the picture's box inside the card
  const fold = { t: 0 };
  function measure() {
    card.style.transform = ""; card.style.clipPath = "";
    rest = card.getBoundingClientRect();
    const a = art.getBoundingClientRect();
    artIn = { x: a.left - rest.left, y: a.top - rest.top, w: a.width, h: a.height };
  }
  function paintFold() {
    const t = fold.t;
    if (t < 0.0005) { card.style.transform = ""; card.style.clipPath = ""; return; }
    const s = Math.sqrt((small.width / artIn.w) * (small.height / artIn.h));
    const sc = 1 + (s - 1) * t;
    const x = (small.left + small.width / 2 - rest.left - (artIn.x + artIn.w / 2) * s) * t;
    const y = (small.top + small.height / 2 - rest.top - (artIn.y + artIn.h / 2) * s) * t;
    card.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sc.toFixed(5)})`;
    const ins = [artIn.y, rest.width - artIn.x - artIn.w, rest.height - artIn.y - artIn.h, artIn.x].map((v) => (v * t).toFixed(2));
    const round = 28 + (2 / sc - 28) * t;                  // the card's round corners → the painting's square ones
    card.style.clipPath = `inset(${ins[0]}px ${ins[1]}px ${ins[2]}px ${ins[3]}px round ${round.toFixed(2)}px)`;
  }
  // no small painting to come from / go back to (an index pick whose painting is off screen): a small
  // copy in the middle that fades
  const centred = () => ({ left: rest.left + artIn.x + artIn.w * 0.35, top: rest.top + artIn.y + artIn.h * 0.35 + 40, width: artIn.w * 0.3, height: artIn.h * 0.3 });

  function open(i, from, k = -1) {
    if (openIdx >= 0) return;
    openIdx = i;
    opener = document.activeElement;
    const p = P[i];
    detail.querySelector(".muse__d-title").textContent = p.title;
    detail.querySelector(".muse__d-meta").textContent = `${p.artist} · ${p.year}`;
    detail.querySelector(".muse__d-note").textContent = p.note;
    detail.querySelector(".muse__d-time").style.setProperty("--at", `${(p.at * 100).toFixed(1)}%`);
    card.style.setProperty("--ratio", p.ratio);
    img.classList.remove("is-loaded");
    img.onload = () => { img.width = img.naturalWidth; img.height = img.naturalHeight; img.classList.add("is-loaded"); };
    img.src = `assets/muses/${p.slug}.webp`;
    img.alt = `${p.title} by ${p.artist}`;
    detail.hidden = false;
    release = window.__a11y ? window.__a11y.isolate(detail) : null;
    tl?.kill();
    measure();
    placeholder(i);
    flown = k;
    closeBtn.focus({ preventScroll: true });
    if (!window.gsap || reduce) { dim.v = 0.7; return; }
    small = from || centred();
    fold.t = 1;
    paintFold();
    tl = gsap.timeline()
      .fromTo(card, { opacity: from ? 1 : 0, boxShadow: "0 0 0 rgba(0,0,0,0)" }, { opacity: 1, duration: 0.3, ease: "power1.out" }, 0)
      .to(fold, { t: 0, duration: 1.1, ease: "power4.out", onUpdate: paintFold }, 0)
      .to(card, { boxShadow: "0 34px 80px rgba(0,0,0,.34)", duration: 0.5, ease: "power2.out" }, 0.7)
      .to(dim, { v: 0.7, duration: 0.7, ease: "power2.out" }, 0)
      // (opacity, not visibility: the close button keeps keyboard focus the whole way)
      .fromTo(words, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: "power3.out" }, 0.4);
  }
  function close() {
    if (openIdx < 0) return;
    const finish = () => {
      detail.hidden = true;
      flown = -1;
      openIdx = -1;
      dim.v = 0;
      fold.t = 0;
      art.style.backgroundImage = "";
      if (window.gsap) gsap.set([card, ...words], { clearProps: "transform,clipPath,boxShadow,opacity,visibility" });
      if (release) { release(); release = null; }       // before focusing: an inert opener can't take focus
      opener?.focus?.({ preventScroll: true });
    };
    if (!window.gsap || reduce) { finish(); return; }
    tl?.kill();
    // re-measure from where the card is now (the page may have scrolled while it was open)
    const t = fold.t;
    measure();
    const back = field ? field.rectOf(flown) : null;      // where its small painting is now (the field holds still while open)
    small = back || centred();
    fold.t = t;
    paintFold();
    tl = gsap.timeline({ onComplete: finish })
      .to(words, { y: 8, opacity: 0, duration: 0.22, stagger: { each: 0.03, from: "end" }, ease: "power2.in" }, 0)
      .to(card, { boxShadow: "0 0 0 rgba(0,0,0,0)", duration: 0.3, ease: "power2.in" }, 0)
      .to(fold, { t: 1, duration: 1.05, ease: "power3.inOut", onUpdate: paintFold }, 0.1)
      .to(dim, { v: 0, duration: 0.9, ease: "power2.inOut" }, 0.15);
    // landed: the painting on the ring shows again under the card, and the card melts into it
    if (back) tl.add(() => { flown = -1; }, 1.15).to(card, { opacity: 0, duration: 0.18, ease: "power1.out" }, 1.15);
    else tl.to(card, { opacity: 0, duration: 0.35, ease: "power2.in" }, 0.6);
  }
  closeBtn.addEventListener("click", close);
  detail.addEventListener("click", (e) => { if (!card.contains(e.target)) close(); });
  // while a painting is open: Escape closes it (wherever focus is), Tab stays on its one button
  window.addEventListener("keydown", (e) => {
    if (openIdx < 0) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    if (e.key === "Tab") { e.preventDefault(); closeBtn.focus(); }
  });
  // the index buttons open a painting from wherever its card is (or from the middle)
  const openFromField = (i) => { const k = field ? field.nearestOf(i) : -1; open(i, field ? field.rectOf(k) : null, k); };
  buttons.forEach((b, i) => b.addEventListener("click", () => openFromField(i)));


  /* ---------- the ring of words: 3D CSS, turning with the cylinder ---------- */
  const ring = section.querySelector(".muse__ring");
  const spin = ring?.querySelector(".muse__spin");
  const PHRASE = "look closer · feel the light · make your own · ";
  const letters = spin ? [...PHRASE].map((ch, i) => {
    const b = document.createElement("b");
    b.textContent = ch;
    b.style.setProperty("--r", `${(i / PHRASE.length) * 360}deg`);
    spin.appendChild(b);
    return b;
  }) : [];
  const sizeRing = () => {
    if (!letters.length) return;
    // the letters sit about one character apart round the circle
    const ch = parseFloat(getComputedStyle(letters[0]).fontSize) * 0.74;
    ring.style.setProperty("--R", `${((ch * PHRASE.length) / (2 * Math.PI)).toFixed(1)}px`);
  };
  sizeRing();
  const facing = [];
  function turnRing(deg) {
    if (!spin) return;
    spin.style.setProperty("--a", `${deg.toFixed(2)}deg`);
    // letters on the far side fade back, so it reads as a ring
    letters.forEach((b, i) => {
      const f = Math.cos(((deg + (i / PHRASE.length) * 360) * Math.PI) / 180);
      const v = (f > 0 ? 1 : 0.14 + 0.1 * (1 + f)).toFixed(2);
      if (facing[i] !== v) { facing[i] = v; b.style.opacity = v; }
    });
  }
  turnRing(-20);

  /* ---------- WebGL ---------- */
  // a see-through canvas: the section's own background (which blends into its neighbours) shows behind the paintings
  const opts = { alpha: true, antialias: perf.level > 0, depth: true, premultipliedAlpha: true };
  const gl2 = canvas.getContext("webgl2", opts);
  const gl = gl2 || canvas.getContext("webgl", opts);
  const inst = gl2 ? null : gl?.getExtension("ANGLE_instanced_arrays");
  const fallback = () => { section.classList.add("is-fallback"); canvas.style.display = "none"; };
  if (!gl || (!gl2 && !inst)) { fallback(); return; }
  const divisor = (loc, d) => (gl2 ? gl2.vertexAttribDivisor(loc, d) : inst.vertexAttribDivisorANGLE(loc, d));

  const VS = `
attribute vec2 aCorner;   // -0.5 … 0.5 across and up the painting
attribute vec4 aPlace;    // angle round the cylinder, height, radius, id
attribute vec4 aSize;     // width, height (world units); the painting's size in the atlas (px)
attribute vec2 aUv;       // the painting's top-left corner in the atlas (px)
attribute float aLift;    // 0 → 1 as it's hovered (eased in JS)
uniform float uRot, uPitch, uFx, uFy, uYS, uSS, uTime, uBob, uHidden;
uniform vec2 uPx;         // one atlas pixel in uv
varying vec2 vUv;
varying float vFog;
void main() {
  float id = aPlace.w;
  float r = aPlace.z - aLift * 0.9;                       // the hovered painting comes toward you
  float k = abs(id - uHidden) < 0.5 ? 0.0 : uSS;         // (size; 0 = the opened one has flown out)
  // bent round the cylinder: across the painting is along its arc
  float a = aPlace.x + uRot + aCorner.x * aSize.x * k / r;
  float y = aPlace.y * uYS + aCorner.y * aSize.y * k + sin(uTime * 0.6 + id * 1.7) * 0.12 * uBob;
  vec3 p = vec3(r * sin(a), y, -r * cos(a));
  float c = cos(uPitch), s = sin(uPitch);
  p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);    // the camera tilts toward the pointer
  float n = 0.3, f = 40.0;
  gl_Position = vec4(p.x * uFx, p.y * uFy, p.z * (f + n) / (n - f) + 2.0 * f * n / (n - f), -p.z);
  // the whole painting, corner to corner
  vUv = (aUv + vec2(0.5 + aCorner.x, 0.5 - aCorner.y) * aSize.zw) * uPx;
  vFog = smoothstep(7.2, 9.6, r) * 0.3;                  // the farthest melt a little into the paper
}`;
  const FS = `
precision mediump float;
uniform sampler2D uTex;
uniform float uDim;
varying vec2 vUv;
varying float vFog;
void main() {
  // premultiplied: the whole field fades to see-through while a painting is open
  gl_FragColor = texture2D(uTex, vUv) * (1.0 - vFog) * (1.0 - uDim);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { fallback(); return; }
  gl.useProgram(prog);
  const U = {};
  ["uRot", "uPitch", "uFx", "uFy", "uYS", "uSS", "uTime", "uBob", "uHidden", "uPx", "uTex", "uDim"].forEach((k) => (U[k] = gl.getUniformLocation(prog, k)));

  /* ---------- the paintings round the cylinder ---------- */
  // each painting evenly round the circle, in three bands of height that alternate, at its own distance
  // and size, in its own proportions. A second round, hung between the first, is only
  // drawn on tall screens, whose narrow view would otherwise show just a handful
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const TAU = Math.PI * 2, BANDS = [2.0, -0.4, -2.65];
  const cards = [...P, ...P].map((p, j) => {
    const i = j % P.length, round = j < P.length ? 0 : 1;
    const ratio = P[i].ratio;
    const base = 1.6 + rnd() * 0.8;
    return {
      a: ((i + round * 0.5) / P.length) * TAU + (rnd() - 0.5) * 0.08,
      y: BANDS[(i + round * 2) % 3] + (rnd() - 0.5) * 0.7,
      r: 5.2 + rnd() * 3.2,
      w: base * Math.sqrt(ratio), h: base / Math.sqrt(ratio),           // (every painting about the same area)
      art: i, id: j,
    };
  });
  const per = new Float32Array(cards.length * 10);
  cards.forEach((c, k) => { const b = P[c.art].box; per.set([c.a, c.y, c.r, c.id, c.w, c.h, b.w, b.h, b.x, b.y], k * 10); });
  const lifts = new Float32Array(cards.length);             // per painting, eased toward 1 while hovered
  // a strip of thin columns, so the painting can bend round the cylinder
  const SEG = perf.pick(10, 16, 24);
  const strip = [];
  for (let s = 0; s < SEG; s += 1) {
    const x0 = s / SEG - 0.5, x1 = (s + 1) / SEG - 0.5;
    strip.push(x0, -0.5, x1, -0.5, x0, 0.5, x0, 0.5, x1, -0.5, x1, 0.5);
  }
  const VERTS = SEG * 6;
  const drawInstanced = (n) => (gl2 ? gl2.drawArraysInstanced(gl.TRIANGLES, 0, VERTS, n) : inst.drawArraysInstancedANGLE(gl.TRIANGLES, 0, VERTS, n));
  const attr = (name, buf, size, stride, offset, div) => {
    const loc = gl.getAttribLocation(prog, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
    divisor(loc, div);
  };
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, per, gl.STATIC_DRAW);
  attr("aCorner", qb, 2, 0, 0, 0);
  attr("aPlace", ib, 4, 40, 0, 1);
  attr("aSize", ib, 4, 40, 16, 1);
  attr("aUv", ib, 2, 40, 32, 1);
  const lb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferData(gl.ARRAY_BUFFER, lifts, gl.DYNAMIC_DRAW);
  attr("aLift", lb, 1, 0, 0, 1);
  gl.uniform2f(U.uPx, 1 / (COLS * CELL), 1 / (ROWS * CELL));
  gl.uniform1f(U.uBob, reduce ? 0 : 1);
  gl.uniform1i(U.uTex, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  /* ---------- the atlas (decoded off the main thread; the low tier gets the half-size one) ---------- */
  let ready = false;
  const tex = gl.createTexture();
  const url = ATLAS_URL;
  (window.createImageBitmap
    ? fetch(url).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: "premultiply" }))
    : new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; })
  ).then((pic) => {
    let src = pic;
    if (!gl2) {                                            // WebGL1 only mipmaps power-of-two textures: stretch it to one
      const c = document.createElement("canvas");
      c.width = 2048; c.height = 2048;
      c.getContext("2d").drawImage(pic, 0, 0, 2048, 2048);
      src = c;
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    pic.close?.();
    ready = true;
  }, fallback);

  /* ---------- size + lens: very wide (~110° across) on landscape screens, so the edges stretch and bend ---------- */
  let W = 1, H = 1, fx = 1, fy = 1, ys = 1, ss = 1, shown = P.length;   // shown: how many cards are drawn
  const resize = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, perf.pick(1, 1.5, 2));
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const aspect = W / H;
    const tanV = aspect >= 1 ? Math.max(0.72, 1.45 / aspect) : 1.2;
    fy = 1 / tanV; fx = fy / aspect;
    // (tall screens: the bands spread up and down and the paintings grow, so a narrow view stays full)
    ys = aspect < 1 ? 1.9 : 1;
    ss = aspect < 1 ? 1.3 : 1;
    shown = aspect < 1 ? cards.length : P.length;
    gl.uniform1f(U.uFx, fx); gl.uniform1f(U.uFy, fy); gl.uniform1f(U.uYS, ys); gl.uniform1f(U.uSS, ss);
    sizeRing();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  window.addEventListener("perftier", resize);

  /* ---------- where a painting is on screen (the shader's maths, in JS) ---------- */
  let rot = 0, pitch = 0, time = 0;
  const bob = (c) => (reduce ? 0 : Math.sin(time * 0.6 + c.id * 1.7) * 0.12);
  function project(a, y, r) {
    const x = r * Math.sin(a), z = -r * Math.cos(a);
    const c = Math.cos(pitch), s = Math.sin(pitch);
    const y2 = c * y - s * z, z2 = s * y + c * z;
    if (-z2 < 0.3) return null;
    return [((x * fx) / -z2 + 1) / 2 * W, (1 - (y2 * fy) / -z2) / 2 * H];
  }
  function rectAt(c) {
    let l = Infinity, t = Infinity, rr = -Infinity, b = -Infinity;
    for (let i = 0; i <= 8; i += 1) {
      const a = c.a + rot + ((i / 8 - 0.5) * c.w * ss) / c.r;
      for (const v of [-0.5, 0.5]) {
        const q = project(a, c.y * ys + v * c.h * ss + bob(c), c.r);
        if (!q) return null;
        l = Math.min(l, q[0]); rr = Math.max(rr, q[0]); t = Math.min(t, q[1]); b = Math.max(b, q[1]);
      }
    }
    return { left: l, top: t, width: rr - l, height: b - t };
  }
  // the nearest painting under a point: cast the pointer's ray onto each painting's own cylinder
  function pick(px, py) {
    const dx = ((px / W) * 2 - 1) / fx, dy = -((py / H) * 2 - 1) / fy;
    const c = Math.cos(pitch), s = Math.sin(pitch);
    const wy = c * dy - s, wz = -s * dy - c, hl = Math.hypot(dx, wz);
    let hit = -1, near = Infinity;
    cards.forEach((card, k) => {
      if (k >= shown) return;
      const t = card.r / hl;
      const ang = Math.atan2(t * dx, -t * wz);
      const d = Math.atan2(Math.sin(ang - card.a - rot), Math.cos(ang - card.a - rot));
      if (Math.abs(d * card.r) <= (card.w * ss) / 2 && Math.abs(t * wy - card.y * ys - bob(card)) <= (card.h * ss) / 2 && card.r < near) { near = card.r; hit = k; }
    });
    return hit;
  }
  // the nearest drawn card of painting i that's wholly on screen (to fly an index pick out of)
  function nearestOf(i) {
    let best = -1;
    cards.forEach((c, k) => {
      if (k >= shown || c.art !== i) return;
      const r = rectAt(c);
      if (r && r.left > 0 && r.top > 0 && r.left + r.width < W && r.top + r.height < H && (best < 0 || c.r < cards[best].r)) best = k;
    });
    return best;
  }
  const rectOf = (k) => {
    const r = k >= 0 ? rectAt(cards[k]) : null;
    if (!r) return null;
    const o = canvas.getBoundingClientRect();
    return { left: r.left + o.left, top: r.top + o.top, width: r.width, height: r.height };
  };

  /* ---------- pointer: tilt toward it, drag to spin (with momentum), hover + click ---------- */
  const ptr = { x: 0, y: 0, in: false, down: false, sx: 0, lx: 0, moved: false };
  const turn = { a: 0, v: 0 };                             // drift + drag, and the drag's momentum
  let hover = -1;
  const local = (e) => { const o = canvas.getBoundingClientRect(); return [e.clientX - o.left, e.clientY - o.top]; };
  canvas.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    ptr.x = x; ptr.y = y; ptr.in = true;
    if (ptr.down) {
      const dx = x - ptr.lx;
      ptr.lx = x;
      if (Math.abs(x - ptr.sx) > 6) { ptr.moved = true; section.classList.add("is-dragging"); }
      const k = (1.6 * 2 * Math.atan(1 / fx)) / W;         // 1.6× the lens's angle per pixel: a quick, light spin
      turn.a += dx * k; turn.v = dx * k * 60;
    }
  });
  canvas.addEventListener("pointerdown", (e) => {
    const [x] = local(e);
    Object.assign(ptr, { down: true, sx: x, lx: x, moved: false });
    turn.v = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ }
  });
  const up = (e) => {
    if (!ptr.down) return;
    ptr.down = false;
    section.classList.remove("is-dragging");
    if (ptr.moved || e.type === "pointercancel") return;
    const [x, y] = local(e);
    const k = pick(x, y);
    if (k >= 0) open(cards[k].art, rectOf(k), k);
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", () => { ptr.in = false; });

  /* ---------- loop ---------- */
  let raf = 0, last = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    // drift + momentum + the page's scroll + a little pointer tilt; all of it holds still while a
    // painting is open, so the big card flies back into exactly the spot it came from
    if (openIdx < 0) {
      if (!reduce) turn.a += dt * 0.07;
      if (!ptr.down) { turn.a += turn.v * dt; turn.v *= Math.exp(-dt * 1.8); }
      const r = section.getBoundingClientRect();
      const scroll = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
      const fine = ptr.in && !ptr.down && !reduce;
      const tRot = turn.a - scroll * 0.9 + (fine ? (ptr.x / W - 0.5) * 0.16 : 0);
      const tPitch = fine ? (ptr.y / H - 0.5) * 0.12 : 0;
      const k = 1 - Math.exp(-dt * 3.5);
      rot += (tRot - rot) * k; pitch += (tPitch - pitch) * k;
      time += dt;
      turnRing((rot * 180) / Math.PI * 1.6 - 20);
    }
    // hover: the painting under a resting pointer comes forward (and its full picture starts loading)
    const h = ptr.in && !ptr.down && openIdx < 0 ? pick(ptr.x, ptr.y) : -1;
    if (h !== hover) { hover = h; section.classList.toggle("is-over-card", h >= 0); if (h >= 0) preload(cards[h].art); }
    let moved = false;
    const e = 1 - Math.exp(-dt * 7);
    for (let k = 0; k < shown; k += 1) {
      const d = (k === hover ? 1 : 0) - lifts[k];
      if (Math.abs(d) > 1e-4) { lifts[k] += d * e; moved = true; }
    }
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!ready) return;
    if (moved) { gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lifts); }
    gl.uniform1f(U.uRot, rot);
    gl.uniform1f(U.uPitch, pitch);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uDim, dim.v);
    gl.uniform1f(U.uHidden, flown >= 0 ? cards[flown].id : -1);
    drawInstanced(shown);
  };
  new IntersectionObserver(([e]) => {
    perf.active("muses", e.isIntersecting);
    if (e.isIntersecting && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(section);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (raf) cancelAnimationFrame(raf); raf = 0; fallback(); });

  field = { rectOf, nearestOf };
  section.__muses = { open: openFromField, close, pick, cards, lens: () => ({ W, H, fx, fy, ys, ss, rot, pitch }), rectOf };
})();
