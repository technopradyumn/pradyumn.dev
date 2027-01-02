/* Project reel — a port of React Bits' FlexCarousel to plain WebGL2 (no React, no ogl).
   The cards are drawn into an offscreen texture, then one full-screen pass bends that row through an
   invisible tilted "glass" lens: the row flexes where it crosses the lens edge, with a little rainbow
   split right on the bend. Drag / swipe / horizontal wheel / arrow keys move it; clicking the centred
   card opens it (the others part and it grows); the caption under it links to the live site.
   The physics and lens maths are kept as in the original. Edit ITEMS to change the projects. */
(() => {
  const section = document.querySelector(".reel");
  const container = section?.querySelector(".flex-carousel");
  if (!section || !container) return;

  /* ---------- content + settings ---------- */
  const ITEMS = ((window.SITE_DATA && window.SITE_DATA.projects) || []).map((p) => ({
    src: `assets/work/${p.slug}.webp`,
    title: p.slug === "bloomi" ? "★ Bloomi (Play Store)" : p.slug === "copyclip" ? "★ CopyClip (Play Store)" : p.title,
    subtitle: p.slug === "bloomi" ? "Main Project · Live on Play Store" : p.kind.split("·").pop().trim(),
    url: `projects/${p.slug}`,
  }));
  const S = {
    intro: "rise",
    cardHeight: 0.5,            // fraction of the reel height (also capped by the width so phones get a smaller card)
    gap: 14,
    radius: 6,
    // "liquid" preset
    lensWidth: 0.74, lensHeight: 1.18, tilt: 62, roundness: 1, bend: 0.34, reach: 0.38, curl: "twist", dispersion: 0.45, liquid: 0,
    followCursor: false,
    squeeze: 0.2,
    focusOnClick: true,
    captureWheel: false,        // a vertical wheel keeps scrolling the page; horizontal wheels / trackpads move the reel
  };

  // quality follows the site's tier (index.html): fewer rainbow-split samples + fewer pixels on weaker devices
  const perf = window.__PERF || { level: 2, pick: (l, m, h) => h };
  const TAPS = perf.pick(6, 12, 12);
  const pixelBudget = () => perf.pick(1.2e6, 2.2e6, 4.5e6);
  const INTRO_DURATION = { rise: 2.1, bloom: 1.6, spin: 2.2, deal: 1.5, fade: 0.35 };

  const wrap = (v, size) => ((((v + size / 2) % size) + size) % size) - size / 2;
  const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
  const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
  const easeOutQuint = (v) => 1 - Math.pow(1 - clamp01(v), 5);
  const easeInOut = (v) => { const t = clamp01(v); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- GL ---------- */
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  // no WebGL2 (or the context is lost later): a plain scrolling row of the same cards
  const fallback = () => {
    container.classList.add("is-fallback");
    container.innerHTML = ITEMS.map((it) => `<a href="${it.url}" target="_blank" rel="noopener"><img src="${it.src}" alt="${esc(it.title)}" width="960" height="480" loading="lazy" /><b>${esc(it.title)}</b></a>`).join("");
  };
  if (!gl) { fallback(); return; }
  canvas.setAttribute("aria-hidden", "true");
  container.prepend(canvas);

  const cardVertex = `#version 300 es
in vec2 position;
uniform vec4 uRect;
uniform vec2 uResolution;
out vec2 vLocal;
void main() {
  vLocal = vec2(position.x, -position.y) * uRect.zw;
  vec2 px = uRect.xy + vLocal;
  gl_Position = vec4(px.x / uResolution.x * 2.0 - 1.0, 1.0 - px.y / uResolution.y * 2.0, 0.0, 1.0);
}`;
  const cardFragment = `#version 300 es
precision highp float;
uniform sampler2D tMap;
uniform vec2 uSize;
uniform vec2 uImage;
uniform float uRadius;
uniform float uAlpha;
uniform float uReady;
uniform float uShift;
uniform float uDpr;
uniform vec3 uPlaceholder;
in vec2 vLocal;
out vec4 fragColor;
float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  float sd = roundedBox(vLocal, uSize * 0.5, min(uRadius, min(uSize.x, uSize.y) * 0.5));
  float mask = clamp(0.5 - sd * uDpr, 0.0, 1.0);
  vec2 local = vLocal / uSize + 0.5;
  float cardAspect = uSize.x / uSize.y;
  float imageAspect = uImage.x / max(uImage.y, 1.0);
  vec2 scale = imageAspect > cardAspect ? vec2(cardAspect / imageAspect, 1.0) : vec2(1.0, imageAspect / cardAspect);
  scale /= 1.08;
  vec2 uv = vec2(local.x, 1.0 - local.y);
  uv = (uv - 0.5) * scale + 0.5;
  uv.x += uShift * (1.0 - scale.x) * 0.5;
  vec3 image = texture(tMap, uv).rgb;
  vec3 color = mix(uPlaceholder, image, uReady);
  float alpha = mask * uAlpha;
  fragColor = vec4(color * alpha, alpha);
}`;
  const lensVertex = `#version 300 es
in vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;
  const lensFragment = `#version 300 es
precision highp float;
uniform sampler2D tScene;
uniform vec2 uResolution;
uniform float uDpr;
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uAngle;
uniform float uExponent;
uniform float uInner;
uniform float uOuter;
uniform float uFlow;
uniform float uCurl;
uniform float uDispersion;
uniform float uStrength;
uniform float uSceneAlpha;
out vec4 fragColor;
void main() {
  vec2 frag = gl_FragCoord.xy / uDpr;
  vec2 uv = frag / uResolution;
  vec2 rel = frag - vec2(uCenter.x, uResolution.y - uCenter.y);
  float ca = cos(uAngle);
  float sa = sin(uAngle);
  vec2 local = vec2(ca * rel.x + sa * rel.y, -sa * rel.x + ca * rel.y);
  vec2 k = max(abs(local) / uHalf, vec2(1e-5));
  float nd = pow(pow(k.x, uExponent) + pow(k.y, uExponent), 1.0 / uExponent);
  vec2 grad = pow(k, vec2(uExponent - 1.0)) * sign(local) / uHalf * pow(nd, 1.0 - uExponent);
  float glen = max(length(grad), 1e-6);
  float edge = (nd - 1.0) / glen;
  vec2 outward = grad / glen;
  vec2 normal = vec2(ca * outward.x - sa * outward.y, sa * outward.x + ca * outward.y);
  vec2 along = vec2(-normal.y, normal.x);
  float t = clamp((edge + uInner) / (uInner + uOuter), 0.0, 1.0);
  float ramp = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  float slope = 16.0 * t * t * (1.0 - t) * (1.0 - t);
  float reachX = rel.x / (uResolution.x * 0.5);
  float side = smoothstep(0.02, 0.3, abs(reachX)) * (uCurl == 0.0 ? sign(reachX) : uCurl);
  float lift = ramp * side * uFlow * uStrength;
  vec2 swirl = along * along.y * side * slope * uFlow * uStrength * 0.35;
  vec2 drift = vec2(0.0, -lift) - swirl;
  vec2 shifted = uv + drift / uResolution;
  vec2 texels = uResolution * uDpr;
  vec2 gx = dFdx(shifted);
  vec2 gy = dFdy(shifted);
  gx *= min(1.0, 3.0 / max(length(gx * texels), 1e-4));
  gy *= min(1.0, 3.0 / max(length(gy * texels), 1e-4));
  vec4 color = textureGrad(tScene, shifted, gx, gy);
  vec2 spread = vec2(0.0, side * slope * uFlow * uStrength) / uResolution * uDispersion;
  float spreadPx = length(spread * texels);
  if (color.a > 0.002 && spreadPx > 0.25) {
    vec3 base = color.rgb / color.a;
    vec3 sumColor = vec3(0.0);
    vec3 sumWeight = vec3(0.0);
    for (int i = 0; i < ${TAPS}; i++) {
      float s = (float(i) + 0.5) / float(${TAPS});
      vec4 c = textureGrad(tScene, shifted + spread * (s - 0.5), gx, gy);
      vec3 w = max(1.0 - abs(vec3(s) - vec3(0.15, 0.5, 0.85)) * 2.6, 0.0) * c.a;
      sumColor += c.rgb * (w / max(c.a, 0.002));
      sumWeight += w;
    }
    vec3 split = mix(base, sumColor / max(sumWeight, vec3(1e-4)), clamp(sumWeight * 2.0, 0.0, 1.0));
    color.rgb = mix(color.rgb, clamp(split, 0.0, 1.0) * color.a, smoothstep(0.25, 1.5, spreadPx));
  }
  fragColor = color * uSceneAlpha;
}`;

  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p, u, pos: gl.getAttribLocation(p, "position") };
  };
  const card = compile(cardVertex, cardFragment);
  const lensProg = compile(lensVertex, lensFragment);

  const makeVao = (prog, data) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(prog.pos);
    gl.vertexAttribPointer(prog.pos, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return vao;
  };
  const quad = makeVao(card, [-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);   // triangle strip
  const tri = makeVao(lensProg, [-1, -1, 3, -1, -1, 3]);                       // full-screen triangle

  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
  const placeholderTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, placeholderTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));

  // scene render target (mipmapped so the lens can sample it smoothly where it stretches)
  const sceneTex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  let targetW = 2, targetH = 2;
  const sizeTarget = (w, h) => {
    targetW = w; targetH = h;
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  gl.clearColor(0, 0, 0, 0);
  gl.disable(gl.DEPTH_TEST);

  /* ---------- captions (DOM) ---------- */
  const caption = document.createElement("div");
  caption.className = "flex-carousel__caption";
  caption.hidden = true;
  caption.innerHTML = `<span class="flex-carousel__title" aria-hidden="true"></span>
    <span class="flex-carousel__count" aria-hidden="true"><span class="flex-carousel__digits"></span><span class="flex-carousel__slash">/</span><span>${String(ITEMS.length).padStart(2, "0")}</span></span>
    <a class="flex-carousel__link" href="${esc(ITEMS[0]?.url || "/projects")}" target="_blank" rel="noopener">Open live site ↗</a>`;
  const live = document.createElement("div");
  live.className = "flex-carousel__live";
  live.setAttribute("aria-live", "polite");
  live.setAttribute("aria-atomic", "true");
  container.append(caption, live);

  const countEl = caption.querySelector(".flex-carousel__count");
  const digitsEl = caption.querySelector(".flex-carousel__digits");
  const linkEl = caption.querySelector(".flex-carousel__link");
  linkEl.addEventListener("pointerdown", (e) => e.stopPropagation());
  linkEl.addEventListener("pointerup", (e) => e.stopPropagation());
  const reelDigits = String(ITEMS.length).padStart(2, "0").length;
  digitsEl.innerHTML = Array.from({ length: Math.max(2, reelDigits) }, () =>
    `<span class="flex-carousel__digit"><span class="flex-carousel__reel">${"0123456789".split("").map((n) => `<span>${n}</span>`).join("")}</span></span>`).join("");
  const reels = [...digitsEl.querySelectorAll(".flex-carousel__reel")];

  const setActive = (i) => {
    const it = ITEMS[i];
    const t = document.createElement("span");                 // a fresh node restarts the title animation
    t.className = "flex-carousel__title";
    t.setAttribute("aria-hidden", "true");
    t.innerHTML = `${esc(it.title)}${it.subtitle ? `<span class="flex-carousel__subtitle">${esc(it.subtitle)}</span>` : ""}`;
    caption.replaceChild(t, caption.querySelector(".flex-carousel__title"));
    String(i + 1).padStart(reels.length, "0").split("").forEach((d, k) => { reels[k].style.transform = `translateY(${-Number(d) * 10}%)`; });
    linkEl.href = it.url;
    linkEl.setAttribute("aria-label", `Open live site: ${it.title}`);   // (starts with the visible words, for voice control)
    live.textContent = `${it.title}, ${i + 1} of ${ITEMS.length}`;
  };
  const setRevealed = () => { caption.hidden = false; };
  const setFocusOpen = (open) => { if (open) countEl.setAttribute("data-hidden", ""); else countEl.removeAttribute("data-hidden"); };

  /* ---------- engine state ---------- */
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let slots = [];
  // the canvas bleeds BLEED × the reel's height above and below it, so cards bent by the lens aren't cut
  // off at the reel's edges (reel.css sizes the canvas to match); boxH is the reel itself
  const BLEED = 0.32;
  let width = 1, height = 1, boxH = 1, bleedPx = 0, dpr = 1;
  let pos = 0, vel = 0, goal = 0, mode = "spring", wheelAt = 0;
  let raf = 0, last = performance.now();
  let visible = false, inView = false, dirty = true, activeIndex = -1, dead = false;
  let deform = 0, deformVel = 0, layout = null, resnap = false, hover = "", lift = 1, energy = 0, lastPos = 0;
  const lens = { x: 0, y: 0, vx: 0, vy: 0, ready: false };
  const pointer = { x: 0, y: 0, over: false, down: false, id: -1, startX: 0, startY: 0, startPos: 0, dragging: false, touch: false, samples: [] };
  const introState = { kind: "none", t: 0, running: false, done: false, readyAt: 0 };
  const focus = { index: -1, pending: -1, t: 0, v: 0, target: 0 };
  let instances = [];

  const loadSlot = (item, index) => {
    const slot = { item, index, texture: placeholderTex, aspect: 2, loaded: false, failed: false, ready: 0, color: [0.5, 0.5, 0.5], image: [1, 1] };
    const image = new Image();
    image.decoding = "async";
    // decode() decodes off the main thread first, so the texture upload below doesn't have to
    const upload = () => {
      if (dead) return;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      slot.texture = tex;
      slot.image = [image.naturalWidth || 1, image.naturalHeight || 1];
      slot.aspect = slot.image[0] / slot.image[1];
      try {
        const probe = document.createElement("canvas");
        probe.width = probe.height = 8;
        const ctx = probe.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(image, 0, 0, 8, 8);
        const d = ctx.getImageData(0, 0, 8, 8).data;
        const avg = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) { avg[0] += d[i]; avg[1] += d[i + 1]; avg[2] += d[i + 2]; }
        slot.color = avg.map((v) => v / 64 / 255);
      } catch { /* keep grey */ }
      slot.loaded = true;
      dirty = true;
      start();
    };
    const fail = () => { slot.failed = true; dirty = true; start(); };
    image.src = item.src;
    if (image.decode) image.decode().then(upload, fail);
    else { image.onload = upload; image.onerror = fail; }
    return slot;
  };

  const cardHeightPx = () => Math.max(24, Math.min(S.cardHeight * boxH, width * 0.34));
  const metrics = () => {
    const cardH = cardHeightPx();
    const widths = slots.map((slot) => slot.aspect * cardH);
    const centers = [];
    let cursor = 0;
    for (let i = 0; i < widths.length; i++) { centers.push(cursor + widths[i] / 2); cursor += widths[i] + S.gap; }
    return { cardH, widths, centers, gap: S.gap, loop: Math.max(cursor, 1) };
  };
  const nearest = (m, at) => {
    let best = 0, bestDist = Infinity;
    for (let i = 0; i < m.centers.length; i++) {
      const dist = Math.abs(wrap(m.centers[i] - at, m.loop));
      if (dist < bestDist) { bestDist = dist; best = i; }
    }
    return best;
  };
  const snapPoint = (m, at) => at + wrap(m.centers[nearest(m, at)] - at, m.loop);
  const remap = (from, to, at) => {
    const i = nearest(from, at);
    const offset = wrap(at - from.centers[i], from.loop);
    const cycles = Math.round((at - offset - from.centers[i]) / from.loop);
    return cycles * to.loop + to.centers[i] + offset * (to.widths[i] / from.widths[i]);
  };
  const step = (m, delta) => {
    let at = snapPoint(m, goal);
    let index = nearest(m, at);
    const n = m.centers.length;
    for (let k = 0; k < Math.abs(delta); k++) {
      const next = (index + (delta > 0 ? 1 : n - 1)) % n;
      at += delta > 0 ? m.widths[index] / 2 + m.gap + m.widths[next] / 2 : -(m.widths[next] / 2 + m.gap + m.widths[index] / 2);
      index = next;
    }
    goal = at; mode = "spring"; dirty = true; start();
  };
  const goTo = (m, index) => {
    const i = ((index % m.centers.length) + m.centers.length) % m.centers.length;
    goal += wrap(m.centers[i] - goal, m.loop);
    mode = "spring"; dirty = true; start();
  };
  const openFocus = (index) => { focus.index = index; focus.pending = -1; focus.target = 1; setFocusOpen(true); dirty = true; start(); };
  const closeFocus = () => {
    focus.pending = -1;
    if (focus.target === 0) return false;
    focus.target = 0; setFocusOpen(false); dirty = true; start();
    return true;
  };
  const skipIntro = () => { if (introState.running) introState.t = 1; };

  const introEffects = () => {
    const t = introState.running ? introState.t : introState.done ? 1 : 0;
    const e = { sceneAlpha: 1, strength: 1, card: null };
    if (!introState.done && !introState.running) { e.sceneAlpha = 0; e.strength = 0; return e; }
    if (t >= 1) return e;
    const kind = introState.kind;
    if (kind === "rise") {
      e.strength = easeInOut((t - 0.3) / 0.65);
      e.card = (rel) => {
        const delay = Math.min(Math.abs(rel) / (width * 0.6), 1) * 0.34;
        const local = clamp01((t - delay) / 0.6);
        return { alpha: clamp01(local * 4), x: 0, y: (1 - easeOutQuint(local)) * height * 0.62, scale: 0.5 + 0.5 * easeInOut((local - 0.18) / 0.82) };
      };
    } else if (kind === "bloom") {
      e.strength = easeInOut((t - 0.2) / 0.8);
      e.card = (rel) => {
        const delay = Math.min(Math.abs(rel) / (width * 0.6), 1) * 0.25;
        const local = easeOut((t - delay) / 0.55);
        return { alpha: local, x: 0, y: 0, scale: 0.92 + 0.08 * local };
      };
    } else if (kind === "spin") {
      e.sceneAlpha = easeOut(t / 0.25);
      e.strength = easeOut((t - 0.55) / 0.45);
    } else if (kind === "deal") {
      e.strength = easeOut((t - 0.45) / 0.5);
      e.card = (rel) => {
        const spread = Math.min(Math.abs(rel) / (width * 0.6), 1) * 0.3;
        const local = easeOut((t - 0.12 - spread) / 0.5);
        return { alpha: easeOut((t - spread) / 0.12), x: -rel * (1 - local), y: 0, scale: 1 };
      };
    } else {
      e.sceneAlpha = easeOut(t);
      e.strength = easeOut(t);
    }
    return e;
  };
  const beginIntro = (m) => {
    const kind = reducedMotion && S.intro !== "none" ? "fade" : S.intro;
    introState.kind = INTRO_DURATION[kind] ? kind : "none";
    introState.running = introState.kind !== "none";
    introState.done = !introState.running;
    introState.t = 0;
    if (introState.done) setRevealed();
    if (introState.kind === "spin") { const d = m.loop * 1.6 + width; pos = goal + d; vel = -d * 3; mode = "spring"; }
  };

  const resize = () => {
    width = Math.max(1, container.clientWidth);
    boxH = Math.max(1, container.clientHeight);
    bleedPx = Math.round(boxH * BLEED);
    height = boxH + bleedPx * 2;
    // phones: a wider glass so its edge falls on the side cards, not across the centred one
    const small = width < 700;
    S.lensWidth = small ? 1.12 : 0.74;
    S.lensHeight = small ? 1.7 : 1.18;
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(pixelBudget() / (width * height)));
    canvas.width = Math.max(2, Math.round(width * dpr));
    canvas.height = Math.max(2, Math.round(height * dpr));
    sizeTarget(canvas.width, canvas.height);
    container.style.setProperty("--flex-carousel-half", `${(cardHeightPx() / boxH) * 50}%`);   // keeps the caption under the card
    dirty = true;
    start();
  };

  /* ---------- draw ---------- */
  const drawCard = (slot, d) => {
    gl.bindTexture(gl.TEXTURE_2D, slot.texture);
    gl.uniform4f(card.u.uRect, d.x, d.y, d.cw + 2, d.ch + 2);
    gl.uniform2f(card.u.uSize, d.cw, d.ch);
    gl.uniform2f(card.u.uImage, slot.image[0], slot.image[1]);
    gl.uniform1f(card.u.uAlpha, d.alpha);
    gl.uniform1f(card.u.uReady, slot.ready);
    gl.uniform1f(card.u.uShift, reducedMotion ? 0 : Math.max(-1, Math.min(1, d.rel / (width * 0.75))));
    gl.uniform3fv(card.u.uPlaceholder, slot.color);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const frame = (now) => {
    raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (!slots.length || dead) return;

    const m = metrics();
    const n = slots.length;
    let animating = false;

    if (resnap) { goal = snapPoint(m, goal); pos = goal; vel = 0; resnap = false; }
    else if (layout && layout.loop !== m.loop) {
      pos = remap(layout, m, pos);
      goal = remap(layout, m, goal);
      pointer.startPos = pos + (pointer.x - pointer.startX);
      animating = true;
    }
    layout = m;

    // the entrance waits until the images are in AND the reel is actually on screen
    if (!introState.running && !introState.done && inView) {
      const allSettled = slots.every((s) => s.loaded || s.failed);
      if (allSettled || now - introState.readyAt > 3500) { goal = snapPoint(m, goal); pos = goal; beginIntro(m); }
    }
    if (introState.running) {
      introState.t = Math.min(1, introState.t + dt / (INTRO_DURATION[introState.kind] || 1));
      if (introState.t >= 1) { introState.running = false; introState.done = true; setRevealed(); }
      animating = true;
    }

    if (mode === "wheel" && now - wheelAt > 150) { goal = snapPoint(m, goal); mode = "spring"; }
    if (!pointer.dragging) {
      const spinning = introState.running && introState.kind === "spin";
      const stiffness = spinning ? 9 : mode === "wheel" ? 80 : 55;
      const damping = 2 * Math.sqrt(stiffness);
      const steps = Math.ceil(dt / (1 / 240));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) { vel += (stiffness * (goal - pos) - damping * vel) * h; pos += vel * h; }
      if (Math.abs(goal - pos) < 0.05 && Math.abs(vel) < 0.5) { pos = goal; vel = 0; } else animating = true;
    } else animating = true;

    if (Math.abs(pos) > m.loop * 8) {
      const shift = Math.round(pos / m.loop) * m.loop;
      pos -= shift; goal -= shift; pointer.startPos -= shift;
    }

    const current = nearest(m, pos);
    if (current !== activeIndex) { activeIndex = current; setActive(current); }

    if (focus.pending >= 0 && mode === "spring" && Math.abs(goal - pos) < 1.5 && Math.abs(vel) < 30) {
      if (current === focus.pending) openFocus(current); else focus.pending = -1;
    }

    const travel = Math.abs(pos - lastPos) / dt;
    lastPos = pos;
    const energyTarget = reducedMotion ? 0 : Math.min(travel / 2600, 1);
    energy += (energyTarget - energy) * (1 - Math.exp(-dt / (energyTarget > energy ? 0.07 : 0.35)));
    if (energy > 0.001) animating = true;
    const liquidAmount = reducedMotion ? 0 : S.liquid;
    const push = Math.max(-1, Math.min(1, vel / 2200));
    const dK = 120, dC = 2 * Math.sqrt(dK) * 0.32;
    deformVel += (dK * (push - deform) - dC * deformVel) * dt;
    deform += deformVel * dt;
    if (Math.abs(deform) > 0.0005 || Math.abs(deformVel) > 0.005) animating = true;

    const fK = 64;
    focus.v += (fK * (focus.target - focus.t) - 2 * Math.sqrt(fK) * focus.v) * dt;
    focus.t += focus.v * dt;
    if (Math.abs(focus.target - focus.t) < 0.0005 && Math.abs(focus.v) < 0.001) { focus.t = focus.target; focus.v = 0; } else animating = true;
    const focusAmount = clamp01(focus.t);
    const focusEase = easeInOut(focusAmount);
    const focusW = focus.index >= 0 && focus.index < n ? m.widths[focus.index] : m.cardH;
    const focusScale = Math.max(1, Math.min(1.3, (boxH * 0.84) / m.cardH, (width * 0.92) / focusW));
    const nextLift = 1 + (focusScale - 1) * focusEase;
    if (Math.abs(nextLift - lift) > 0.0005) { lift = nextLift; container.style.setProperty("--flex-carousel-lift", lift.toFixed(4)); }

    const effects = introEffects();
    const homeX = width / 2, homeY = height / 2;
    const follow = S.followCursor && pointer.over && !pointer.dragging && !pointer.touch && focus.target === 0;
    const aimX = follow ? pointer.x : homeX, aimY = follow ? pointer.y : homeY;
    if (!lens.ready) { lens.x = homeX; lens.y = homeY; lens.ready = true; }
    const lK = 110, lC = 2 * Math.sqrt(lK) * 0.8;
    lens.vx += (lK * (aimX - lens.x) - lC * lens.vx) * dt;
    lens.vy += (lK * (aimY - lens.y) - lC * lens.vy) * dt;
    lens.x += lens.vx * dt;
    lens.y += lens.vy * dt;
    if (Math.abs(aimX - lens.x) + Math.abs(aimY - lens.y) > 0.2 || Math.abs(lens.vx) + Math.abs(lens.vy) > 0.5) animating = true;

    const cardH = m.cardH;
    let halfW = (S.lensWidth * width) / 2;
    let halfH = (S.lensHeight * width) / 2;
    const squash = Math.abs(deform) * liquidAmount;
    halfW *= 1 + squash * 0.16;
    halfH *= 1 - squash * 0.08;
    const lensX = lens.x - deform * 14 * liquidAmount;

    for (const slot of slots) if (slot.loaded && slot.ready < 1) { slot.ready = Math.min(1, slot.ready + dt / 0.45); animating = true; }

    const waiting = !introState.done;
    if (dirty || animating || pointer.dragging) {
      dirty = false;
      instances = [];
      const shrink = 1 - clamp01(S.squeeze) * energy;
      const draws = [];
      for (let i = 0; i < n; i++) {
        const w = m.widths[i];
        const baseRel = wrap(m.centers[i] - pos, m.loop);
        for (let k = -3; k <= 3; k++) {
          const rel = baseRel + k * m.loop;
          if (Math.abs(rel) - w / 2 > width + 40) continue;
          const fx = effects.card ? effects.card(rel) : null;
          let x = homeX + rel + (fx ? fx.x : 0);
          let scale = shrink * (fx ? fx.scale : 1);
          let alpha = fx ? fx.alpha : 1;
          if (focusAmount > 0) {
            if (i === focus.index && Math.abs(rel) < w) scale *= 1 + (focusScale - 1) * focusEase;
            else {
              const order = Math.min(Math.abs(rel) / width, 1) * 0.25;
              const part = easeInOut(focusAmount * 1.25 - order);
              x += Math.sign(rel) * part * width * 0.7;
              alpha *= 1 - part;
            }
          }
          const cw = w * scale;
          if (alpha <= 0.001 || x + cw / 2 < -40 || x - cw / 2 > width + 40) continue;
          draws.push({ i, rel, x, y: homeY + (fx ? fx.y : 0), cw, ch: cardH * scale, alpha });
        }
      }
      draws.sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel));

      // 1 · cards → scene texture
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, targetW, targetH);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(card.p);
      gl.bindVertexArray(quad);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(card.u.tMap, 0);
      gl.uniform2f(card.u.uResolution, width, height);
      gl.uniform1f(card.u.uDpr, dpr);
      gl.uniform1f(card.u.uRadius, S.radius);
      for (const d of draws) {
        drawCard(slots[d.i], d);
        instances.push({ index: d.i, x0: d.x - d.cw / 2, x1: d.x + d.cw / 2, y0: d.y - d.ch / 2, y1: d.y + d.ch / 2 });
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.generateMipmap(gl.TEXTURE_2D);

      // 2 · lens pass → canvas
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(lensProg.p);
      gl.bindVertexArray(tri);
      const u = lensProg.u;
      gl.uniform1i(u.tScene, 0);
      gl.uniform2f(u.uResolution, width, height);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform2f(u.uCenter, lensX, lens.y);
      gl.uniform2f(u.uHalf, Math.max(halfW, 1), Math.max(halfH, 1));
      gl.uniform1f(u.uAngle, (S.tilt * Math.PI) / 180);
      gl.uniform1f(u.uExponent, 2 + Math.pow(1 - clamp01(S.roundness), 1.5) * 10);
      const spanW = Math.max(halfW, 1), spanH = Math.max(halfH, 1);
      const inner = Math.max(4, S.reach * (spanW + spanH) * 0.5);
      gl.uniform1f(u.uInner, inner);
      gl.uniform1f(u.uOuter, inner * 1.6);
      gl.uniform1f(u.uFlow, S.bend * (spanW + spanH) * 0.45);
      gl.uniform1f(u.uCurl, S.curl === "rise" ? 1 : S.curl === "fall" ? -1 : 0);
      gl.uniform1f(u.uDispersion, S.dispersion * 0.12 * (1 + Math.abs(deform) * liquidAmount * 1.2));
      gl.uniform1f(u.uStrength, effects.strength * (1 - focusEase));
      gl.uniform1f(u.uSceneAlpha, effects.sceneAlpha);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }

    let nextHover = "";
    if (pointer.over && !pointer.dragging && introState.done && S.focusOnClick) {
      const hit = instances.find((r) => pointer.x >= r.x0 && pointer.x <= r.x1 && pointer.y >= r.y0 && pointer.y <= r.y1);
      if (focus.target > 0) nextHover = "close"; else if (hit) nextHover = "open";
    }
    if (nextHover !== hover) {
      hover = nextHover;
      if (hover) container.setAttribute("data-hover", hover); else container.removeAttribute("data-hover");
    }

    if (visible && (animating || waiting || dirty || pointer.down)) raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (raf || !visible) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  /* ---------- input ---------- */
  const localPoint = (e) => { const r = container.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top + bleedPx]; };   // (canvas px)

  container.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button > 0) return;
    skipIntro();
    const [x, y] = localPoint(e);
    Object.assign(pointer, { down: true, id: e.pointerId, touch: e.pointerType === "touch", startX: x, startY: y, x, y, startPos: pos, dragging: false, samples: [{ x, t: performance.now() }] });
    if (Math.abs(vel) > 40) { goal = pos; vel = 0; }
    dirty = true; start();
  });
  container.addEventListener("pointermove", (e) => {
    const [x, y] = localPoint(e);
    pointer.x = x; pointer.y = y; pointer.over = true;
    if (pointer.down && e.pointerId === pointer.id) {
      const dx = x - pointer.startX, dy = y - pointer.startY;
      const slop = pointer.touch ? 10 : 5;
      if (!pointer.dragging) {
        if (pointer.touch && Math.abs(dy) > slop && Math.abs(dy) > Math.abs(dx)) { pointer.down = false; return; }   // vertical swipe: let the page scroll
        if (Math.abs(dx) > slop) {
          pointer.dragging = true;
          pointer.startX = x;
          pointer.startPos = pos;
          closeFocus();
          try { container.setPointerCapture(e.pointerId); } catch { /* fine */ }
          container.setAttribute("data-dragging", "");
        }
      }
      if (pointer.dragging) {
        pos = pointer.startPos - (x - pointer.startX);
        goal = pos; vel = 0;
        const now = performance.now();
        pointer.samples.push({ x, t: now });
        while (pointer.samples.length > 2 && now - pointer.samples[0].t > 100) pointer.samples.shift();
      }
    }
    dirty = true; start();
  });
  container.addEventListener("pointerup", (e) => {
    if (!pointer.down || e.pointerId !== pointer.id) return;
    pointer.down = false;
    container.removeAttribute("data-dragging");
    const m = metrics();
    if (pointer.dragging) {
      pointer.dragging = false;
      const now = performance.now();
      const first = pointer.samples[0], lastS = pointer.samples[pointer.samples.length - 1];
      let velocity = 0;
      if (first && lastS && lastS.t > first.t && now - lastS.t < 70) velocity = -((lastS.x - first.x) / (lastS.t - first.t)) * 1000;
      vel = velocity;
      const landing = snapPoint(m, pos + velocity * 0.32);
      goal = landing;
      if (Math.abs(velocity) > 400 && Math.abs(landing - pos) < 1) step(m, velocity > 0 ? 1 : -1);
      mode = "spring";
      start();
      return;
    }
    if (closeFocus()) return;
    const [x, y] = localPoint(e);
    const hit = instances.find((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
    if (!hit) return;
    if (hit.index === activeIndex && Math.abs(goal - pos) < 2) { if (S.focusOnClick) openFocus(hit.index); }
    else {
      goal = snapPoint(m, pos + ((hit.x0 + hit.x1) / 2 - width / 2));
      mode = "spring";
      if (S.focusOnClick) focus.pending = hit.index;
      start();
    }
  });
  container.addEventListener("pointerleave", () => { pointer.over = false; dirty = true; start(); });
  container.addEventListener("pointercancel", () => {
    pointer.down = false; pointer.dragging = false;
    container.removeAttribute("data-dragging");
    goal = snapPoint(metrics(), pos); mode = "spring"; start();
  });
  container.addEventListener("wheel", (e) => {
    if (e.ctrlKey || dead) return;
    let dx = e.deltaX, dy = e.deltaY;
    if (e.shiftKey && Math.abs(dx) < Math.abs(dy)) { dx = dy; dy = 0; }
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? boxH : 1;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    if (!horizontal && !S.captureWheel) return;
    e.preventDefault();
    skipIntro();
    if (closeFocus()) return;
    goal += Math.max(-120, Math.min(120, (horizontal ? dx : dy) * unit)) * 1.25;
    mode = "wheel";
    wheelAt = performance.now();
    start();
  }, { passive: false });
  container.addEventListener("keydown", (e) => {
    if (e.target !== container) return;                      // (Enter on the "Open live site" link should follow the link)
    const m = metrics();
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); skipIntro(); closeFocus(); step(m, 1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); skipIntro(); closeFocus(); step(m, -1); }
    else if (e.key === "Home") { e.preventDefault(); closeFocus(); goTo(m, 0); }
    else if (e.key === "End") { e.preventDefault(); closeFocus(); goTo(m, slots.length - 1); }
    else if (e.key === "Escape") { if (closeFocus()) e.preventDefault(); }
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (closeFocus() || activeIndex < 0) return;
      if (S.focusOnClick) openFocus(activeIndex);
    }
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  window.addEventListener("perftier", () => { if (!dead) resize(); });
  // the GPU dropped the context (driver reset / memory pressure): swap in the plain card row
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    fallback();
  });

  new ResizeObserver(() => { if (!dead) resize(); }).observe(container);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(container);
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { inView = true; start(); } }, { threshold: 0.3 }).observe(container);

  resize();
  slots = ITEMS.map(loadSlot);
  resnap = true;
  introState.readyAt = performance.now();

  // test hooks: run frames by hand (headless browsers starve requestAnimationFrame)
  section.__reel = {
    tick: (ms = 16) => { visible = true; inView = true; last = performance.now() - ms; frame(performance.now()); },
    finishIntro: () => { inView = true; skipIntro(); },
    next: () => step(metrics(), 1),
    state: () => ({ active: activeIndex, intro: introState, loaded: slots.map((s) => s.loaded), focus: focus.t }),
  };
})();
