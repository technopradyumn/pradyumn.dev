/* Branch morph lens — the React Bits "MorphSlider" melt shader (fbm displacement + RGB split),
   ported to plain WebGL and pointed at the branches. Wherever the mouse goes in the Pradyumn.dev
   section a soft round lens opens: inside it the branches melt and warp, and turn from green to
   black ink with red/blue fringes. Faster mouse = bigger lens, stronger morph; it melts away about
   half a second after the mouse stops (so no ink is ever left frozen on the branches) or leaves.
   How: each frame the three branch layers are drawn (with their exact live parallax transforms)
   into a small offscreen canvas covering just the lens area; that's uploaded as a texture and the
   shader warps and recolours it. Only that small area is ever processed, so it stays light. */
(() => {
  const section = document.querySelector(".jungle");
  const api = section?.__jungle;
  if (!section || !api) return;
  if (window.matchMedia("(pointer: coarse)").matches) return;                 // hover effect: mouse / pen only
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const perf = window.__PERF || { level: 2 };

  const { layers, stage } = api;
  const R = 170;                 // lens radius (css px)
  const PAD = 0.2;               // extra source margin around the lens, so the warp can pull from outside it
  const INK = [0.07, 0.075, 0.072];
  const PAPER = [0.949, 0.949, 0.933];   // = --page in blend.css (the section's paper colour)

  /* ---------- canvases ---------- */
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const S = R * 2;
  const canvas = document.createElement("canvas");
  canvas.className = "jungle__morph";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = canvas.height = Math.round(S * dpr);
  canvas.style.cssText = `position:absolute;left:0;top:0;width:${S}px;height:${S}px;pointer-events:none;opacity:0;will-change:transform`;
  // the lens sits in a stage-sized layer that carries the same top/bottom fade as the branches
  // (blend.css), so it melts out at the section edges instead of being cut off
  const lensLayer = document.createElement("div");
  lensLayer.className = "jungle__lens";
  lensLayer.setAttribute("aria-hidden", "true");
  lensLayer.appendChild(canvas);
  stage.appendChild(lensLayer);

  const src = document.createElement("canvas");          // the branches under the lens (+ margin)
  const SRC = S * (1 + 2 * PAD);
  src.width = src.height = Math.round(SRC * dpr);
  const sctx = src.getContext("2d");

  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return;

  const VS = `attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
  const FS = `
precision highp float;
uniform sampler2D tSrc;
uniform float uTime, uStrength, uSpeed, uPad;
uniform vec2 uVel;
uniform vec3 uInk, uPaper;
varying vec2 vUv;

float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; } return v; }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
// the branch lines are hair-thin and semi-transparent: thicken (max of a small cross) and darken them
float ink(vec2 s){
  float o = 0.0016;
  float a = texture2D(tSrc, s).a;
  a = max(a, texture2D(tSrc, s + vec2(o, 0.0)).a);
  a = max(a, texture2D(tSrc, s - vec2(o, 0.0)).a);
  a = max(a, texture2D(tSrc, s + vec2(0.0, o)).a);
  a = max(a, texture2D(tSrc, s - vec2(0.0, o)).a);
  return clamp(a * 2.8, 0.0, 1.0);
}

void main(){
  vec2 c = vUv - 0.5;
  float d = length(c) * 2.0;
  float disc = (1.0 - smoothstep(0.55, 1.0, d)) * uStrength;     // soft-edged lens
  if (disc < 0.003) { gl_FragColor = vec4(0.0); return; }

  // melt: two fbm fields push the image around (MorphSlider's "melt" transition), plus a slight
  // swirl at the centre and a smear along the direction the mouse is moving
  vec2 g = vec2(fbm(vUv * 2.4 + uTime * 0.22), fbm(vUv * 4.1 - uTime * 0.17)) - 0.5;
  float amt = (0.14 + uSpeed * 0.16) * disc;
  vec2 uv = 0.5 + rot((1.0 - d) * disc * 0.9 * sin(uTime * 0.7)) * c;
  uv += g * amt + uVel * amt * 0.5;

  // into the source canvas (which has a margin on every side)
  vec2 s = uPad + uv * (1.0 - 2.0 * uPad);

  // RGB split, peaking with speed — sampled on the branch alpha, then inked
  float ca = (0.0035 + uSpeed * 0.012) * disc;
  vec3 a = vec3(ink(s + vec2(ca, 0.0)), ink(s), ink(s - vec2(ca, 0.0)));

  // the ink lines, over a paper cover that hides the green branches beneath — but the cover only
  // shows near full strength and goes first as the lens fades, so a fading lens never leaves a white
  // fog over the real branches: just its ink lines thinning out
  float cover = disc * smoothstep(0.55, 0.95, uStrength);
  vec3 ia = a * disc;
  float inkA = max(ia.r, max(ia.g, ia.b));
  vec3 rgb = uInk * ia + uPaper * cover * (1.0 - ia);
  gl_FragColor = vec4(rgb, inkA + cover * (1.0 - inkA));        // premultiplied
}`;
  const sh = (type, code) => { const o = gl.createShader(type); gl.shaderSource(o, code); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["tSrc", "uTime", "uStrength", "uSpeed", "uPad", "uVel", "uInk", "uPaper"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
  gl.uniform1i(U.tSrc, 0);
  gl.uniform1f(U.uPad, PAD / (1 + 2 * PAD));
  gl.uniform3f(U.uInk, ...INK);
  gl.uniform3f(U.uPaper, ...PAPER);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.viewport(0, 0, canvas.width, canvas.height);

  /* ---------- copy the branches under the lens ---------- */
  const origin = (el) => {                                 // transform-origin "50% 90.3%" → fractions
    const [ox, oy] = (el.style.transformOrigin || "50% 50%").split(" ").map((v) => parseFloat(v) / 100);
    return [isNaN(ox) ? 0.5 : ox, isNaN(oy) ? 0.5 : oy];
  };
  function grab(bx, by) {                                  // bx, by = top-left of the source area (stage px)
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, src.width, src.height);
    for (const l of layers) {
      const el = l.el, tf = l.tf || { x: 0, y: 0, rot: 0, skew: 0 };
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !el.width) continue;
      const [fx, fy] = origin(el);
      const ox = w * fx, oy = h * fy;
      // the same matrix the browser uses for this layer's CSS transform, expressed in source pixels
      const m = new DOMMatrix()
        .scaleSelf(dpr)
        .translateSelf(-bx, -by)
        .translateSelf(el.offsetLeft + ox + tf.x, el.offsetTop + oy + tf.y)
        .rotateSelf(tf.rot)
        .skewYSelf(tf.skew)
        .translateSelf(-ox, -oy)
        .scaleSelf(w / el.width, h / el.height);
      sctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
      sctx.globalAlpha = parseFloat(el.style.opacity || "1");
      sctx.drawImage(el, 0, 0);
    }
  }

  /* ---------- pointer + loop ---------- */
  const pos = { x: 0, y: 0 }, target = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
  let inside = false, strength = 0, speed = 0, last = 0, raf = 0, visible = false, placed = false;

  const inViewport = () => {
    const r = section.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  };
  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    const r = stage.getBoundingClientRect();
    target.x = e.clientX - r.left;
    target.y = e.clientY - r.top;
    if (!placed) { pos.x = target.x; pos.y = target.y; placed = true; }   // open where the mouse enters
    inside = true;
    if (inViewport()) visible = true;
    kick();
  };
  section.addEventListener("pointermove", onMove);
  section.addEventListener("pointerenter", onMove);
  section.addEventListener("pointerleave", () => { inside = false; placed = false; });

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    const k = 1 - Math.exp(-dt / 0.09);
    const px = pos.x, py = pos.y;
    pos.x += (target.x - pos.x) * k;
    pos.y += (target.y - pos.y) * k;
    const mx = pos.x - px, my = pos.y - py;
    const mv = Math.hypot(mx, my);
    speed += (Math.min(1, mv / 14) - speed) * (1 - Math.exp(-dt / 0.18));
    if (mv > 0.01) { vel.x += (mx / mv - vel.x) * 0.2; vel.y += (my / mv - vel.y) * 0.2; }
    // stay open while hovering the branches (boosts with mouse speed), melt away when leaving
    const want = inside ? Math.max(0.88, Math.min(1, speed * 1.8)) : 0;
    strength += (want - strength) * (1 - Math.exp(-dt / (want > strength ? 0.1 : 0.28)));

    if (strength < 0.004 && want < 0.004) {
      strength = 0;
      canvas.style.opacity = "0";
      last = 0;
      return;                                              // idle: no work at all
    }
    const scale = 0.75 + strength * 0.35;                  // lens grows with the morph
    canvas.style.opacity = "1";
    canvas.style.transform = `translate3d(${pos.x - R}px, ${pos.y - R}px, 0) scale(${scale.toFixed(3)})`;

    grab(pos.x - R - S * PAD, pos.y - R - S * PAD);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.uniform1f(U.uTime, now / 1000);
    gl.uniform1f(U.uStrength, strength);
    gl.uniform1f(U.uSpeed, speed);
    gl.uniform2f(U.uVel, vel.x * 0.5, -vel.y * 0.5);       // texture y runs up
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (visible) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) kick();
    else { if (raf) cancelAnimationFrame(raf); raf = 0; inside = false; strength = 0; canvas.style.opacity = "0"; }
  }).observe(section);

  section.__morph = {
    frame,
    set: (x, y) => { target.x = pos.x = x; target.y = pos.y = y; inside = true; placed = true; visible = true; kick(); },
    leave: () => { inside = false; placed = false; },
  };
})();
