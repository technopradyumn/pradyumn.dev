/* Hover effect on the floating stone — a design-tool "outline view" loupe.
   Hovering the stone selects it (Figma-style box + size label), tilts it toward the cursor,
   and a magnifying lens follows the pointer showing the stone as vector line art:
   silhouette outline + contour lines of its tones, on a dotted canvas. */
(async () => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(pointer: fine)").matches || !window.gsap) return;

  const wrap = document.querySelector(".hero__stone");
  const img = wrap?.querySelector("img");
  if (!wrap || !img) return;

  // set up once the hero intro has played (script.js) and the browser is idle: the loupe only matters
  // once you can hover the stone, and its WebGL setup + texture upload would otherwise stutter the
  // loader and the intro. The photo is decoded off the main thread first, so the upload doesn't have to.
  await new Promise((res) => { window.addEventListener("intro:done", res, { once: true }); setTimeout(res, 9000); });
  await new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(res, { timeout: 1000 }) : setTimeout(res, 50)));
  try { await img.decode(); } catch (e) { return; }

  const MAX_DPR = 2;
  const LENS_R = 130;         // px radius of the loupe
  const ZOOM = 1.35;          // loupe magnification
  const LEVELS = 5.0;         // contour bands across the stone's tones
  const TILT = 9;             // max degrees of hover tilt
  const INK = [17 / 255, 19 / 255, 18 / 255];
  const PAPER = [246 / 255, 247 / 255, 246 / 255];
  const MINT = [201 / 255, 242 / 255, 214 / 255];

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const FRAG = `
precision highp float;
uniform sampler2D uImg;
uniform vec2 uRes;
uniform vec2 uPad;
uniform vec2 uPtr;
uniform float uR;
uniform float uZoom;
uniform float uLevels;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform vec3 uMint;
uniform float uTime;
uniform float uSpeed;
uniform vec2 uVel;
varying vec2 vUv;

vec4 img(vec2 uv, float bias) {
  vec2 t = (uv - uPad) / (1.0 - 2.0 * uPad);
  float ins = step(0.0, t.x) * step(t.x, 1.0) * step(0.0, t.y) * step(t.y, 1.0);
  return texture2D(uImg, clamp(t, 0.0, 1.0), bias) * ins;
}

// smoothed tone (luminance) + coverage at a canvas-pixel position
vec2 field(vec2 px) {
  vec4 c = img(px / uRes, 2.6);
  vec3 rgb = c.a > 0.001 ? c.rgb / c.a : vec3(1.0);
  return vec2(dot(rgb, vec3(0.299, 0.587, 0.114)), c.a);
}

// anti-aliased iso-line: distance to the nearest level of f, in screen px
float isoLine(float f, float grad, float width) {
  float d = abs(fract(f - 0.5) - 0.5) / max(grad, 1e-3);
  return 1.0 - smoothstep(width, width + 0.9, d);
}

float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y); }
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; } return v; }
mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }

// the photo inside the lens is reduced to black ink: dark tones stay ink, light tones lift to warm grey
vec4 inked(vec2 px) {
  vec4 c = img(px / uRes, 0.0);
  vec3 rgb = c.a > 0.001 ? c.rgb / c.a : vec3(0.0);
  float l = dot(rgb, vec3(0.299, 0.587, 0.114));
  return vec4(mix(uInk, uPaper, pow(l, 1.5) * 0.62), c.a);
}

void main() {
  vec2 fp = vUv * uRes;
  vec4 base = img(vUv, 0.0);
  if (uR < 0.5) { gl_FragColor = base; return; }

  // same morph as the branches (React Bits MorphSlider "melt"): a soft lens where the image
  // melts along two fbm fields, swirls a little, smears with the mouse and splits into RGB
  float t = length(fp - uPtr) / uR;
  float disc = 1.0 - smoothstep(0.55, 1.0, t);
  if (disc < 0.003) { gl_FragColor = base; return; }

  vec2 q = fp / 220.0;
  vec2 g = vec2(fbm(q * 2.4 + uTime * 0.22), fbm(q * 4.1 - uTime * 0.17)) - 0.5;
  float amt = (0.14 + uSpeed * 0.16) * disc * uR * 0.9;            // in pixels
  vec2 c = rot((1.0 - t) * disc * 0.9 * sin(uTime * 0.7)) * (fp - uPtr);
  vec2 p = uPtr + c + g * amt + uVel * amt * 0.5;

  float ca = (4.0 + uSpeed * 14.0) * disc;                          // RGB split, in pixels
  vec4 sR = inked(p + vec2(ca, 0.0));
  vec4 sG = inked(p);
  vec4 sB = inked(p - vec2(ca, 0.0));
  vec4 morph = vec4(sR.r * sR.a, sG.g * sG.a, sB.b * sB.a, max(sR.a, max(sG.a, sB.a)));   // premultiplied

  gl_FragColor = mix(base, morph, disc);
}`;

  /* ---------- DOM: canvas, selection box, lens label ---------- */
  const canvas = document.createElement("canvas");
  canvas.className = "hero__stone-fx";
  canvas.setAttribute("aria-hidden", "true");

  const select = document.createElement("div");
  select.className = "stone-select";
  select.setAttribute("aria-hidden", "true");
  select.innerHTML =
    ["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((p) => `<i class="stone-select__h stone-select__h--${p}"></i>`).join("") +
    `<span class="stone-select__name" data-label="Stone.png"></span><span class="stone-select__size" data-label=""></span>`;   // text via CSS content: it sits inside the H1, so it must not become heading text
  const sizeLabel = select.querySelector(".stone-select__size");

  const lensTag = document.createElement("span");
  lensTag.className = "stone-lens-tag";
  lensTag.setAttribute("aria-hidden", "true");
  lensTag.dataset.label = "Morph · melt";   // (CSS content, see above)

  /* ---------- WebGL ---------- */
  // the low tier (index.html) skips the loupe and its WebGL context: the selection box + tilt still work
  const attrs = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true };
  const gl = window.__PERF?.level === 0 ? null : canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs);
  const isGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;

  const make = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const U = {};
  let prog = null;
  if (gl) {
    prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, "aPos");
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    ["uImg", "uRes", "uPad", "uPtr", "uR", "uZoom", "uLevels", "uInk", "uPaper", "uMint", "uTime", "uSpeed", "uVel"]
      .forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  const tex = gl?.createTexture();
  const upload = () => {
    if (!gl) return true;
    try {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // mipmaps give the loupe a cheap blur for clean contour lines (NPOT needs WebGL2)
      if (isGL2) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      return true;
    } catch (e) {
      // e.g. opened via file:// — the browser blocks reading the image; keep the plain <img>
      return false;
    }
  };

  // bounding box of the stone's opaque pixels, as fractions of the image
  const bbox = { x0: 0, y0: 0, x1: 1, y1: 1 };
  const measureBBox = () => {
    try {
      const w = 160, h = Math.round((160 * img.naturalHeight) / img.naturalWidth);
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      const cx = c.getContext("2d", { willReadFrequently: true });
      cx.drawImage(img, 0, 0, w, h);
      const data = cx.getImageData(0, 0, w, h).data;
      let x0 = w, y0 = h, x1 = 0, y1 = 0;
      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          if (data[(y * w + x) * 4 + 3] > 40) {
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
          }
        }
      }
      if (x1 > x0 && y1 > y0) Object.assign(bbox, { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h });
    } catch (e) { /* keep full-image box */ }
    select.style.left = `${bbox.x0 * 100}%`;
    select.style.top = `${bbox.y0 * 100}%`;
    select.style.width = `${(bbox.x1 - bbox.x0) * 100}%`;
    select.style.height = `${(bbox.y1 - bbox.y0) * 100}%`;
  };

  /* ---------- State ---------- */
  let W = 1, H = 1, pad = { x: 0, y: 0 }, dirty = true;
  const resize = () => {
    W = Math.max(1, canvas.offsetWidth);
    H = Math.max(1, canvas.offsetHeight);
    pad = { x: -canvas.offsetLeft / W, y: -canvas.offsetTop / H };
    const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    sizeLabel.dataset.label = `${Math.round(wrap.offsetWidth * (bbox.x1 - bbox.x0))} × ${Math.round(wrap.offsetHeight * (bbox.y1 - bbox.y0))}`;
  };

  const ptr = { x: 0, y: 0 };          // canvas px, y up
  const lens = { x: 0, y: 0, r: 0 };
  /* ---------- a glitch sound as the pointer lands on the stone (assets/Sound-Effect) ----------
     One of three, at random (never the same twice in a row), kept quiet and short: it fades out after
     ~0.8 s even while the pointer stays, and faster when it leaves. Only when the visitor entered "with
     sound" (window.__sound), and at most once every 0.5 s. */
  const GLITCH_VOL = 0.2;
  const GLITCH_MAX = 0.8;                                  // s of each sound before it fades
  const glitches = ["glitch_1", "glitch2", "glitch3"].map((n) => { const a = new Audio(`assets/Sound-Effect/${n}.mp3`); a.preload = "auto"; return a; });
  let lastGlitch = -1, lastAt = 0, playing = null, fade = null;
  function hoverSound() {
    if (window.__sound !== true || document.hidden) return;
    const now = performance.now();
    if (now - lastAt < 500) return;
    lastAt = now;
    let i = Math.floor(Math.random() * glitches.length);
    if (i === lastGlitch) i = (i + 1) % glitches.length;
    lastGlitch = i;
    fade?.kill();
    if (playing) playing.pause();
    playing = glitches[i];
    playing.volume = GLITCH_VOL;
    playing.currentTime = 0;
    playing.play().catch(() => {});
    const a = playing;
    fade = gsap.to(a, { volume: 0, duration: 0.35, delay: GLITCH_MAX, ease: "power1.in", onComplete: () => a.pause() });
  }
  function hoverSoundOut() {
    const a = playing;
    if (!a || a.paused) return;
    fade?.kill();
    fade = gsap.to(a, { volume: 0, duration: 0.25, ease: "power1.out", onComplete: () => a.pause() });
  }

  let hover = false;
  let client = null;

  const tiltX = gsap.quickTo(wrap, "rotationX", { duration: 0.8, ease: "power3" });
  const tiltY = gsap.quickTo(wrap, "rotationY", { duration: 0.8, ease: "power3" });
  gsap.set(wrap, { transformPerspective: 1100 });

  const updatePointer = () => {
    if (!client) return;
    const r = wrap.getBoundingClientRect();
    if (r.width <= 0) return;
    // hover = pointer over the stone's opaque bounding box
    const fx = (client.x - r.left) / r.width;
    const fy = (client.y - r.top) / r.height;
    const over = fx > bbox.x0 && fx < bbox.x1 && fy > bbox.y0 && fy < bbox.y1;
    if (over !== hover) {
      hover = over;
      wrap.classList.toggle("is-hover", hover);
      if (hover) hoverSound(); else hoverSoundOut();
      gsap.to(wrap, { scale: hover ? 1.035 : 1, duration: 0.7, ease: "power3.out", overwrite: "auto" });
      if (!hover) { tiltX(0); tiltY(0); }
    }
    if (hover) {
      tiltY((fx - 0.5) * 2 * TILT);
      tiltX(-(fy - 0.5) * 2 * TILT * 0.6);
    }
    // map into canvas px (the canvas may be hidden, so go through the stone's own box)
    ptr.x = (pad.x + fx * (1 - 2 * pad.x)) * W;
    ptr.y = (1 - (pad.y + fy * (1 - 2 * pad.y))) * H;
  };

  window.addEventListener("pointermove", (e) => {
    client = { x: e.clientX, y: e.clientY };
    updatePointer();
  });
  document.documentElement.addEventListener("pointerleave", () => {
    client = null;
    if (hover) {
      hover = false;
      hoverSoundOut();
      wrap.classList.remove("is-hover");
      gsap.to(wrap, { scale: 1, rotationX: 0, rotationY: 0, duration: 0.7, ease: "power3.out" });
    }
  });

  const draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(U.uImg, 0);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform2f(U.uPad, pad.x, pad.y);
    gl.uniform2f(U.uPtr, lens.x, lens.y);
    gl.uniform1f(U.uR, lens.r);
    gl.uniform1f(U.uZoom, ZOOM);
    gl.uniform1f(U.uLevels, LEVELS);
    gl.uniform3f(U.uInk, INK[0], INK[1], INK[2]);
    gl.uniform3f(U.uPaper, PAPER[0], PAPER[1], PAPER[2]);
    gl.uniform3f(U.uMint, MINT[0], MINT[1], MINT[2]);
    gl.uniform1f(U.uTime, performance.now() / 1000);
    gl.uniform1f(U.uSpeed, speed);
    gl.uniform2f(U.uVel, vel.x * 0.5, vel.y * 0.5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  let lensOn = false, speed = 0;
  const vel = { x: 0, y: 0 };
  const tick = (time, dt) => {
    if (dirty) {
      dirty = false;
      resize();
    }
    // the stone floats under a still pointer, so keep hover/lens position fresh every frame
    updatePointer();
    // open the loupe right under the pointer instead of sliding in from its last spot
    if (lens.r === 0) { lens.x = ptr.x; lens.y = ptr.y; }
    const k = 1 - Math.pow(0.8, dt / 16.67);
    const px0 = lens.x, py0 = lens.y;
    lens.x += (ptr.x - lens.x) * k;
    lens.y += (ptr.y - lens.y) * k;
    // mouse speed + direction drive the morph (faster = stronger melt and RGB split)
    const mx = lens.x - px0, my = lens.y - py0, mv = Math.hypot(mx, my);
    speed += (Math.min(1, mv / 14) - speed) * (1 - Math.pow(0.9, dt / 16.67));
    if (mv > 0.01) { vel.x += (mx / mv - vel.x) * 0.2; vel.y += (my / mv - vel.y) * 0.2; }
    const targetR = hover && gl ? LENS_R : 0;
    lens.r += (targetR - lens.r) * (1 - Math.pow(0.85, dt / 16.67));
    if (!hover && lens.r < 0.5) lens.r = 0;

    // only show the WebGL layer while the loupe is open; otherwise the crisp <img> is shown
    const on = lens.r > 0;
    if (on !== lensOn) {
      lensOn = on;
      wrap.classList.toggle("is-lens", on);
    }
    if (on) {
      draw();
      lensTag.style.transform = `translate(${lens.x + lens.r * 0.62}px, ${H - lens.y + lens.r * 0.72}px)`;
      lensTag.style.opacity = String(clamp(lens.r / LENS_R, 0, 1));
    }
  };

  const start = () => {
    if (!upload()) return;
    measureBBox();
    wrap.append(canvas, select, lensTag);
    new ResizeObserver(() => (dirty = true)).observe(canvas);
    // only run while the hero is on screen
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) gsap.ticker.add(tick);
      else gsap.ticker.remove(tick);
    }).observe(wrap.closest(".hero") || wrap);
  };

  start();
})();
