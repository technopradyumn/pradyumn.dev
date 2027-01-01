/* Lab — "Work, by design." A floating limestone island built in Three.js: a chiselled block with fine
   cracks, lush moss, pink quartz, orange calcite and periwinkle flowers.
   Part 1 · projects: the island turns until each project's marker faces you; the marker, its wire,
   callout and a card light up (hovering the stone / a marker / a callout does the same).
   Part 2 · the end: keep scrolling and the garden dies. The island spins and grows, the flowers wilt
   and drop their petals, the moss browns, cracks spread, the light goes cold and ash falls, until the
   camera is pressed against the stone and it fills the whole screen. Then it breaks up into green
   pixels and the next section (.why, already pinned underneath: see lab.css / why.css) shows through. */
(async () => {
  const section = document.querySelector(".lab");
  const pin = section?.querySelector(".lab__pin");
  const stage = section?.querySelector(".lab__stage");
  if (!section || !stage || !window.THREE) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // quality (index.html): perf.level can change while you browse and drives what can change live
  // (resolution, moss shells drawn, particles); DETAIL is fixed at build time (how many crystals,
  // flowers, blades, shards get made): full on computers, lighter on phones, lightest on the low tier
  const perf = window.__PERF || { level: 2, mobile: false, pick: (l, m, h) => h, active() {} };
  const DETAIL = perf.level === 0 ? 0 : perf.mobile ? 1 : 2;
  const detail = (lo, mid, hi) => [lo, mid, hi][DETAIL];
  // the setup hands the main thread back between steps, so scrolling never freezes while it builds
  const pause = () => (window.scheduler?.yield ? window.scheduler.yield() : new Promise((r) => setTimeout(r)));

  // recent work: top 4 flagship projects from site-data.js (Bloomi #1 live on Play Store)
  const WORKS = ((window.SITE_DATA && window.SITE_DATA.projects) || []).slice(0, 4).map((p) => ({
    title: p.slug === "bloomi" ? "Bloomi ★" : p.title,
    kind: p.kind,
    blurb: p.summary,
    desc: p.result || p.story,
    url: p.slug === "bloomi" ? p.live : `projects/${p.slug}`,
    img: `assets/work/${p.slug}.webp`,
  }));

  // scroll phases, in screen heights — keep in sync with .lab's height (100vh + their sum) in lab.css
  // screens of scroll per phase. lab.css's height must stay 100vh + their sum, and shatter must stay 1.0:
  // that last screen is the one .why spends pinned underneath (lab.css margin-bottom: -200vh).
  // (Was projects 3.4 / decay 2.2: the four projects now get 0.7 screen each, and the death keeps its
  // whole sequence over 1.4 screens instead of 2.2, so the page reaches the work and the ending sooner)
  // (SOTD pass: decay 1.4 → 0.8 and hold 0.4 → 0.2, so the entropy chapter is 2.0 screens instead of 2.8)
  const PHASE = { projects: 2.8, decay: 0.8, hold: 0.2, shatter: 1.0 };
  const PHASE_SUM = PHASE.projects + PHASE.decay + PHASE.hold + PHASE.shatter;

  /* ---------- helpers ---------- */
  const hash = (x, y, z) => {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const vnoise = (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const f = (t) => t * t * (3 - 2 * t);
    const xf = f(x - xi), yf = f(y - yi), zf = f(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
    return l(l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
             l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf), zf) * 2 - 1;
  };
  const fbm = (x, y, z) => vnoise(x, y, z) * 0.6 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.28 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.12;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const rnd = (() => { let s = 7; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9 | 0) >>> 0) / 4294967296; })();
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);

  /* ---------- renderer, camera, light ---------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: DETAIL === 2 && perf.level > 0, alpha: true, powerPreference: "high-performance" });
  } catch (e) {
    return;                                     // no WebGL: the section stays a plain page
  }
  section.classList.add("has-finale");
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.pick(1, 1.5, 1.75)));
  renderer.outputEncoding = THREE.sRGBEncoding;
  stage.appendChild(renderer.domElement);
  const GL2 = renderer.capabilities.isWebGL2;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);
  camera.position.set(0, 0.55, 8.4);
  camera.lookAt(0, 0, 0);

  // a soft studio environment (bright sky, grey floor, two softboxes) for the stone + crystal reflections
  // (a function: it's rebuilt if the GPU drops the WebGL context, see the bottom)
  function makeEnv() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const sky = new THREE.SphereGeometry(10, 32, 16);
    const cols = [];
    for (let i = 0; i < sky.attributes.position.count; i += 1) {
      const y = sky.attributes.position.getY(i) / 10;
      const v = y > 0 ? lerp(0.9, 1.15, y) : lerp(0.9, 0.32, -y);
      cols.push(v * 0.96, v, v * 0.97);
    }
    sky.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    env.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const [x, y, z, w, h, k] of [[-6, 7, 6, 6, 4, 5], [8, 2, -3, 4, 6, 2.2], [0, 9, -4, 8, 2, 2.5]]) {
      const box = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 0.97), side: THREE.DoubleSide }));
      box.position.set(x, y, z);
      box.lookAt(0, 0, 0);
      env.add(box);
    }
    scene.environment?.dispose();
    scene.environment = pmrem.fromScene(env, 0.035).texture;
    pmrem.dispose();
    env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
  await pause();                                // (creating the WebGL context is a big step on its own)
  makeEnv();
  const hemi = new THREE.HemisphereLight(0xffffff, 0x7d857f, 0.3);
  const key = new THREE.DirectionalLight(0xfff1e0, 1.55);
  key.position.set(-3, 5, 4);
  const fill = new THREE.DirectionalLight(0xdfe9ff, 0.14);
  fill.position.set(4, 1, 3);
  const rim = new THREE.DirectionalLight(0xffffff, 0.6);
  rim.position.set(2, 3, -5);
  const doom = new THREE.DirectionalLight(0xff5a2a, 0);     // the dying sun: a low red light from behind
  doom.position.set(-3, -2.4, -3.5);
  scene.add(hemi, key, fill, rim, doom);
  const KEY_WARM = new THREE.Color(0xfff1e0), KEY_COLD = new THREE.Color(0x9fadc6);

  const island = new THREE.Group();
  scene.add(island);
  const BASE_Y = -0.2, BASE_S = 1.0;

  /* ---------- surface detail shader (stone, moss, calcite) ----------
     Injected into the standard material: noise in island space gives speckle, grain and cracks, and
     (on WebGL2) bends the normal for fine relief. uDecay (0 → 1 at the end) widens and darkens the
     cracks, browns the moss and turns everything ashen. */
  const decayU = { value: 0 };
  const bumpU = { value: 1 };     // = island scale, so the fine relief keeps its size while the island grows
  const fineU = { value: 0 };     // extra close-up grain (off: there's no close-up any more)
  const NOISE_GLSL = `
varying vec3 vDPos;
uniform float uDecay;
uniform float uBump;
uniform float uFine;
float dh3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float dn3(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh3(i), dh3(i + vec3(1.0, 0.0, 0.0)), f.x), mix(dh3(i + vec3(0.0, 1.0, 0.0)), dh3(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(dh3(i + vec3(0.0, 0.0, 1.0)), dh3(i + vec3(1.0, 0.0, 1.0)), f.x), mix(dh3(i + vec3(0.0, 1.0, 1.0)), dh3(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
float dfbm(vec3 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * dn3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return v; }
vec3 dh33(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}
// distance to the nearest cell border of a 3D Voronoi pattern: polygonal crack networks, like fractured stone
float dEdge(vec3 x) {
  vec3 n = floor(x); vec3 f = fract(x);
  float d1 = 8.0; float d2 = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec3 g = vec3(float(i), float(j), float(k));
    vec3 r = g + dh33(n + g) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(d2) - sqrt(d1);
}
`;
  const PERTURB_GLSL = `
vec3 dPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
  vec3 vSigmaX = dFdx(surf_pos); vec3 vSigmaY = dFdy(surf_pos);
  vec3 R1 = cross(vSigmaY, surf_norm); vec3 R2 = cross(surf_norm, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;
  /* the shatter: the stone is cut into NS Voronoi shards (see "the shatter" below); every shard turns
     about its own centre and flies out along its own path as uBreak goes 0 → 1. It's all done in the
     vertex shader, so the broken stone is still one draw call (cheap on phones). Rock + moss vertices
     carry their shard index (aShard); instanced crystals find their nearest shard centre. */
  const NS = Math.max(8, Math.min(detail(12, 18, 40), Math.floor((renderer.capabilities.maxVertexUniforms - 80) / 3)));
  const breakU = { value: 0 }, heatU = { value: 0 };
  /* ...and as they fly, the pieces burn away: each one dissolves through a noise pattern behind a
     glowing ember edge (instead of popping out of existence), and anything that comes close to the
     camera burns first, so nothing gets sliced by the lens. goneU drives every material on the island. */
  const goneU = { value: 0 };
  const BURN_VDECL = "uniform float uGone; varying vec3 vBurnP; varying float vBurnZ;";
  const BURN_FDECL = `
uniform float uGone;
varying vec3 vBurnP;
varying float vBurnZ;
float bnH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bnN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bnH(i), bnH(i + vec3(1.0, 0.0, 0.0)), f.x), mix(bnH(i + vec3(0.0, 1.0, 0.0)), bnH(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(bnH(i + vec3(0.0, 0.0, 1.0)), bnH(i + vec3(1.0, 0.0, 1.0)), f.x), mix(bnH(i + vec3(0.0, 1.0, 1.0)), bnH(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }`;
  // (in color_fragment: brnEdge < 0 = burnt; it's read again for the ember glow in emissivemap_fragment)
  const BURN_FRAG = `
  float brnEdge = 1.0;
  if (uGone > 0.0) {
    float bn = bnN(vBurnP * 7.0) * 0.65 + bnN(vBurnP * 21.0) * 0.35;
    brnEdge = bn + 0.12 - uGone * 1.3 - (1.0 - smoothstep(0.35, 1.8, vBurnZ));
    if (brnEdge < 0.0) discard;
  }`;
  const BURN_EMIS = "  if (uGone > 0.0) totalEmissiveRadiance += vec3(1.0, 0.36, 0.07) * (1.0 - smoothstep(0.0, 0.07, brnEdge)) * 2.6;";
  const shardC = Array.from({ length: NS }, () => V(0, 0, 0));
  const shardV = Array.from({ length: NS }, () => V(0, 0, 0));
  const shardR = Array.from({ length: NS }, () => new THREE.Vector4(0, 1, 0, 0));
  const BREAK_DECL = `
uniform float uBreak;
uniform vec3 uSC[${NS}];
uniform vec3 uSV[${NS}];
uniform vec4 uSR[${NS}];
#ifndef USE_INSTANCING
attribute float aShard;
#endif
mat3 brkRot(vec3 a, float t) {
  float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
              a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s,
              a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k);
}`;
  const BREAK_SETUP = `
  int bId = 0;
#ifdef USE_INSTANCING
  vec3 bCen = instanceMatrix[3].xyz;
  float bBest = 1e9;
  for (int i = 0; i < ${NS}; i++) { vec3 bd = bCen - uSC[i]; float q = dot(bd, bd); if (q < bBest) { bBest = q; bId = i; } }
#else
  bId = int(aShard + 0.5);
#endif
  vec4 bR4 = uSR[bId];
  mat3 bR = brkRot(bR4.xyz, bR4.w * uBreak);
  vec3 bC = uSC[bId];
  vec3 bT = uSV[bId] * uBreak + vec3(0.0, -1.4 * uBreak * uBreak, 0.0);`;
  const BREAK_NORMAL = `
  if (uBreak > 0.0) {
    vec3 bn = objectNormal;
#ifdef USE_INSTANCING
    bn = mat3(instanceMatrix) * bn;
#endif
    transformedNormal = normalize(normalMatrix * (bR * bn));
#ifdef FLIP_SIDED
    transformedNormal = -transformedNormal;
#endif
  }`;
  const BREAK_PROJECT = `
  vec4 mvPosition = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
  if (uBreak > 0.0) mvPosition.xyz = bR * (mvPosition.xyz - bC) + bC + bT;
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;
  vBurnZ = -mvPosition.z;`;

  // ex (optional): { vDecl, vBody, fDecl, emis, uniforms } extra vertex / fragment code for one material
  function withDetail(mat, key, color, rough, bump, ex = {}) {
    mat.userData.brk = true;                   // breaks in the shader (see BREAK_*)
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uDecay = decayU;
      sh.uniforms.uBump = bumpU;
      sh.uniforms.uFine = fineU;
      Object.assign(sh.uniforms, { uBreak: breakU, uHeat: heatU, uGone: goneU, uSC: { value: shardC }, uSV: { value: shardV }, uSR: { value: shardR } }, ex.uniforms || {});
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>\nvarying vec3 vDPos;\n${BURN_VDECL}\n${BREAK_DECL}\n${ex.vDecl || ""}`)
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${BREAK_SETUP}`)
        .replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>\n${BREAK_NORMAL}`)
        .replace("#include <project_vertex>", BREAK_PROJECT)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n#ifdef USE_INSTANCING\n  vDPos = (instanceMatrix * vec4(position, 1.0)).xyz;\n#else\n  vDPos = position;\n#endif\n  vBurnP = vDPos;\n${ex.vBody || ""}`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${ex.emis || ""}\n${BURN_EMIS}`)
        .replace("#include <common>", `#include <common>\nuniform float uHeat, uBreak;\n${NOISE_GLSL}${BURN_FDECL}${GL2 ? PERTURB_GLSL : ""}${ex.fDecl || ""}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${color}\n${BURN_FRAG}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${rough || ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${GL2 && bump ? bump : ""}`);
    };
    mat.customProgramCacheKey = () => `lab-${key}-${GL2 ? 2 : 1}`;
    return mat;
  }

  /* ---------- the stone: a real photogrammetry scan (Poly Haven "boulder_01", CC0) ----------
     Packed into assets/lab/rock.bin (quantised positions + uvs + indices, see the header below), stood
     on end so it reads as a tall floating block, and re-tinted from brown to pale limestone in the shader. */
  const ROCK_H = 1.75;
  // the mesh ships gzipped (rock.bin.gz, half the size) and is unpacked by the browser; without
  // DecompressionStream (older browsers) the plain rock.bin is fetched instead
  async function fetchRock() {
    if (window.DecompressionStream) {
      try {
        const r = await fetch("assets/lab/rock.bin.gz");
        if (r.ok) {
          const raw = await r.arrayBuffer(), b = new Uint8Array(raw, 0, 2);
          if (b[0] !== 0x1f || b[1] !== 0x8b) return raw;          // the server already un-gzipped it
          return await new Response(new Response(raw).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        }
      } catch (e) { /* fall back to the plain file */ }
    }
    const r = await fetch("assets/lab/rock.bin");
    if (!r.ok) throw new Error("rock");
    return r.arrayBuffer();
  }
  // textures decode off the main thread (ImageBitmap); the low tier gets 512 px versions
  const loadTex = (f) => {
    const url = `assets/lab/${perf.level === 0 ? f.replace(".webp", "-512.webp") : f}`;
    if (!window.createImageBitmap) return new THREE.TextureLoader().loadAsync(url);
    return new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "none", premultiplyAlpha: "none", colorSpaceConversion: "none" })
      .loadAsync(url).then((bmp) => new THREE.Texture(bmp));
  };
  async function loadRock() {
    const [buf, diff, nor, arm] = await Promise.all([fetchRock(), ...["rock-diff.webp", "rock-nor.webp", "rock-arm.webp"].map(loadTex)]);
    // u32 vertexCount, u32 indexCount, f32 min[3], f32 size[3], i16 pos[3V], u16 uv[2V], (pad to 4), u32|u16 index[I]
    const dv = new DataView(buf);
    const nv = dv.getUint32(0, true), ni = dv.getUint32(4, true);
    const min = [0, 1, 2].map((k) => dv.getFloat32(8 + k * 4, true));
    const size = [0, 1, 2].map((k) => dv.getFloat32(20 + k * 4, true));
    const q = new Int16Array(buf, 32, nv * 3), uq = new Uint16Array(buf, 32 + nv * 6, nv * 2);
    let o = 32 + nv * 10;
    o += (4 - (o % 4)) % 4;
    const index = (buf.byteLength - o) / ni === 2 ? new Uint32Array(new Uint16Array(buf, o, ni)) : new Uint32Array(buf, o, ni);
    const k = ROCK_H / size[2];
    const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const at = (i, a) => ((q[i * 3 + a] + 32767) / 65534 - 0.5) * size[a];
    for (let i = 0; i < nv; i += 1) {
      // centred, long axis (z) stood upright: (x, y, z) → (x, z, −y), and a little fuller around the waist
      pos[i * 3] = at(i, 0) * k * 1.18; pos[i * 3 + 1] = at(i, 2) * k; pos[i * 3 + 2] = -at(i, 1) * k * 1.25;
      uv[i * 2] = uq[i * 2] / 65535; uv[i * 2 + 1] = uq[i * 2 + 1] / 65535;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("uv2", g.attributes.uv);                    // the AO map reads the second uv set
    g.setIndex(new THREE.BufferAttribute(index, 1));
    g.computeVertexNormals();
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    for (const t of [diff, nor, arm]) { t.flipY = false; t.anisotropy = aniso; t.needsUpdate = true; }   // (glTF uv convention)
    diff.encoding = THREE.sRGBEncoding;
    return { g, diff, nor, arm };
  }
  const loaded = await loadRock().catch(() => null);
  if (!loaded) return;
  await pause();
  const rockGeo = loaded.g;
  const P = rockGeo.attributes.position, N = rockGeo.attributes.normal;
  const SN = P.count;
  const PA = P.array, NA = N.array;
  // unit directions of every surface vertex, for placing things "around" a direction
  const UD = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i += 1) {
    const x = PA[i * 3], y = PA[i * 3 + 1], z = PA[i * 3 + 2], l = Math.hypot(x, y, z) || 1;
    UD[i * 3] = x / l; UD[i * 3 + 1] = y / l; UD[i * 3 + 2] = z / l;
  }
  const dotDir = (i, d) => UD[i * 3] * d.x + UD[i * 3 + 1] * d.y + UD[i * 3 + 2] * d.z;
  function sampleDir(dir) {
    const d = dir.clone().normalize();
    let best = 0, bd = -2;
    for (let i = 0; i < SN; i += 1) { const v = dotDir(i, d); if (v > bd) { bd = v; best = i; } }
    return { i: best, p: V(PA[best * 3], PA[best * 3 + 1], PA[best * 3 + 2]), n: V(NA[best * 3], NA[best * 3 + 1], NA[best * 3 + 2]) };
  }

  const nearFace = () => false;

  /* ---------- where things grow ---------- */
  const MOSS = [
    { dir: [-0.45, 0.85, 0.25], r: 0.52 }, { dir: [0.05, 0.95, -0.35], r: 0.46 },
    { dir: [0.88, -0.12, 0.42], r: 0.34 }, { dir: [-0.55, 0.15, 0.8], r: 0.26 },
    { dir: [-0.45, -0.78, 0.35], r: 0.42 }, { dir: [0.15, -0.95, 0.1], r: 0.3 },
    { dir: [0.8, 0.25, -0.5], r: 0.28 }, { dir: [-0.85, 0.42, -0.3], r: 0.24 },
  ];
  const CALCITE = [
    { dir: [0.5, 0.78, 0.15], r: 0.4, n: 300 }, { dir: [0.86, 0.36, 0.3], r: 0.28, n: 170 },
    { dir: [-0.72, -0.4, 0.5], r: 0.34, n: 280 }, { dir: [-0.3, 0.75, 0.55], r: 0.12, n: 34 },
  ];
  for (const c of [...MOSS, ...CALCITE]) { c.d = V(...c.dir).normalize(); c.cos = Math.cos(c.r); }

  // how mossy each vertex is: the clusters above plus any ledge that faces up, broken up by noise
  const mossAttr = new Float32Array(SN);
  for (let i = 0; i < SN; i += 1) {
    const x = PA[i * 3], y = PA[i * 3 + 1], z = PA[i * 3 + 2];
    let m = smooth(0.3, 0.85, NA[i * 3 + 1]) * 0.9;
    for (const c of MOSS) m = Math.max(m, smooth(Math.cos(c.r * 1.3), Math.cos(c.r * 0.5), dotDir(i, c.d)));
    m *= smooth(-0.35, 0.3, fbm(x * 3.2 + 1, y * 3.2, z * 3.2));
    mossAttr[i] = clamp01(m * 1.35);
  }
  rockGeo.setAttribute("aMoss", new THREE.BufferAttribute(mossAttr, 1));
  await pause();

  /* ---------- the shatter: cut the stone into NS shards ----------
     Seeds = random surface points pulled toward the centre; every vertex joins its nearest seed. A
     triangle belongs to its first vertex's shard; vertices it shares with another shard are duplicated
     (appended after the originals, so every index used for placing things above stays valid). */
  {
    const seeds = [];
    for (let k = 0; k < NS; k += 1) {
      const i = (rnd() * SN) | 0;
      seeds.push(V(PA[i * 3], PA[i * 3 + 1], PA[i * 3 + 2]).multiplyScalar(0.45 + rnd() * 0.25));
    }
    const shardOf = new Uint8Array(SN);
    for (let i = 0; i < SN; i += 1) {
      const x = PA[i * 3], y = PA[i * 3 + 1], z = PA[i * 3 + 2];
      let best = 0, bd = Infinity;
      for (let k = 0; k < NS; k += 1) { const d = (x - seeds[k].x) ** 2 + (y - seeds[k].y) ** 2 + (z - seeds[k].z) ** 2; if (d < bd) { bd = d; best = k; } }
      shardOf[i] = best;
    }
    const idx = rockGeo.index.array, extra = [], dup = new Map();
    const newIdx = new Uint32Array(idx.length);
    for (let t = 0; t < idx.length; t += 3) {
      const sh = shardOf[idx[t]];
      for (let c = 0; c < 3; c += 1) {
        const v = idx[t + c];
        if (shardOf[v] === sh) { newIdx[t + c] = v; continue; }
        const key = v * 64 + sh;
        let nv = dup.get(key);
        if (nv === undefined) { nv = SN + extra.length; dup.set(key, nv); extra.push([v, sh]); }
        newIdx[t + c] = nv;
      }
    }
    const total = SN + extra.length;
    const grow = (arr, n) => { const out = new Float32Array(total * n); out.set(arr); extra.forEach(([v], j) => { for (let c = 0; c < n; c += 1) out[(SN + j) * n + c] = arr[v * n + c]; }); return out; };
    const shardAttr = new Float32Array(total);
    shardAttr.set(shardOf);
    extra.forEach(([, sh], j) => { shardAttr[SN + j] = sh; });
    const g = rockGeo;
    g.setAttribute("position", new THREE.BufferAttribute(grow(PA, 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(grow(NA, 3), 3));
    const uvA = new THREE.BufferAttribute(grow(g.attributes.uv.array, 2), 2);
    g.setAttribute("uv", uvA);
    g.setAttribute("uv2", uvA);
    g.setAttribute("aMoss", new THREE.BufferAttribute(grow(mossAttr, 1), 1));
    g.setAttribute("aShard", new THREE.BufferAttribute(shardAttr, 1));
    g.setIndex(new THREE.BufferAttribute(newIdx, 1));
    // each shard's centre, how it flies (out from the middle, a little up) and how it tumbles
    const sum = seeds.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < SN; i += 1) { const a = sum[shardOf[i]]; a[0] += PA[i * 3]; a[1] += PA[i * 3 + 1]; a[2] += PA[i * 3 + 2]; a[3] += 1; }
    sum.forEach((a, k) => {
      const c = a[3] ? V(a[0] / a[3], a[1] / a[3], a[2] / a[3]) : seeds[k].clone();
      shardC[k].copy(c);
      const out = c.lengthSq() > 1e-4 ? c.clone().normalize() : V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      shardV[k].copy(out.multiplyScalar(2.4 + rnd() * 2.6)).add(V((rnd() - 0.5) * 1.2, 0.5 + rnd() * 1.2, (rnd() - 0.5) * 1.2));
      const ax = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      shardR[k].set(ax.x, ax.y, ax.z, (1.5 + rnd() * 4.5) * (rnd() < 0.5 ? -1 : 1));
    });
  }
  await pause();

  const MOSS_V = { vDecl: "attribute float aMoss; varying float vMoss;", vBody: "vMoss = aMoss;", fDecl: "varying float vMoss;" };
  const rockMat = withDetail(new THREE.MeshStandardMaterial({
    map: loaded.diff, normalMap: loaded.nor, aoMap: loaded.arm, roughnessMap: loaded.arm, roughness: 1, metalness: 0, envMapIntensity: 0.65,
    side: THREE.DoubleSide,
  }), "rock", `
  // the scan is a brown boulder: re-tint it to pale limestone, keeping all of its tonal detail
  float rkL0 = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = vec3(pow(rkL0, 0.78) * 1.5) * vec3(1.0, 0.985, 0.95);
  // (the noise below only feeds the cracks + close-up grain: skipped until they can show)
  float rkN = uDecay > 0.001 || uFine > 0.001 ? dfbm(vDPos * 5.0) : 0.0;
  float rkG1 = 0.5, rkG2 = 0.5;                                       // grain, only up close
  if (uFine > 0.001) {
    vec3 rkQ = mat3(0.64, -0.6, 0.48, 0.77, 0.47, -0.43, -0.0, 0.64, 0.77) * vDPos;   // rotated so the grain never lines up
    rkG1 = dn3(rkQ * 260.0); rkG2 = dn3(rkQ * 640.0 + 9.0);
  }
  // fractures that open up and spread over everything as the world ends
  float rkW = mix(0.02, 0.07, uDecay);
  // (each dEdge is 27 cell lookups per pixel: skip the ones that wouldn't show yet)
  float rkC = 0.0, rkC3 = 0.0;
  if (uDecay > 0.001) rkC = (1.0 - smoothstep(0.0, rkW, dEdge(vDPos * 2.4 + rkN * 0.7))) * smoothstep(0.0, 0.6, uDecay);
  if (uDecay > 0.3) rkC = max(rkC, (1.0 - smoothstep(0.0, rkW * 0.6, dEdge(vDPos * 6.5 + 3.0 + rkN * 0.5))) * smoothstep(0.3, 1.0, uDecay) * 0.8);
  if (uFine > 0.001) rkC3 = (1.0 - smoothstep(0.0, 0.025 + uDecay * 0.03, dEdge(vDPos * 17.0 + rkN * 1.5))) * uFine * (0.35 + uDecay * 0.65);
  float rkH = (rkG1 * 0.3 + rkG2 * 0.2) * uFine - rkC * 0.8 - rkC3 * 0.35;
  diffuseColor.rgb *= (1.0 - rkC * 0.65) * (1.0 - rkC3 * 0.5);
  diffuseColor.rgb *= 1.0 + ((rkG1 - 0.5) * 0.22 + (rkG2 - 0.5) * 0.16) * uFine;
  // a dark moss carpet under the fur
  float rkM = smoothstep(0.1, 0.45, vMoss);
  vec3 rkMc = mix(vec3(0.03, 0.06, 0.012), vec3(0.08, 0.14, 0.025), dn3(vDPos * 60.0));
  rkMc = mix(rkMc, vec3(dot(rkMc, vec3(0.33))) * vec3(1.5, 1.1, 0.6), smoothstep(0.05, 0.85, uDecay) * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, rkMc, rkM);
  float rkG = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(rkG) * vec3(0.8, 0.82, 0.88), uDecay * 0.7);
  diffuseColor.rgb *= 1.0 - uDecay * 0.22;`,
  "roughnessFactor = clamp(roughnessFactor + rkC * 0.06 + rkM * 0.25, 0.0, 1.0);",
  `vec2 rkD = vec2(dFdx(rkH), dFdy(rkH)) * 0.0045 * uBump;
  normal = dPerturb(-vViewPosition, normal, rkD, faceDirection);`, { ...MOSS_V, emis: `
  // the end: cracks glow red-hot, and the inside of the stone is molten once it breaks open
  float lava = gl_FrontFacing ? rkC * uHeat : 0.0;
  totalEmissiveRadiance += mix(vec3(0.9, 0.12, 0.02), vec3(1.0, 0.55, 0.12), lava * lava) * lava * 2.2;
  if (!gl_FrontFacing) {
    // inside: near-black rock, with the same crack network glowing through it as molten veins
    diffuseColor.rgb = vec3(0.035, 0.025, 0.022);
    float vein = rkC * (1.0 - uBreak * 0.5);
    totalEmissiveRadiance += vec3(0.16, 0.025, 0.0) * (0.4 + uHeat) + mix(vec3(0.9, 0.12, 0.02), vec3(1.0, 0.5, 0.1), vein) * vein * 1.6;
  }` });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  rock.frustumCulled = false;                  // (the shards leave the original bounds)
  island.add(rock);

  /* ---------- moss: "shell" fur — thin copies of the mossy part of the stone, pushed out along the
     normal; each layer keeps only the strands tall enough to reach it, so the moss is real fibre ---------- */
  const mossMats = [], shellMeshes = [];
  {
    const idx = rockGeo.index.array, keep = [];
    for (let t = 0; t < idx.length; t += 3) {
      if (Math.max(mossAttr[idx[t]], mossAttr[idx[t + 1]], mossAttr[idx[t + 2]]) > 0.15) keep.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    const shellGeo = new THREE.BufferGeometry();
    for (const a of ["position", "normal", "aMoss", "aShard"]) shellGeo.setAttribute(a, rockGeo.attributes[a]);
    shellGeo.setIndex(keep);
    const LAYERS = detail(4, 6, 12);         // how many get drawn follows the tier (applyTier, below)
    for (let l = 1; l <= LAYERS; l += 1) {
      const layer = { value: l / LAYERS };
      const mat = withDetail(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.8 }), "moss-shell", `
  vec3 sc = vDPos * 140.0;
  vec3 sCell = floor(sc);
  float sH = dh3(sCell);
  float sR = length(fract(sc) - 0.5);
  if (vMoss < 0.15 || sH * min(1.0, vMoss * 1.4) < uLayer || sR > 0.62 * (1.0 - uLayer * 0.7)) discard;
  float sT = dh3(sCell + 3.0);
  vec3 sCol = mix(vec3(0.04, 0.08, 0.015), mix(vec3(0.14, 0.24, 0.035), vec3(0.34, 0.43, 0.08), sT), uLayer);
  float sD = smoothstep(0.05, 0.85, uDecay);
  sCol = mix(sCol, vec3(dot(sCol, vec3(0.33))) * vec3(1.55, 1.15, 0.6), sD * 0.9) * (1.0 - sD * 0.3);
  diffuseColor.rgb = sCol;`, "", "", {
        vDecl: "attribute float aMoss; varying float vMoss; uniform float uLayer;",
        vBody: "vMoss = aMoss;\n  transformed += objectNormal * uLayer * 0.05 * aMoss - vec3(0.0, uLayer * uLayer * 0.012 * aMoss, 0.0);",
        fDecl: "varying float vMoss; uniform float uLayer;",
        uniforms: { uLayer: layer },
      });
      mossMats.push(mat);
      const shell = new THREE.Mesh(shellGeo, mat);
      shell.frustumCulled = false;
      shell.userData.odd = l % 2 === 1;
      shellMeshes.push(shell);
      island.add(shell);
    }
  }
  await pause();

  /* ---------- scattering helpers ---------- */
  const dummy = new THREE.Object3D();
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  // random surface points inside each cluster, biased toward its centre; k = 1 at the centre, 0 at the rim
  function picks(clusters, mult) {
    const out = [];
    for (const c of clusters) {
      const pool = [];
      for (let i = 0; i < SN; i += 1) if (dotDir(i, c.d) > c.cos && !nearFace(i)) pool.push(i);
      if (!pool.length) continue;
      const n = Math.round(c.n * mult);
      for (let j = 0; j < n; j += 1) {
        let i = pool[(rnd() * pool.length) | 0];
        const i2 = pool[(rnd() * pool.length) | 0];
        if (rnd() < 0.6 && dotDir(i2, c.d) > dotDir(i, c.d)) i = i2;
        out.push({ i, k: Math.sqrt(clamp01((dotDir(i, c.d) - c.cos) / (1 - c.cos))) });
      }
    }
    return out;
  }
  function scatter(geometry, material, list, place) {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    const p = V(0, 0, 0), n = V(0, 0, 0);
    list.forEach((it, k) => {
      p.set(PA[it.i * 3], PA[it.i * 3 + 1], PA[it.i * 3 + 2]);
      n.set(NA[it.i * 3], NA[it.i * 3 + 1], NA[it.i * 3 + 2]);
      dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      const col = place(dummy, p, n, it.k);
      dummy.updateMatrix();
      mesh.setMatrixAt(k, dummy.matrix);
      mesh.setColorAt(k, col);
    });
    mesh.frustumCulled = false;
    island.add(mesh);
    return mesh;
  }

  /* ---------- orange calcite: dense clusters of small glossy crystal points ---------- */
  const CAL_COLS = ["#f5a35a", "#f08a3c", "#e8732f", "#f9c07f", "#df5f28", "#f6cf9e", "#d44f22", "#ee9a52"].map(lin);
  const calciteMat = withDetail(new THREE.MeshPhysicalMaterial({
    roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1, flatShading: true,
    emissive: lin("#ff6a1e"), emissiveIntensity: 0.22, envMapIntensity: 1.3,
  }), "calcite", `
  diffuseColor.rgb *= 0.86 + dn3(vDPos * 55.0) * 0.3;
  float cG = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(cG) * vec3(0.82, 0.8, 0.78), smoothstep(0.25, 1.0, uDecay) * 0.85);`);
  scatter(new THREE.OctahedronGeometry(1, 0), calciteMat, picks(CALCITE, detail(0.9, 1.2, 2.4)), (d, p, n, k) => {
    const s = (0.01 + rnd() ** 1.8 * 0.032) * (0.6 + 0.8 * k);
    d.position.copy(p).addScaledVector(n, s * (0.3 + rnd() * 0.5 + k * 0.7));
    q1.setFromUnitVectors(UP, n.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.6)).normalize());
    q2.setFromAxisAngle(UP, rnd() * 6.28);
    d.quaternion.copy(q1).multiply(q2);
    d.scale.set(s * (0.7 + rnd() * 0.25), s * (0.9 + rnd() * 0.5), s * (0.7 + rnd() * 0.25));
    return CAL_COLS[(rnd() * CAL_COLS.length) | 0].clone().multiplyScalar(0.85 + rnd() * 0.3);
  });

  /* ---------- quartz: hexagonal prisms with pointed tips, milky cores and bright edges ---------- */
  const crystals = [];
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 });
  function crystal(dir, axis, len, rad, hex, opacity) {
    const s = sampleDir(V(...dir));
    const a = V(...axis).normalize();
    const g = new THREE.Group();
    g.position.copy(s.p).addScaledVector(a, -len * 0.22);
    g.quaternion.setFromUnitVectors(UP, a);
    g.rotateY(rnd() * 6.28);
    const mat = new THREE.MeshPhysicalMaterial({
      color: lin(hex), roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity,
      flatShading: true, side: THREE.DoubleSide, depthWrite: false, emissive: lin("#ff7f6b"), emissiveIntensity: 0.16, envMapIntensity: 1.5,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.96, rad, len * 0.74, 6), mat);
    body.position.y = len * 0.37;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.96, len * 0.26, 6), mat);
    tip.position.y = len * 0.87;
    const coreMat = new THREE.MeshStandardMaterial({ color: lin(hex).lerp(lin("#ffffff"), 0.45), transparent: true, opacity: 0.4, depthWrite: false, roughness: 0.6 });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.42, rad * 0.5, len * 0.62, 6), coreMat);
    core.position.y = len * 0.36;
    g.add(core, body, tip);
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry), edgeMat).translateY(len * 0.37));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(tip.geometry), edgeMat).translateY(len * 0.87));
    island.add(g);
    g.updateMatrix();
    crystals.push({ mat, coreMat, base: mat.color.clone(), opacity });
    return { g, top: V(0, len, 0).applyMatrix4(g.matrix) };
  }
  const big = crystal([0.42, 0.85, 0.05], [0.32, 1, 0.2], 0.86, 0.15, "#ee9283", 0.8);
  crystal([0.62, 0.68, -0.05], [0.9, 0.85, -0.05], 0.56, 0.11, "#ead2ca", 0.62);
  crystal([-0.05, 0.95, 0.32], [-0.25, 1, 0.5], 0.32, 0.075, "#f0a093", 0.78);
  crystal([0.04, 0.96, 0.24], [0.3, 1, 0.6], 0.22, 0.055, "#f2b2a6", 0.75);
  crystal([-0.9, 0.0, 0.42], [-1, 0.55, 0.35], 0.36, 0.085, "#efcfc6", 0.65);
  await pause();

  /* ---------- flowers: cosmos and sea thrift ---------- */
  // painted textures, kept near-white so each flower's material colour tints them
  const canvasTex = (w, h, paint) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    paint(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  // a cosmos petal: broad, toothed at the tip, veined, and darker toward the heart (base at the bottom)
  const petalTex = canvasTex(128, 256, (c, w, h) => {
    const shape = new Path2D();
    shape.moveTo(w * 0.5, h);
    shape.bezierCurveTo(w * 0.16, h * 0.82, w * 0.02, h * 0.4, w * 0.06, h * 0.12);
    shape.quadraticCurveTo(w * 0.14, h * 0.02, w * 0.24, h * 0.07);
    shape.quadraticCurveTo(w * 0.33, h * 0.0, w * 0.42, h * 0.06);
    shape.quadraticCurveTo(w * 0.5, h * 0.0, w * 0.58, h * 0.06);
    shape.quadraticCurveTo(w * 0.67, h * 0.0, w * 0.76, h * 0.07);
    shape.quadraticCurveTo(w * 0.86, h * 0.02, w * 0.94, h * 0.12);
    shape.bezierCurveTo(w * 0.98, h * 0.4, w * 0.84, h * 0.82, w * 0.5, h);
    c.save();
    c.clip(shape);
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, "#4a4a4a"); g.addColorStop(0.2, "#bdbdbd"); g.addColorStop(0.55, "#ffffff"); g.addColorStop(1, "#f4f4f4");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(0, 0, 0, 0.14)";
    c.lineWidth = 1.2;
    for (let i = 0; i < 11; i += 1) {
      const t = i / 10 - 0.5;
      c.beginPath(); c.moveTo(w * 0.5, h); c.quadraticCurveTo(w * (0.5 + t * 0.5), h * 0.5, w * (0.5 + t * 0.84), h * 0.08); c.stroke();
    }
    c.restore();
  });
  // the florets disc: golden-angle dots on an orange dome
  const discTex = canvasTex(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "#a8740a"); g.addColorStop(0.5, "#f2b31f"); g.addColorStop(0.85, "#e88a12"); g.addColorStop(1, "#6e3f08");
    c.fillStyle = g;
    c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, 7); c.fill();
    for (let i = 0; i < 260; i += 1) {
      const a = i * 2.39996, r = Math.sqrt(i / 260) * w * 0.47;
      c.fillStyle = i % 3 ? "rgba(255, 214, 90, .9)" : "rgba(110, 55, 0, .6)";
      c.beginPath(); c.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 1.6 + (i / 260) * 1.2, 0, 7); c.fill();
    }
  });
  // geometry: a cupped, slightly waved petal on a grid (so it can curl) — length along +x, width along z
  const petalGeo = (() => {
    const L = 0.15, W = 0.09;
    const g = new THREE.PlaneGeometry(1, 1, 6, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const v = p.getX(i), u = p.getY(i) + 0.5;
      p.setXYZ(i, u * L, u * u * L * 0.16 + v * v * W * 0.22 + Math.sin(u * 9 + v * 4) * 0.002, v * W);
    }
    g.computeVertexNormals();
    return g;
  })();
  const discGeo = (() => {
    const g = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setY(i, (1 - (p.getX(i) ** 2 + p.getZ(i) ** 2)) * 0.28);
    g.computeVertexNormals();
    return g;
  })();
  // sea thrift: a pompom of tiny pink florets (bumpy ball, speckled shades of pink)
  const pomGeo = (() => {
    const g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position, cols = [];
    const PINKS = ["#f39ac8", "#e7609f", "#f8c2dd", "#d94f8f", "#fbd3e6"].map(lin);
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = vnoise(x * 7, y * 7 + 3, z * 7);
      const r = 1 + n * 0.16 + Math.max(0, vnoise(x * 18, y * 18, z * 18)) * 0.12;
      p.setXYZ(i, x * r, y * r * 0.92, z * r);
      const c = PINKS[Math.min(4, Math.floor((n * 0.5 + 0.5) * 5))];
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    return g;
  })();
  const sphereGeo = new THREE.SphereGeometry(1, 12, 8);
  const COSMOS = ["#d63fa8", "#ef6fb8", "#f6b3d6", "#b98ee8", "#e5262b", "#f7c21a", "#f4a6d0", "#c94fd0"];
  const DRIED = lin("#7d5c46"), ASHEN = lin("#4a423c");
  const STEM = [lin("#4f8a35"), lin("#9b8546"), lin("#4a4233")];
  const HEART = [lin("#ffffff"), lin("#6b5030"), lin("#3a332c")];
  const fade3 = (out, cs, d) => (d < 0.5 ? out.copy(cs[0]).lerp(cs[1], d * 2) : out.copy(cs[1]).lerp(cs[2], (d - 0.5) * 2));
  const flowers = [];
  // kind: "cosmos" (eight wide petals around a florets disc) or "thrift" (a pink pompom on a wiry stem)
  function flower(kind, base, grow, face, h, size, delay, hex) {
    const root = new THREE.Group();
    root.position.copy(base);
    root.quaternion.setFromUnitVectors(UP, grow);
    island.add(root);
    const thrift = kind === "thrift";
    const ramp = [lin(hex), DRIED, ASHEN];
    const headMat = thrift
      ? new THREE.MeshStandardMaterial({ vertexColors: true, color: ramp[0].clone(), roughness: 0.8 })
      : new THREE.MeshStandardMaterial({ map: petalTex, color: ramp[0].clone(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, emissive: lin(hex), emissiveIntensity: 0.08 });
    const stemMat = new THREE.MeshStandardMaterial({ color: STEM[0].clone(), roughness: 0.7 });
    const heartMat = new THREE.MeshStandardMaterial({ map: discTex, color: HEART[0].clone(), roughness: 0.7 });
    const bx = (rnd() - 0.5) * (thrift ? 0.12 : 0.25) * h, bz = (rnd() - 0.5) * (thrift ? 0.12 : 0.25) * h;
    const curve = new THREE.CatmullRomCurve3([V(0, -0.02, 0), V(bx * 0.4, h * 0.45, bz * 0.4), V(bx, h, bz)]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, thrift ? 0.0032 : 0.005, 5), stemMat));
    const leaves = [];
    for (let k = 0; k < (thrift ? 0 : 3); k += 1) {
      const leaf = new THREE.Mesh(sphereGeo, stemMat);
      leaf.position.copy(curve.getPoint(0.2 + k * 0.18));
      leaf.rotation.set(0.9, rnd() * 6.28, 0, "YXZ");
      leaf.scale.set(0.006, 0.003, 0.05);                         // cosmos leaves are thin and feathery
      root.add(leaf);
      leaves.push({ leaf, rx: leaf.rotation.x });
    }
    const head = new THREE.Group();
    head.position.copy(curve.getPoint(1));
    root.add(head);
    const rootInv = root.quaternion.clone().invert();
    head.quaternion.setFromUnitVectors(UP, face.clone().applyQuaternion(rootInv).normalize());
    const petals = [];
    let pom = null;
    if (thrift) {
      pom = new THREE.Mesh(pomGeo, headMat);
      pom.scale.setScalar(0.026 * size);
      pom.position.y = 0.018 * size;
      head.add(pom);
      const bract = new THREE.Mesh(new THREE.ConeGeometry(0.014 * size, 0.016 * size, 8, 1, true), stemMat);
      bract.rotation.x = Math.PI;
      head.add(bract);
    } else {
      for (let k = 0; k < 8; k += 1) {
        const pv = new THREE.Group();
        pv.rotation.y = (k / 8) * Math.PI * 2 + (rnd() - 0.5) * 0.16;
        const pm = new THREE.Mesh(petalGeo, headMat);
        pm.rotation.z = 0.1 + rnd() * 0.08;
        pm.scale.setScalar(size);
        pv.add(pm);
        head.add(pv);
        petals.push({ pv, pm, tilt: pm.rotation.z, fallAt: 0.45 + rnd() * 0.45, drift: V((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5), spin: (rnd() - 0.5) * 8 });
      }
      const heart = new THREE.Mesh(discGeo, heartMat);
      heart.scale.setScalar(0.032 * size);
      heart.position.y = 0.004;
      head.add(heart);
    }
    // droop axes: the stem leans outward, the head hangs toward the ground
    const out = V(grow.x, 0, grow.z).normalize();
    const outLocal = out.applyQuaternion(rootInv);
    const stemAxis = V(0, 1, 0).cross(outLocal).normalize();
    if (stemAxis.lengthSq() < 0.5) stemAxis.set(1, 0, 0);
    const downHead = V(0, -1, 0).applyQuaternion(rootInv).applyQuaternion(head.quaternion.clone().invert());
    const headAxis = V(0, 1, 0).cross(downHead).normalize();
    if (headAxis.lengthSq() < 0.5) headAxis.set(1, 0, 0);
    flowers.push({ root, head, petals, pom, leaves, headMat, ramp, stemMat, heartMat, delay, size, q0: root.quaternion.clone(), h0: head.quaternion.clone(), stemAxis, headAxis, d: -1 });
  }
  const pickColor = () => COSMOS[(rnd() * COSMOS.length) | 0];
  // cosmos: a clump on the top of the stone and a few spilling out of its left side
  {
    const cTop = V(-0.42, 0.88, 0.22).normalize();
    const top = sampleDir(cTop).p;
    const pool = [];
    for (let i = 0; i < SN; i += 1) if (dotDir(i, cTop) > Math.cos(0.4) && N.getY(i) > 0.35 && !nearFace(i)) pool.push(i);
    const used = [];
    const count = detail(5, 6, 9);
    for (let j = 0; j < count * 8 && used.length < count && pool.length; j += 1) {
      const i = pool[(rnd() * pool.length) | 0];
      const p = V(P.getX(i), P.getY(i), P.getZ(i));
      if (used.some((u) => u.distanceTo(p) < 0.1)) continue;
      used.push(p);
      const n = V(N.getX(i), N.getY(i), N.getZ(i));
      const outward = p.clone().sub(top).setY(0);
      const grow = n.clone().multiplyScalar(0.35).add(UP).add(outward.multiplyScalar(1.6)).add(V(rnd() - 0.5, 0, rnd() - 0.5).multiplyScalar(0.25)).normalize();
      const face = grow.clone().multiplyScalar(0.7).add(V(0, 0.15, 1).multiplyScalar(0.55)).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.3)).normalize();
      flower("cosmos", p, grow, face, 0.24 + rnd() * 0.36, 0.85 + rnd() * 0.35, rnd() * 0.45, pickColor());
    }
    const side = V(-0.88, 0.05, 0.45).normalize();
    for (let j = 0; j < detail(2, 2, 3); j += 1) {
      const sp = sampleDir(side.clone().add(V(0, (j - 1) * 0.14, (rnd() - 0.5) * 0.15)));
      if (nearFace(sp.i)) continue;
      const grow = sp.n.clone().multiplyScalar(0.9).add(UP.clone().multiplyScalar(0.65)).add(V(0, 0, 0.2)).normalize();
      const face = grow.clone().add(V(0.3, 0.1, 1)).normalize();
      flower("cosmos", sp.p, grow, face, 0.16 + rnd() * 0.14, 0.8 + rnd() * 0.25, rnd() * 0.45, pickColor());
    }
  }
  await pause();
  // sea thrift: dense cushions of wiry grass with pink pompoms on long stems, tucked into ledges
  const grassMat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  const GRASS = ["#3f7a2e", "#4d8a34", "#2f6324", "#5c9a3c", "#6aa344"].map(lin);
  for (const dir of [[-0.7, 0.35, 0.6], [0.62, -0.05, 0.78], [0.3, 0.6, -0.7]]) {
    const c = sampleDir(V(...dir));
    if (nearFace(c.i)) continue;
    const near = [];
    for (let i = 0; i < SN; i += 1) {
      const dx = PA[i * 3] - c.p.x, dy = PA[i * 3 + 1] - c.p.y, dz = PA[i * 3 + 2] - c.p.z;
      if (dx * dx + dy * dy + dz * dz < 0.12 * 0.12) near.push(i);
    }
    if (!near.length) continue;
    const blades = [];
    for (let k = 0; k < detail(100, 140, 300); k += 1) blades.push({ i: near[(rnd() * near.length) | 0], k: 0 });
    scatter(new THREE.ConeGeometry(0.0032, 1, 3).translate(0, 0.5, 0), grassMat, blades, (d, p, n) => {
      const off = p.clone().sub(c.p);
      const centre = 1 - Math.min(1, off.length() / 0.12);
      d.position.copy(p);
      q1.setFromUnitVectors(UP, n.clone().multiplyScalar(0.8).add(off.multiplyScalar(6)).add(UP.clone().multiplyScalar(0.35)).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.35)).normalize());
      d.quaternion.copy(q1);
      d.scale.set(1, (0.035 + rnd() * 0.04) * (0.5 + centre), 1);
      return GRASS[(rnd() * GRASS.length) | 0].clone();
    });
    for (let k = 0; k < detail(5, 7, 12); k += 1) {
      const i = near[(rnd() * near.length) | 0];
      const p = V(PA[i * 3], PA[i * 3 + 1], PA[i * 3 + 2]);
      const grow = c.n.clone().multiplyScalar(0.7).add(p.clone().sub(c.p).multiplyScalar(5)).add(UP.clone().multiplyScalar(0.6)).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.4)).normalize();
      flower("thrift", p, grow, grow, 0.12 + rnd() * 0.14, 0.85 + rnd() * 0.35, rnd() * 0.45, "#ffffff");
    }
  }
  await pause();

  /* ---------- ash: grey flakes that drift down while the garden dies ---------- */
  // (all of them are made; how many are drawn + moved follows the tier: applyTier, below)
  const ASH_N = detail(220, 220, 520);
  const ashSeed = new Float32Array(ASH_N * 4);
  for (let i = 0; i < ASH_N; i += 1) ashSeed.set([(rnd() - 0.5) * 7, rnd() * 6, (rnd() - 0.5) * 6 + 0.5, rnd() * 6.28], i * 4);
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ASH_N * 3), 3));
  const ashMat = new THREE.PointsMaterial({ color: lin("#57534d"), size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
  const ash = new THREE.Points(ashGeo, ashMat);
  ash.frustumCulled = false;
  scene.add(ash);
  const ASH_DARK = lin("#57534d"), ASH_LIGHT = lin("#b3aca3");
  // embers: glowing sparks rising out of the dying garden
  const EMB_N = detail(90, 90, 220);
  const embSeed = new Float32Array(EMB_N * 4);
  for (let i = 0; i < EMB_N; i += 1) embSeed.set([(rnd() - 0.5) * 4, rnd() * 6, (rnd() - 0.5) * 3 + 0.4, rnd() * 6.28], i * 4);
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(EMB_N * 3), 3));
  const embMat = new THREE.PointsMaterial({ color: 0xff7a2a, size: 3.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const embers = new THREE.Points(embGeo, embMat);
  embers.frustumCulled = false;
  scene.add(embers);
  let ashOn = ASH_N, embOn = EMB_N;          // particles drawn + animated at the current tier
  await pause();

  /* ---------- carriers: everything that isn't drawn with the break shader (flowers, crystals, thrift
     grass) is wrapped in a group that follows its nearest shard ---------- */
  const carriers = [];
  {
    const box3 = new THREE.Box3(), cen = V(0, 0, 0);
    for (const obj of island.children.slice()) {
      if (obj.material?.userData?.brk) continue;
      if (obj.isInstancedMesh) {                  // (its bounds are just the base geometry's: average the instances)
        cen.set(0, 0, 0);
        const m = obj.instanceMatrix.array;
        for (let i = 0; i < obj.count; i += 1) cen.x += m[i * 16 + 12], cen.y += m[i * 16 + 13], cen.z += m[i * 16 + 14];
        cen.divideScalar(Math.max(1, obj.count));
      } else {
        box3.setFromObject(obj);
        if (box3.isEmpty()) continue;
        box3.getCenter(cen);
      }
      let best = 0, bd = Infinity;
      shardC.forEach((c, k) => { const d = c.distanceToSquared(cen); if (d < bd) { bd = d; best = k; } });
      const carrier = new THREE.Group();
      island.add(carrier);
      carrier.add(obj);
      carriers.push({ carrier, k: best });
    }
  }
  // the flowers, crystals and grass burn away like the stone (their noise in world space)
  island.traverse((o) => {
    const mat = o.material;
    if (!mat || mat.userData.brk || mat.userData.burn) return;
    mat.userData.burn = true;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uGone = goneU;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>\n${BURN_VDECL}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n#ifdef USE_INSTANCING\n  vBurnP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\n  vBurnP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif`)
        .replace("#include <project_vertex>", "#include <project_vertex>\n  vBurnZ = -mvPosition.z;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\n${BURN_FDECL}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\n${BURN_FRAG}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${BURN_EMIS}`);
    };
    mat.customProgramCacheKey = () => `lab-burn-${mat.type}`;
  });
  const cq = new THREE.Quaternion(), cax = V(0, 0, 0), cv = V(0, 0, 0);
  function placeCarriers(b) {
    for (const { carrier, k } of carriers) {
      const r = shardR[k];
      cq.setFromAxisAngle(cax.set(r.x, r.y, r.z), r.w * b);
      carrier.quaternion.copy(cq);
      // x → R(x − C) + C + T   ⇒   position = C − R·C + T
      cv.copy(shardC[k]).applyQuaternion(cq);
      carrier.position.copy(shardC[k]).sub(cv).addScaledVector(shardV[k], b);
      carrier.position.y -= 1.4 * b * b;
    }
  }

  /* ---------- markers, wires, card ---------- */
  const extreme = (dx, dy, dz) => {
    let best = -Infinity;
    const out = V(0, 0, 0);
    for (let i = 0; i < SN; i += 1) {
      const d = P.getX(i) * dx + P.getY(i) * dy + P.getZ(i) * dz;
      if (d > best) { best = d; out.set(P.getX(i), P.getY(i), P.getZ(i)); }
    }
    return out;
  };
  const anchors = [big.top.clone(), extreme(-1, 0.15, 0.35), extreme(0.15, -1, 0.3), extreme(1, 0.05, 0.25)];

  const SVGNS = "http://www.w3.org/2000/svg";
  const wiresSvg = section.querySelector(".lab__wires");
  const callouts = [...section.querySelectorAll("[data-i]")].sort((p, q) => p.dataset.i - q.dataset.i);
  const markers = anchors.map((_, i) => {
    const m = document.createElement("button");
    m.className = "lab__marker";
    m.type = "button";
    m.setAttribute("aria-label", `Show ${WORKS[i].title}`);
    pin.appendChild(m);
    return m;
  });
  const wires = anchors.map(() => { const l = document.createElementNS(SVGNS, "polyline"); wiresSvg.appendChild(l); return l; });
  const card = section.querySelector(".lab__card");
  callouts.forEach((c, i) => {
    const w = WORKS[i];
    if (!w) return;
    if (c.classList.contains("lab__box")) {
      c.innerHTML = `<p class="lab__box-head"><b>${w.title}</b><span>0${i + 1}/0${WORKS.length}</span></p><p>${w.kind}</p><p>${w.blurb}</p>`;
    } else {
      c.innerHTML = `<b><i>0${i + 1}</i>${w.title}</b><span>${w.blurb}</span>`;
    }
  });
  const tagEl = section.querySelector(".lab__tag");
  WORKS.forEach((w) => { const im = new Image(); im.src = w.img; });
  const screen = anchors.map(() => ({ x: 0, y: 0, vis: 1 }));

  let active = -1, hideTimer = 0, ending = false;
  function show(i) {
    clearTimeout(hideTimer);
    if (i === active || ending) return;
    active = i;
    // hidden, the card is inert (its link stays out of the Tab order); it's let back in before its
    // content changes, so the live region still announces each project
    card.inert = false;
    const w = WORKS[i];
    const thumb = card.querySelector(".lab__thumb");
    thumb.style.backgroundImage = `url("${w.img}")`;
    thumb.classList.add("has-img");
    card.querySelector(".lab__card-meta").textContent = `0${i + 1} / 0${WORKS.length} — ${w.kind}`;
    card.querySelector(".lab__card-title").textContent = w.title;
    card.querySelector(".lab__card-desc").textContent = w.desc;
    if (tagEl) tagEl.dataset.count = `0${i + 1}/0${WORKS.length}`;   // drawn by CSS: the tag sits inside the H2
    const link = card.querySelector(".lab__card-link");
    link.hidden = !w.url;
    link.href = w.url || "#lab";
    link.target = w.url ? "_blank" : "";
    link.rel = "noopener";
    markers.forEach((m, k) => m.classList.toggle("is-on", k === i));
    wires.forEach((l, k) => l.classList.toggle("is-on", k === i));
    callouts.forEach((c, k) => c.classList.toggle("is-on", k === i));
    card.classList.add("is-on");
    cardSize = null;
  }
  let hoverLock = false;       // true while the pointer is on a marker / label / the stone / the card
  let scrollIdx = 0, inRange = false;
  function hide() {
    active = -1;
    card.classList.remove("is-on");
    card.inert = true;
    [...markers, ...wires, ...callouts].forEach((el) => el.classList.remove("is-on"));
  }
  function hideSoon() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      hoverLock = false;
      if (inRange) { active = -1; show(scrollIdx); } else hide();      // fall back to the project the scroll is on
    }, 250);
  }
  [...markers, ...callouts].forEach((el, k) => {
    const i = k % anchors.length;
    el.addEventListener("pointerenter", () => { hoverLock = true; show(i); });
    el.addEventListener("pointerleave", hideSoon);
    el.addEventListener("focus", () => { hoverLock = true; show(i); });
    el.addEventListener("blur", hideSoon);
  });
  [...markers, ...callouts].forEach((el, k) => el.addEventListener("click", () => {
    const w = WORKS[k % anchors.length];
    if (w.url && !ending) window.open(w.url, "_blank", "noopener");
  }));
  stage.addEventListener("click", () => { if (overStone && !ending && active >= 0 && WORKS[active].url) window.open(WORKS[active].url, "_blank", "noopener"); });
  card.addEventListener("pointerenter", () => { hoverLock = true; clearTimeout(hideTimer); });
  card.addEventListener("pointerleave", hideSoon);
  // keyboard: tabbing from a marker into the card's link keeps the card open
  card.addEventListener("focusin", () => { hoverLock = true; clearTimeout(hideTimer); });
  card.addEventListener("focusout", hideSoon);

  // hovering the stone itself opens the nearest marker's project
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let overStone = false, lastRay = 0;
  pin.addEventListener("pointermove", (e) => {
    if (ending || e.target.closest(".lab__card, .lab__marker, [data-i]")) return;
    if (e.timeStamp - lastRay < 80) return;
    lastRay = e.timeStamp;
    const r = stage.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    overStone = ray.intersectObject(rock).length > 0;
    if (overStone) {
      let best = 0, bd = Infinity;
      screen.forEach((s, k) => {
        const d = Math.hypot(s.x - (e.clientX - r.left), s.y - (e.clientY - r.top)) / (0.4 + s.vis);
        if (d < bd) { bd = d; best = k; }
      });
      hoverLock = true;
      show(best);
    } else if (hoverLock) hideSoon();
  });
  pin.addEventListener("pointerleave", () => { overStone = false; hideSoon(); });

  /* ---------- layout + quality ---------- */
  let baseZ = 8.4, endQuality = false;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    // narrow screens: move back just far enough to fit the island's width (~3.4 units)
    baseZ = w / h < 1.2 ? Math.max(8.4, 3.4 / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(w / h, 0.3))) : 8.4;
    camera.updateProjectionMatrix();
    // (the ending fills the screen with the stone's most expensive shading: a little lower there)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.pick(1, 1.5, 1.75), endQuality ? 1.25 : 9));
    renderer.setSize(w, h, false);
  }
  // the tier (index.html) decides how many moss shells are drawn (evenly spread through the fur's
  // height) and how many ash flakes + embers fly; it can change while you browse
  function applyTier() {
    const want = Math.min(shellMeshes.length, perf.pick(3, 6, 12)), n = shellMeshes.length;
    shellMeshes.forEach((m, i) => { m.userData.tierOff = Math.floor(((i + 1) * want) / n) === Math.floor((i * want) / n); });
    ashOn = Math.round(ASH_N * perf.pick(0.45, 0.75, 1));
    embOn = Math.round(EMB_N * perf.pick(0.45, 0.75, 1));
    ashGeo.setDrawRange(0, ashOn);
    embGeo.setDrawRange(0, embOn);
    resize();
  }
  new ResizeObserver(resize).observe(stage);
  applyTier();
  window.addEventListener("perftier", applyTier);

  const v3 = V(0, 0, 0), nrm = V(0, 0, 0), toCam = V(0, 0, 0);
  // layout reads (sizes + callout boxes relative to the pin) are cached and only refreshed on resize,
  // so the per-frame work below never forces the browser to recalculate layout
  let box = null, cardSize = null;
  function measure() {
    const pr = pin.getBoundingClientRect();
    box = {
      w: stage.clientWidth, h: stage.clientHeight,
      callouts: callouts.map((c) => { const r = c.getBoundingClientRect(); return { left: r.left - pr.left, right: r.right - pr.left, bottom: r.bottom - pr.top, width: r.width }; }),
    };
  }
  window.addEventListener("resize", () => { box = null; cardSize = null; });
  const wirePts = anchors.map(() => "");
  function placeUi() {
    if (!box) measure();
    const w = box.w, h = box.h;
    island.updateMatrixWorld(true);
    anchors.forEach((p, i) => {
      v3.copy(p).applyMatrix4(island.matrixWorld);
      nrm.copy(p).normalize().transformDirection(island.matrixWorld);
      toCam.copy(camera.position).sub(v3).normalize();
      const facing = i === 0 ? 1 : nrm.dot(toCam);
      v3.project(camera);
      // (snapped to half pixels: the DOM is only touched when a marker visibly moves)
      const x = Math.round((v3.x + 1) * w) / 2, y = Math.round((1 - v3.y) * h) / 2;
      screen[i] = { x, y, vis: facing > -0.1 ? 1 : 0 };
      setStyle(markers[i], "transform", `translate(${x}px, ${y}px)`);
      setStyle(markers[i], "opacity", facing > -0.1 ? "1" : "0.25");
      // wire: from the callout's underline end, diagonal, then a short run into the marker
      const cr = box.callouts[i];
      const right = cr.left + cr.width / 2 > x;
      const sx = right ? cr.left : cr.right, sy = cr.bottom;
      const ex = x + (sx > x ? 22 : -22);
      const pts = cr.width ? `${sx},${sy} ${ex},${y} ${x},${y}` : "";
      if (pts !== wirePts[i]) { wirePts[i] = pts; wires[i].setAttribute("points", pts); }
    });
    if (active >= 0) {
      const s = screen[active];
      // the card's size only changes with its content (show) or the window (resize): measured then, not every frame
      if (!cardSize) cardSize = { w: card.offsetWidth, h: card.offsetHeight };
      const cw = cardSize.w, ch = cardSize.h;
      if (w > 900) {
        // open clear of the big left title, the right-side .lab__box, and the bottom-right .lab__about panel
        let cx = s.x < w * 0.56 ? s.x + 36 : s.x - cw - 36;
        cx = Math.max(Math.min(w * 0.3, 330), Math.min(cx, w - cw - 260));
        const maxY = Math.max(120, h - ch - 190);
        const cy = Math.min(Math.max(s.y - ch / 2, 180), maxY);
        setStyle(card, "left", `${Math.round(cx)}px`);
        setStyle(card, "top", `${Math.round(cy)}px`);
      }
    }
  }

  /* ---------- the dying garden ---------- */
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), fallV = V(0, 0, 0);
  const tmpC = new THREE.Color();
  let lastBloom = -1, life = 1;
  function wilt(bloomDecay) {
    if (Math.abs(bloomDecay - lastBloom) < 1e-4) return;
    lastBloom = bloomDecay;
    let sum = 0;
    for (const fl of flowers) {
      const d = clamp01(bloomDecay * 1.45 - fl.delay);
      sum += d;
      if (d === fl.d) continue;
      fl.d = d;
      // stem leans out, head hangs down
      fl.root.quaternion.copy(fl.q0).multiply(qa.setFromAxisAngle(fl.stemAxis, smooth(0.1, 1, d) * 0.55));
      fl.head.quaternion.copy(fl.h0).multiply(qa.setFromAxisAngle(fl.headAxis, Math.pow(d, 1.4) * 1.5));
      fade3(fl.headMat.color, fl.ramp, d);
      if (fl.headMat.emissive) fl.headMat.emissiveIntensity = 0.08 * (1 - d);
      fade3(fl.stemMat.color, STEM, smooth(0.1, 1, d));
      fade3(fl.heartMat.color, HEART, d);
      fl.leaves.forEach((l) => { l.leaf.rotation.x = l.rx + d * 0.7; });
      if (fl.pom) fl.pom.scale.setScalar(0.026 * fl.size * (1 - d * 0.35));
      // petals curl shut, shrivel, then let go one by one and fall
      const toLocal = qb.copy(fl.root.quaternion).multiply(fl.head.quaternion);
      for (const p of fl.petals) {
        p.pm.rotation.z = p.tilt + smooth(0, 0.7, d) * 1.15;
        const t = clamp01((d - p.fallAt) / (1 - p.fallAt));
        p.pm.scale.setScalar(fl.size * (1 - d * 0.28) * (1 - t * 0.5));
        p.pm.visible = t < 0.98;
        if (t > 0) {
          fallV.set(p.drift.x * t, -(t * t) * 1.1 - t * 0.08, p.drift.z * t);
          fallV.applyQuaternion(qa.copy(toLocal).multiply(p.pv.quaternion).invert());
          p.pm.position.copy(fallV);
          p.pm.rotation.x = p.spin * t;
        } else {
          p.pm.position.set(0, 0, 0);
          p.pm.rotation.x = 0;
        }
      }
    }
    life = flowers.length ? 1 - sum / flowers.length : 1;
  }

  /* ---------- the end overlay + pin paint ---------- */
  const endEl = section.querySelector(".lab__end");
  const lifeEl = section.querySelector("[data-lab-life]");
  const styled = new WeakMap();          // last value written per element + property (skip no-op style writes)
  const setStyle = (el, prop, value, isVar) => {
    let m = styled.get(el);
    if (!m) styled.set(el, (m = {}));
    if (m[prop] === value) return;
    m[prop] = value;
    if (isVar) el.style.setProperty(prop, value); else el.style[prop] = value;
  };

  // the point (fraction of the whole section's scroll) where "Life left" reaches 000 — script.js turns
  // the site red from there on (same life curve as wilt() + the red text below)
  {
    const lifeAt = (f) => {
      const bd = smooth(0.03, 0.55, f);
      return 1 - flowers.reduce((t, fl) => t + clamp01(bd * 1.45 - fl.delay), 0) / Math.max(1, flowers.length);
    };
    let f = 0;
    while (f < 1 && lifeAt(f) > 0.012) f += 0.002;
    section.dataset.deathAt = ((PHASE.projects + PHASE.decay * f) / PHASE_SUM).toFixed(4);
    window.dispatchEvent(new Event("scroll"));
  }

  /* ---------- the end of the world, around the stone ----------
     sky: paper → hazy amber → burning orange → blood-red dusk → black ash, with a sun that swells,
     reddens and sinks behind the stone; a heartbeat line that slows, weakens and flatlines with the
     garden's life; and a log of what has been lost. */
  const skyEl = section.querySelector(".lab__sky");
  const ecg = section.querySelector(".lab__ecg");
  const ecx = ecg?.getContext("2d");
  const logEl = section.querySelector(".lab__log");
  const logLines = logEl ? [...logEl.children].map((li) => ({ li, at: +li.dataset.at, on: false })) : [];
  const SKY = [[0, 242, 242, 238], [0.14, 236, 214, 176], [0.3, 214, 122, 72], [0.45, 128, 34, 26], [0.6, 30, 22, 22], [1, 16, 14, 14]];
  const SUN = [[0, 255, 236, 180], [0.25, 255, 150, 70], [0.45, 214, 46, 26], [1, 160, 20, 14]];
  const ramp = (keys, t) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i += 1;
    const [t0, ...a] = keys[i], [t1, ...b] = keys[i + 1];
    const k = clamp01((t - t0) / (t1 - t0));
    return a.map((v, j) => lerp(v, b[j], k));
  };
  const rgb = (c, a = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a.toFixed(3)})`;
  let skyBg = "", lastReveal = -1;
  function paintSky(f) {
    const base = ramp(SKY, f);
    const top = base.map((v) => v * (1 - smooth(0.1, 0.45, f) * 0.4));
    const sun = ramp(SUN, f);
    const sunA = smooth(0.04, 0.16, f) * (1 - smooth(0.5, 0.64, f));
    const sunY = lerp(36, 70, smooth(0.1, 0.62, f)), sunR = lerp(15, 22, smooth(0.1, 0.5, f));
    const vig = smooth(0.2, 0.6, f) * 0.6;
    const bg =
      `radial-gradient(circle at 50% ${sunY}%, ${rgb(sun, sunA)} 0, ${rgb(sun, sunA)} ${sunR}vmin, ${rgb(sun, sunA * 0.45)} ${sunR * 1.15}vmin, ${rgb(sun, 0)} ${sunR * 3.4}vmin),` +
      `radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0) 38%, rgba(0, 0, 0, ${vig.toFixed(3)}) 100%),` +
      `linear-gradient(to bottom, ${rgb(top)}, ${rgb(base)})`;
    if (bg !== skyBg) skyEl.style.background = skyBg = bg;   // repaint only when it actually changed
    return base;
  }
  /* ---------- the sky washes away like ink ----------
     Once the stone bursts, the dark sky is drawn here instead of by the page (the same gradient and
     vignette, so the hand-over can't be seen) and dissolves like ink in water: blots open up from the
     stone outward along a curling noise field, their gooey edges bleeding a little deep red, until the
     section pinned underneath (the pixel portrait) is uncovered. It's drawn first, behind the stone, in
     the stone's own scene (no extra canvas). Reduced motion keeps the page's plain fade. */
  const inkU = {
    uP: { value: 0 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uO: { value: new THREE.Vector2() },
    uTop: { value: new THREE.Color() }, uBase: { value: new THREE.Color() },
  };
  {
    const base = ramp(SKY, 1);                              // the sky at its last stop (paintSky): no sun left
    inkU.uBase.value.setRGB(base[0] / 255, base[1] / 255, base[2] / 255);
    inkU.uTop.value.setRGB((base[0] * 0.6) / 255, (base[1] * 0.6) / 255, (base[2] * 0.6) / 255);
  }
  const inkSky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: inkU,
    depthTest: false,
    depthWrite: false,
    // drawn in the solid pass (so it comes first, behind the stone) but blended, alpha kept straight
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
uniform float uP, uTime;
uniform vec2 uRes, uO;
uniform vec3 uTop, uBase;
varying vec2 vUv;
float ih(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float inoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(ih(i), ih(i + vec2(1.0, 0.0)), u.x), mix(ih(i + vec2(0.0, 1.0)), ih(i + vec2(1.0, 1.0)), u.x), u.y); }
float ifbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * inoise(p); p = p * 2.02 + 3.7; a *= 0.5; } return v; }
void main() {
  // the sky as the page paints it by now: a linear fall-off from the top + the vignette
  vec3 col = mix(uTop, uBase, 1.0 - vUv.y);
  float r = length((vUv - 0.5) * 2.0) / 1.41421;
  col *= 1.0 - 0.6 * clamp((r - 0.38) / 0.62, 0.0, 1.0);
  // when each spot clears: nearer the stone sooner (0 at the stone, ~1 at the corners), pushed around by
  // a curling (domain-warped) field so the clearing grows in inky blots and tendrils
  vec2 px = vUv * uRes;
  vec2 q = px / min(uRes.x, uRes.y) * 3.2;
  vec2 w = vec2(ifbm(q + uTime * 0.06), ifbm(q + 5.2 - uTime * 0.05));
  float n = ifbm(q * 1.5 + w * 2.4);
  float v = length(px - uO) / (0.5 * length(uRes)) * 0.7 + n * 0.5;
  float edge = uP * 1.45 - 0.05;                           // the front of the clearing
  float a = smoothstep(edge - 0.012, edge + 0.012, v);    // a crisp, gooey ink edge (not a haze)
  // ink pools darker just outside the clearing, with a little of the dying red bleeding into it
  float rim = (1.0 - smoothstep(0.0, 0.07, v - edge)) * step(edge, v) * step(0.001, uP);
  col = mix(col, vec3(0.28, 0.03, 0.02), rim * 0.65);
  gl_FragColor = vec4(col, a);
}`,
  }));
  inkSky.frustumCulled = false;
  inkSky.renderOrder = -10;
  inkSky.visible = false;
  scene.add(inkSky);
  // true while the ink layer carries the sky (the page's own sky is hidden then)
  function washSky(on, dz, now) {
    const show = on && dz > 0 && !reduceMotion;
    inkSky.visible = show;
    if (!show) return false;
    const w = stage.clientWidth, h = stage.clientHeight;
    island.updateMatrixWorld(true);
    v3.set(0, 0, 0).applyMatrix4(island.matrixWorld).project(camera);
    inkU.uO.value.set(((v3.x + 1) / 2) * w, ((v3.y + 1) / 2) * h);   // (gl coordinates: y up)
    inkU.uRes.value.set(w, h);
    inkU.uP.value = smooth(0.03, 0.92, dz);
    inkU.uTime.value = now / 1000;
    return true;
  }

  // one heartbeat: P wave, QRS spike, T wave (phase 0–1)
  const beat = (p) => 0.12 * Math.exp(-(((p - 0.12) / 0.025) ** 2)) - 0.15 * Math.exp(-(((p - 0.215) / 0.008) ** 2))
    + Math.exp(-(((p - 0.235) / 0.01) ** 2)) - 0.3 * Math.exp(-(((p - 0.255) / 0.01) ** 2)) + 0.25 * Math.exp(-(((p - 0.45) / 0.045) ** 2));
  let ecgAt = 0;
  function drawEcg(t, life) {
    if (t - ecgAt < 1 / 30) return;
    ecgAt = t;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = Math.round(ecg.clientWidth * dpr), H = Math.round(ecg.clientHeight * dpr);
    if (!W || !H) return;
    if (ecg.width !== W || ecg.height !== H) { ecg.width = W; ecg.height = H; }
    ecx.clearRect(0, 0, W, H);
    const alive = life > 0.015;
    const bpm = lerp(26, 78, life), amp = H * 0.4 * Math.min(1, life * 1.4 + 0.15);
    const speed = W / 3.2;                                   // px / s the trace runs at
    const k = smooth(0.45, 0.08, life);
    const col = [lerp(143, 255, k), lerp(240, 74, k), lerp(168, 58, k)];
    const grad = ecx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, rgb(col, 0)); grad.addColorStop(0.6, rgb(col, 0.55)); grad.addColorStop(1, rgb(col, 1));
    ecx.strokeStyle = grad;
    ecx.lineWidth = 1.6 * dpr;
    ecx.beginPath();
    let y = H / 2;
    for (let x = 0; x <= W; x += 2 * dpr) {
      const tt = t - (W - x) / speed;
      y = H / 2 - (alive ? beat((((tt * bpm) / 60) % 1 + 1) % 1) * amp : 0);
      if (x === 0) ecx.moveTo(x, y); else ecx.lineTo(x, y);
    }
    ecx.stroke();
    ecx.fillStyle = rgb(col, 1);
    ecx.beginPath(); ecx.arc(W - 2 * dpr, y, 3 * dpr, 0, 7); ecx.fill();
    ecx.font = `600 ${10 * dpr}px "Geist Mono", ui-monospace, monospace`;
    ecx.textAlign = "right";
    const label = alive ? `♥ ${Math.round(bpm)} BPM` : (Math.floor(t * 2) % 2 ? "NO PULSE" : "");
    ecx.fillText(label, W - 14 * dpr, H / 2 - amp - 10 * dpr);
  }

  /* Scroll steps through the projects. For each one the island turns until that project's marker
     faces the camera (always rotating forward, so a full scroll is a few slow turns), and the card,
     marker, wire and label for that project light up. */
  const faceAngle = anchors.map((p) => -Math.atan2(p.x, p.z));
  const stepSpin = [];
  faceAngle.forEach((t, i) => {
    if (i > 0) while (t < stepSpin[i - 1] + 1.4) t += Math.PI * 2;      // keep turning the same way, at least ~80°
    stepSpin.push(t);
  });
  const SPIN_END = stepSpin[stepSpin.length - 1] + Math.PI * 2.4;     // a bit over one more full turn

  let spin = stepSpin[0], last = 0, cleared = false;
  const pinnedAngle = section.dataset.angle !== undefined;
  let lastIdx = -1;
  /* ---------- sound: the rock shattering ----------
     Synthesised (no files), quiet, and only when the visitor entered "with sound" (window.__sound).
     Built to sound like stone rather than a drum: a muffled low thud (filtered noise, not a tone), a
     quick split crack made of a few micro-cracks, gravel crumbling away (dozens of small grains,
     thinning out), all through a short generated room echo. Plays once as the shatter starts, and
     again only after scrolling back above it. */
  const sfx = (() => {
    let ac = null, room = null, armed = true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const noise = (seconds) => {
      const n = Math.max(1, Math.floor(ac.sampleRate * seconds)), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
      return buf;
    };
    function setup() {
      ac = new Ctx();
      const comp = ac.createDynamicsCompressor();
      comp.connect(ac.destination);
      // a small room: 0.9 s of decaying noise as the impulse
      const n = Math.floor(ac.sampleRate * 0.9), ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c += 1) { const d = ir.getChannelData(c); for (let i = 0; i < n; i += 1) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      const conv = ac.createConvolver(), wet = ac.createGain();
      conv.buffer = ir; wet.gain.value = 0.22;
      conv.connect(wet).connect(comp);
      room = { dry: comp, wet: conv };
    }
    function hit(t, seconds, type, freq, q, level, decay, sweepTo) {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = noise(seconds);
      f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + decay);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      src.connect(f).connect(g);
      g.connect(room.dry); g.connect(room.wet);
      src.start(t); src.stop(t + seconds);
    }
    function shatter() {
      if (window.__sound !== true || !Ctx || document.hidden) return;
      if (!ac) setup();
      if (ac.state === "suspended") ac.resume();
      const t0 = ac.currentTime + 0.01, V = 0.3;                // (kept low)
      hit(t0, 0.6, "lowpass", 260, 0.7, 0.9 * V, 0.55, 70);      // the thud
      for (let i = 0; i < 4; i += 1) hit(t0 + i * (0.006 + Math.random() * 0.012), 0.06, "bandpass", 1600 + Math.random() * 1800, 1.2, (0.55 - i * 0.1) * V, 0.05);   // the split
      for (let i = 0; i < 38; i += 1) {                          // gravel falling away, thinning out
        const at = t0 + 0.05 + Math.pow(Math.random(), 1.9) * 1.1;
        const late = (at - t0) / 1.15;
        hit(at, 0.04, "bandpass", 500 + Math.random() * 2600, 1.8, (0.32 * (1 - late) + 0.04) * V * (0.5 + Math.random() * 0.5), 0.02 + Math.random() * 0.03);
      }
      hit(t0 + 0.04, 1.4, "lowpass", 180, 0.5, 0.35 * V, 1.3, 60); // a low settling rumble
    }
    return {
      update(dz) {
        if (armed && dz > 0.02) { armed = false; shatter(); }
        else if (!armed && dz < 0.005) armed = true;
      },
    };
  })();

  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
    last = now;
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight;
    const span = section.offsetHeight - vh;
    const unit = span / PHASE_SUM;
    const forced = section.dataset.progress;                        // static previews: data-progress="0–1" (whole section)
    const s = forced !== undefined ? +forced * span : Math.min(span, Math.max(0, -r.top));
    const prog = clamp01(s / (PHASE.projects * unit));
    const f = clamp01((s - PHASE.projects * unit) / (PHASE.decay * unit));
    const hold = clamp01((s - (PHASE.projects + PHASE.decay) * unit) / (PHASE.hold * unit));
    const dz = clamp01((s - (PHASE.projects + PHASE.decay + PHASE.hold) * unit) / (PHASE.shatter * unit));
    scrollIdx = Math.min(WORKS.length - 1, Math.floor(prog * WORKS.length));

    // into / out of the ending
    if ((f > 0) !== ending) {
      ending = f > 0;
      pin.classList.toggle("is-ending", ending);
      endQuality = ending;
      resize();
      if (ending) { hoverLock = false; clearTimeout(hideTimer); hide(); overStone = false; }
      else lastIdx = -1;
    }
    inRange = !ending && (forced !== undefined || (r.top < vh * 0.45 && r.bottom > vh * 0.55));

    const e = easeInOut(f);
    if (pinnedAngle) spin = (parseFloat(section.dataset.angle) || 0) * Math.PI / 180;
    else if (!ending) {
      // glide between the step angles: eased toward the current project's angle, with a gentle sway
      const sway = reduceMotion ? 0 : Math.sin(now / 1000 * 0.6) * 0.05;
      spin += (stepSpin[scrollIdx] + sway - spin) * (reduceMotion ? 1 : 1 - Math.exp(-dt / 0.45));
    } else {
      const target = lerp(stepSpin[stepSpin.length - 1], SPIN_END, e) + hold * 0.03 + dz * 0.05;
      // eased, but locked on near the end so the camera can never end up inside an edge
      spin += (target - spin) * (reduceMotion || f > 0.6 ? 1 : 1 - Math.exp(-dt / 0.12));
    }
    sfx.update(dz);
    // scrolling to a new project always wins over a hover that happens to be resting under the cursor
    if (!ending && scrollIdx !== lastIdx) {
      lastIdx = scrollIdx;
      if (!pinnedAngle) { hoverLock = false; clearTimeout(hideTimer); if (inRange) { active = -1; show(scrollIdx); } }
    }
    if (!ending && !pinnedAngle && !hoverLock) {
      if (inRange && active !== scrollIdx) show(scrollIdx);
      else if (!inRange && active >= 0) hide();
    }

    // the island: project tilt + bob; at the end it grows and turns (tipped forward so you watch the
    // garden die), trembles while its cracks heat up, then shatters and the shards fly past the camera
    const grow = easeInOut(smooth(0, 1, f));
    // once the stone is big on screen, fewer moss shells are plenty (and cut the overdraw)
    const thin = f > 0.3;
    for (const m of shellMeshes) m.visible = !m.userData.tierOff && !(thin && m.userData.odd);
    const bob = reduceMotion || pinnedAngle ? 0 : Math.sin(now / 1000 * 1.2) * 0.04 * (1 - grow);
    const heat = smooth(0.82, 1, f) * 0.35 + hold * 0.65;
    const shake = reduceMotion ? 0 : heat * (1 - dz) * 0.018;
    island.rotation.set(lerp(0.16 + prog * 0.1, 0.32, grow), spin, 0.05 * (1 - grow));
    island.position.set(Math.sin(now * 0.071) * shake, BASE_Y + bob + Math.sin(now * 0.093) * shake, 0);
    const sc = lerp(BASE_S * (0.95 + Math.sin(prog * Math.PI) * 0.1), 1.7, grow);
    island.scale.setScalar(sc);
    bumpU.value = sc;
    // the break: fast at first, slowing as the shards fly out of frame
    const brk = 1 - Math.pow(1 - smooth(0.02, 1, dz), 2.2);
    breakU.value = brk;
    goneU.value = brk > 0.001 ? Math.max(1e-4, smooth(0.3, 0.92, brk)) : 0;
    heatU.value = Math.min(1, heat + smooth(0, 0.06, dz)) * (1 - smooth(0.3, 0.9, dz));
    placeCarriers(brk);
    island.visible = dz < 0.999;
    camera.position.set(0, lerp(0.55, 0.3, grow), lerp(baseZ, baseZ * 0.86, grow) - dz * 0.6);
    camera.lookAt(0, lerp(0, BASE_Y * 0.6, grow), 0);

    // the garden dies
    const L = smooth(0, 0.95, f);
    wilt(smooth(0.03, 0.55, f));
    decayU.value = smooth(0.03, 0.62, f);
    key.color.copy(KEY_WARM).lerp(KEY_COLD, L);
    key.intensity = lerp(1.55, 0.85, L);
    hemi.intensity = lerp(0.3, 0.2, L);
    rim.intensity = lerp(0.6, 0.2, L);
    doom.intensity = lerp(0, 0.9, smooth(0.15, 0.9, f));
    rockMat.envMapIntensity = lerp(0.65, 0.4, L);
    for (const m of mossMats) m.envMapIntensity = lerp(0.8, 0.45, L);
    calciteMat.emissiveIntensity = lerp(0.18, 0, smooth(0.2, 0.9, f));
    const cD = smooth(0.25, 0.9, f);
    for (const c of crystals) {
      c.mat.color.copy(c.base).lerp(tmpC.setRGB(0.22, 0.21, 0.21), cD * 0.75);
      c.mat.opacity = lerp(c.opacity, 0.88, cD);
      c.mat.emissiveIntensity = 0.1 * (1 - cD);
      c.coreMat.opacity = lerp(0.28, 0.55, cD);
    }
    // ash falls, embers rise
    ashMat.opacity = smooth(0.12, 0.5, f) * 0.75;
    ashMat.color.copy(ASH_DARK).lerp(ASH_LIGHT, smooth(0.3, 0.5, f));
    grassMat.color.setRGB(1, 1, 1).lerp(tmpC.setRGB(1.5, 0.78, 0.28), smooth(0.05, 0.6, f));   // green → straw
    embMat.opacity = Math.max(smooth(0.18, 0.42, f) * (1 - smooth(0.62, 0.8, f)) * 0.9, (heat + smooth(0, 0.05, dz)) * (1 - smooth(0.2, 0.7, dz)));
    if (embMat.opacity > 0) {
      const a = embGeo.attributes.position.array, t = now / 1000;
      for (let i = 0; i < embOn; i += 1) {
        const [x0, y0, z0, ph] = embSeed.subarray(i * 4, i * 4 + 4);
        a[i * 3] = x0 + Math.sin(t * 1.3 + ph) * 0.18;
        a[i * 3 + 1] = ((((y0 + t * 0.35 + f * 1.2) % 6) + 6) % 6) - 3;
        a[i * 3 + 2] = z0 + Math.cos(t * 0.9 + ph) * 0.1;
      }
      embGeo.attributes.position.needsUpdate = true;
    }
    if (ashMat.opacity > 0) {
      const a = ashGeo.attributes.position.array, t = now / 1000;
      for (let i = 0; i < ashOn; i += 1) {
        const [x0, y0, z0, ph] = ashSeed.subarray(i * 4, i * 4 + 4);
        a[i * 3] = x0 + Math.sin(t * 0.7 + ph) * 0.12;
        a[i * 3 + 1] = ((((y0 - t * 0.14 - f * 1.6) % 6) + 6) % 6) - 3;
        a[i * 3 + 2] = z0;
      }
      ashGeo.attributes.position.needsUpdate = true;
    }

    // the page around it: UI fades, the sky dies, the heartbeat fails, the epitaph comes and goes
    const pinned = r.top <= 1 || forced !== undefined;
    const skyA = pinned && ending ? 1 - smooth(0.12, 0.45, dz) : 0;
    const showSky = skyA > 0.5;
    const fq = Math.round(f * 300) / 300;
    // once the stone bursts the sky washes away like ink (washSky); with reduced motion it just fades
    const washing = washSky(pinned && ending, dz, now);
    // the page stays in its dark mode while the ink still covers most of the screen
    const darkPage = washing ? inkU.uP.value < 0.45 : showSky;
    const skyVis = washing ? 0 : reduceMotion ? skyA : pinned && ending ? 1 : 0;
    const paper = skyEl && skyVis > 0 ? paintSky(fq) : ramp(SKY, fq);
    setStyle(pin, "--lab-pin-bg", skyVis > 0 ? rgb(paper, Math.round(skyVis * 50) / 50) : "transparent", true);
    if (skyEl) setStyle(skyEl, "opacity", (Math.round(skyVis * 50) / 50).toString());
    const nightK = smooth(0.32, 0.45, f);
    const deadK = ending ? smooth(0.03, 0.004, life) : 0;                  // as the counter reaches 000 the text turns red
    const ink = [lerp(17, 242, nightK), lerp(19, 242, nightK), lerp(18, 238, nightK)];
    setStyle(pin, "--lab-end-ink", rgb([lerp(ink[0], 255, deadK), lerp(ink[1], 84, deadK), lerp(ink[2], 66, deadK)]), true);
    const dead = darkPage && deadK > 0.5;
    if (dead !== document.documentElement.classList.contains("lab-dead")) document.documentElement.classList.toggle("lab-dead", dead);
    const html = document.documentElement;
    if ((darkPage && f > 0.1) !== html.classList.contains("lab-dusk")) html.classList.toggle("lab-dusk", darkPage && f > 0.1);
    if ((darkPage && f > 0.38) !== html.classList.contains("lab-dark")) html.classList.toggle("lab-dark", darkPage && f > 0.38);
    const ecgA = smooth(0.06, 0.16, f) * (1 - smooth(0.7, 0.84, f));
    if (ecg) {
      setStyle(ecg, "opacity", ecgA.toFixed(3));
      if (ecgA > 0) drawEcg(now / 1000, life);
    }
    if (logEl) {
      setStyle(logEl, "opacity", (1 - smooth(0.7, 0.84, f)).toFixed(3));
      for (const l of logLines) { const on = f >= l.at; if (on !== l.on) { l.on = on; l.li.classList.toggle("is-on", on); } }
    }
    const ui = 1 - smooth(0, 0.08, f);
    setStyle(pin, "--lab-ui", ui.toFixed(3), true);
    if ((ui < 0.01) !== pin.classList.contains("is-ui-off")) pin.classList.toggle("is-ui-off", ui < 0.01);
    if (endEl) {
      setStyle(endEl, "opacity", (smooth(0.04, 0.16, f) * (1 - smooth(0.7, 0.86, f))).toFixed(3));
      const lifeTxt = String(Math.round(life * 100)).padStart(3, "0");
      if (lifeEl && lifeEl.textContent !== lifeTxt) lifeEl.textContent = lifeTxt;
    }

    // tell the section underneath how far the break has gone, so its pixel portrait assembles with it
    const rv = forced !== undefined ? 1 : Math.min(1, Math.max(0, (dz - 0.12) / 0.75));
    if (rv !== lastReveal) { lastReveal = rv; window.dispatchEvent(new CustomEvent("labreveal", { detail: rv })); }

    if (dz >= 1) { if (!cleared) { renderer.clear(); cleared = true; } }
    else { cleared = false; renderer.render(scene, camera); }
    if (!ending) placeUi();
  }

  section.__lab = { frame, island };              // (lets tests step the scene without waiting for animation frames)
  // GPU warm-up before the first frame, a little per task so none of it lands mid-scroll as one long
  // freeze: upload the textures, then compile the shaders object by object (three.js r128 has no
  // async compile; its compile() finds materials through scene.traverse, so that's narrowed to one
  // object per call — shaders already built are a cache hit and cost nothing)
  for (const t of [loaded.diff, loaded.nor, loaded.arm]) { renderer.initTexture(t); await pause(); }
  {
    const objs = [];
    scene.traverse((o) => { if (o.material) objs.push(o); });
    let at = performance.now();
    for (const o of objs) {
      scene.traverse = (fn) => fn(o);
      renderer.compile(scene, camera);
      delete scene.traverse;
      if (performance.now() - at > 8) { await pause(); at = performance.now(); }
    }
    // low tier (software WebGL, weak GPUs): compiling isn't the whole cost. The GPU pipeline for each
    // material is only built the first time it's drawn, and on a software renderer (SwiftShader) that
    // is a CPU compile of a few hundred ms each; all of them landing in the first frame froze the page
    // for ~2.4 s. So draw each object once on its own into one pixel of the (still off-screen) canvas
    // and wait for the GPU, one object per task: short stalls while the visitor is still on About,
    // instead of one long freeze. Higher tiers don't need it (a real GPU builds these in a few ms).
    if (perf.level === 0) {
      const gl = renderer.getContext();
      // reading one pixel back is what actually waits for the GPU (gl.finish() returns at once in Chrome)
      const px = new Uint8Array(4);
      const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const was = objs.map((o) => [o, o.visible, o.frustumCulled]);
      const chain = (o) => { const s = new Set(); for (let p = o; p; p = p.parent) s.add(p); return s; };
      renderer.setScissorTest(true);
      renderer.setScissor(0, 0, 1, 1);
      for (const o of objs) {
        const keep = chain(o);
        for (const x of objs) { x.visible = keep.has(x); x.frustumCulled = false; }
        renderer.render(scene, camera);
        sync();
        await pause();
      }
      for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; }
      renderer.setScissorTest(false);
      // and one full-size frame, so the first visible one doesn't pay for the canvas's first fill either
      renderer.render(scene, camera);
      sync();
      await pause();
    }
  }

  let raf = 0, lost = false, onScreen = false;
  const loop = (now) => { frame(now); raf = requestAnimationFrame(loop); };
  const run = (on) => {
    if (on && !raf && !lost) { last = 0; raf = requestAnimationFrame(loop); }
    else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; perf.active("lab", onScreen); run(onScreen); }).observe(section);
  // the browser can drop a WebGL context (GPU reset, memory pressure): pause, and rebuild the
  // environment map (it lived on the GPU) when it comes back; three.js re-uploads the rest itself
  renderer.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; run(false); });
  renderer.domElement.addEventListener("webglcontextrestored", () => { lost = false; makeEnv(); resize(); run(onScreen); });
  frame(performance.now());
  if (section.dataset.active !== undefined) { show(+section.dataset.active); frame(performance.now()); }

  // Pradyumn's local time (IST), top right
  const clock = section.querySelector("[data-lab-time]");
  const ist = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const tickClock = () => { clock.textContent = `${ist.format(new Date())} IST`; };
  tickClock();
  setInterval(tickClock, 30000);
})();
