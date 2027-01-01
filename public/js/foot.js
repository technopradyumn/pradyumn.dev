/* Footer scene — Pradyumn at his desk, out in the open: a meadow of rolling grassy mounds and shallow
   pools under a pale sky (after a reference of a man working at a desk in a field). The grass is real
   fibre ("shell" fur over the terrain) and takes the site's theme colour: red after the lab's ending,
   green otherwise. Pradyumn is a collage: his photo cut-out (assets/head.webp) on a 3D body in a black
   hoodie, typing away. The camera drifts with the mouse
   and his head leans toward the cursor. */
(async () => {
  const foot = document.querySelector(".foot");
  const frame = foot?.querySelector(".foot__frame");
  const canvas = foot?.querySelector(".foot__canvas");
  if (!foot || !canvas || !window.THREE) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // the build hands the main thread back between steps (so scrolling never freezes while it's made);
  // nothing is drawn until it's ready, and events that arrive meanwhile only update state
  const pause = () => (window.scheduler?.yield ? window.scheduler.yield() : new Promise((r) => setTimeout(r)));
  let ready = false, lost = false, onScreen = false;
  // quality (index.html): perf.level can change while you browse and drives what can change live
  // (resolution, grass shells drawn, how often shadows update); DETAIL is fixed at build time
  const perf = window.__PERF || { level: 2, mobile: false, pick: (l, m, h) => h, active() {} };
  const DETAIL = perf.level === 0 ? 0 : perf.mobile ? 1 : 2;
  const detail = (lo, mid, hi) => [lo, mid, hi][DETAIL];

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: DETAIL === 2 && perf.level > 0 });
  } catch (e) {
    return;   // no WebGL here: keep the plain frame
  }
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, perf.pick(1, 1.25, 1.5));
  renderer.setPixelRatio(pixelRatio());
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = DETAIL === 0 ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  // shadows are redrawn on our schedule (see render): every frame on high, every other on balanced,
  // and only when something changes (theme, size) on the low tier — the movement is tiny
  renderer.shadowMap.autoUpdate = false;
  let shadowDirty = true;

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };

  /* ---------- theme ---------- */
  const THEMES = {
    red: {
      skyTop: "#e9c9c1", skyLow: "#f7e6df", grassLow: "#2a0504", grassMid: "#8c1a10", grassTip: "#e8452c",
      soil: "#2a0705", water: "#5e2a24", pad: "#7a2a1a", sun: "#fff0e8",
    },
    green: {
      skyTop: "#c9dbe4", skyLow: "#eef2f0", grassLow: "#16300c", grassMid: "#3f7a1f", grassTip: "#9ccc4a",
      soil: "#132608", water: "#3d5459", pad: "#5f7d2a", sun: "#fffaf0",
    },
  };
  const isRed = () => document.documentElement.classList.contains("theme-red");

  /* ---------- scene, camera, light ---------- */
  await pause();                                        // (creating the WebGL context is a big step on its own)
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 120);
  const camBase = V(0.1, 1.3, 3.9);
  const lookAt = V(0.08, 0.98, -0.4);

  const skyU = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 uTop, uLow; varying vec3 vP;
      void main(){ float h = clamp(normalize(vP).y * 2.2, 0.0, 1.0); gl_FragColor = vec4(mix(uLow, uTop, pow(h, 0.7)), 1.0); }`,
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog(0xffffff, 9, 46);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x4a3a30, 0.55);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-3.5, 7, 2.5);
  sun.target.position.set(0, 0, -0.4);
  sun.castShadow = true;
  const shadowSize = () => perf.pick(512, 1024, 2048);
  sun.shadow.mapSize.set(shadowSize(), shadowSize());
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 4;
  scene.add(hemi, sun, sun.target);

  // environment for the water's reflection: the sky itself
  await pause();
  const pmrem = new THREE.PMREMGenerator(renderer);    // (compiles its blur shader right away)
  await pause();
  let envTex = null;
  const bakeEnv = (t) => {
    // an equirectangular gradient of the sky (pale at the horizon, ground tone below)
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, t.skyTop); gr.addColorStop(0.48, t.skyLow); gr.addColorStop(0.52, t.grassMid); gr.addColorStop(1, t.soil);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    envTex?.dispose();
    envTex = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    scene.environment = envTex;
  };

  /* ---------- terrain: flat meadow, mounds behind, shallow pools ---------- */
  const WATER_Y = -0.035;
  const MOUNDS = [
    [-4.2, -5.6, 2.4, 1.15], [-1.3, -6.8, 3.4, 1.25], [2.6, -6.2, 2.6, 0.95], [6.0, -5.4, 2.3, 1.05],
    [-7.5, -9, 3.5, 1.4], [0.8, -12, 5, 1.6], [7.5, -11, 4, 1.3], [-12, -14, 5, 1.8], [12, -15, 5, 1.6],
  ];
  const POOLS = [[-3.4, -2.6, 1.9, 0.3], [2.9, -2.9, 2.2, 0.3], [-0.2, -3.6, 1.6, 0.22], [5.6, -2.2, 1.5, 0.28], [-6.2, -2.4, 1.6, 0.3]];
  function heightAt(x, z) {
    let h = vnoise(x * 0.5, z * 0.5) * 0.04 + vnoise(x * 1.7 + 3, z * 1.7) * 0.015;
    for (const [mx, mz, r, mh] of MOUNDS) {
      const d = ((x - mx) ** 2 + (z - mz) ** 2) / (r * r);
      h += mh * Math.exp(-d * 1.6) * (1 + vnoise(x * 0.9 + mx, z * 0.9) * 0.18);
    }
    for (const [px, pz, r, pd] of POOLS) {
      const d = ((x - px) ** 2 / (r * r) + (z - pz) ** 2 / (r * r * 0.35));
      h -= pd * Math.exp(-d * 2.2) * (1 + vnoise(x * 2 + px, z * 2) * 0.35);
    }
    return h * (1 - Math.exp(-((x * x) / 1.2 + ((z + 0.3) ** 2) / 0.8)) * 0.6);   // keep the patch under the desk flat
  }
  const ground = (() => {
    const W = 40, D = 30, SX = detail(100, 120, 200), SZ = detail(75, 90, 150);
    const g = new THREE.PlaneGeometry(W, D, SX, SZ).rotateX(-Math.PI / 2).translate(0, 0, -D / 2 + 7);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  })();
  await pause();

  /* ---------- grass: shell fur over the terrain, theme-tinted ---------- */
  const grassU = {
    uLow: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uTip: { value: new THREE.Color() },
    uTime: { value: 0 }, uWater: { value: WATER_Y },
  };
  const LAYERS = detail(6, 8, 14);          // how many get drawn follows the tier (applyTier, below)
  const shells = [];
  const grassMats = [];
  const soilMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  const soil = new THREE.Mesh(ground, soilMat);
  soil.receiveShadow = true;
  scene.add(soil);
  for (let l = 1; l <= LAYERS; l += 1) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 });
    const layer = l / LAYERS;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, grassU, { uLayer: { value: layer } });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uLayer, uTime; varying vec3 vW;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
  vec3 wp0 = (modelMatrix * vec4(position, 1.0)).xyz;
  float wind = sin(wp0.x * 0.9 + uTime * 1.6) * 0.5 + sin(wp0.z * 1.3 + uTime * 1.1) * 0.5;
  transformed += objectNormal * uLayer * 0.085;
  transformed.x += wind * uLayer * uLayer * 0.022;
  transformed.z += wind * uLayer * uLayer * 0.012;
  vW = wp0;`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
uniform float uLayer, uWater; uniform vec3 uLow, uMid, uTip; varying vec3 vW;
float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`)
        .replace("#include <color_fragment>", `#include <color_fragment>
  if (vW.y < uWater + 0.012) discard;                                  // no grass in the pools
  vec2 gp = vW.xz * 85.0;
  vec2 gc = floor(gp);
  float gH = gh(gc);
  gH = gH * gH * (0.55 + 0.45 * smoothstep(-0.05, 0.25, vW.y));         // fuller on the mounds
  float gR = length(fract(gp) - 0.5);
  if (gH < uLayer || gR > 0.55 * (1.0 - uLayer * 0.75)) discard;
  float gT = gh(gc + 7.0);
  vec3 gCol = mix(uLow, mix(uMid, uTip, gT), uLayer * uLayer);
  // patches of darker and lighter growth, and darker in the hollows between the mounds
  vec2 pc = vW.xz * 0.45;
  float patchN = fract(sin(dot(floor(pc), vec2(12.9898, 78.233))) * 43758.5453);
  float patchN2 = fract(sin(dot(floor(pc) + vec2(1.0, 0.0), vec2(12.9898, 78.233))) * 43758.5453);
  float pv = mix(patchN, patchN2, smoothstep(0.0, 1.0, fract(pc.x)));
  gCol *= (0.62 + pv * 0.5) * (0.82 + gh(floor(vW.xz * 3.0)) * 0.3);
  gCol *= 0.55 + 0.45 * smoothstep(-0.02, 0.6, vW.y);
  diffuseColor.rgb = gCol;`);
    };
    mat.customProgramCacheKey = () => "foot-grass";
    grassMats.push(mat);
    const shell = new THREE.Mesh(ground, mat);
    shell.receiveShadow = true;
    shells.push(shell);
    scene.add(shell);
  }
  await pause();

  /* ---------- water + lily pads ---------- */
  const waterMat = new THREE.MeshStandardMaterial({ roughness: 0.18, metalness: 0.5, envMapIntensity: 0.5 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2).translate(0, WATER_Y, -8), waterMat);
  water.receiveShadow = true;
  scene.add(water);
  const padMat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  {
    const padGeo = new THREE.CircleGeometry(1, 18, 0.25, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2);
    const pads = [];
    for (let i = 0; i < 400 && pads.length < detail(50, 70, 140); i += 1) {
      const x = (rnd() - 0.5) * 16, z = -1.4 - rnd() * 4.5;
      if (heightAt(x, z) < WATER_Y - 0.05) pads.push([x, z]);
    }
    const m = new THREE.InstancedMesh(padGeo, padMat, pads.length);
    const o = new THREE.Object3D();
    pads.forEach(([x, z], k) => {
      o.position.set(x, WATER_Y + 0.004, z);
      o.rotation.set(0, rnd() * 6.28, 0);
      o.scale.setScalar(0.05 + rnd() * 0.06);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    scene.add(m);
  }

  /* ---------- foreground: small white flowers and weeds ---------- */
  {
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.08 });
    const stemMat = new THREE.MeshStandardMaterial({ color: lin("#4c6b2a"), roughness: 0.8 });
    const head = new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2);
    const stem = new THREE.CylinderGeometry(0.002, 0.003, 1, 4).translate(0, 0.5, 0);
    const spots = [];
    for (let i = 0; spots.length < detail(50, 70, 160) && i < 2000; i += 1) {
      const x = (rnd() - 0.5) * 6, z = -0.6 + rnd() * 2.8;
      if (Math.abs(x) < 0.9 && z < 0.7) continue;
      if (heightAt(x, z) > WATER_Y + 0.02) spots.push([x, z, 0.06 + rnd() * 0.1]);
    }
    const heads = new THREE.InstancedMesh(head, flowerMat, spots.length);
    const stems = new THREE.InstancedMesh(stem, stemMat, spots.length);
    const o = new THREE.Object3D();
    spots.forEach(([x, z, h], k) => {
      const y = heightAt(x, z);
      o.position.set(x, y, z); o.rotation.set((rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3); o.scale.set(1, h, 1); o.updateMatrix();
      stems.setMatrixAt(k, o.matrix);
      o.position.set(x, y + h, z); o.rotation.set((rnd() - 0.5) * 0.6, rnd() * 6, (rnd() - 0.5) * 0.6); o.scale.setScalar(0.012 + rnd() * 0.01); o.updateMatrix();
      heads.setMatrixAt(k, o.matrix);
    });
    scene.add(stems, heads);
  }
  await pause();

  /* ---------- the desk ---------- */
  const woodTex = (() => {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 128;
    const x = c.getContext("2d");
    x.fillStyle = "#5a3f2c"; x.fillRect(0, 0, 512, 128);
    for (let i = 0; i < 90; i += 1) {
      const y = rnd() * 128;
      x.strokeStyle = `rgba(${rnd() < 0.5 ? "30, 18, 10" : "120, 86, 60"}, ${0.08 + rnd() * 0.18})`;
      x.lineWidth = 0.5 + rnd() * 2;
      x.beginPath(); x.moveTo(0, y);
      for (let k = 0; k <= 8; k += 1) x.lineTo(k * 64, y + Math.sin(k * 0.9 + i) * (1 + rnd() * 3));
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55, metalness: 0 });
  const woodTop = new THREE.MeshStandardMaterial({ map: woodTex, color: lin("#d9c2ad"), roughness: 0.45 });
  const black = new THREE.MeshStandardMaterial({ color: lin("#111111"), roughness: 0.5, metalness: 0.2 });
  const box = (w, h, d, x, y, z, m, ry = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.rotation.y = ry;
    b.castShadow = b.receiveShadow = true;
    scene.add(b);
    return b;
  };
  box(1.56, 0.04, 0.74, 0, 0.76, 0, woodTop);                       // top
  box(0.05, 0.74, 0.72, -0.755, 0.37, 0, wood);                     // side panels
  box(0.05, 0.74, 0.72, 0.755, 0.37, 0, wood);
  box(1.46, 0.5, 0.025, 0, 0.47, 0.25, wood);                       // modesty panel
  box(1.46, 0.035, 0.035, 0, 0.72, 0.34, wood);                     // apron
  // monitor (seen from behind, turned toward him), keyboard, mouse
  const mon = new THREE.Group();
  mon.position.set(-0.4, 0.78, -0.02);
  mon.rotation.y = -0.62;
  scene.add(mon);
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  add(mon, new THREE.BoxGeometry(0.6, 0.36, 0.03), black, 0, 0.36, 0);
  add(mon, new THREE.BoxGeometry(0.2, 0.14, 0.04), black, 0, 0.34, 0.03);
  add(mon, new THREE.BoxGeometry(0.05, 0.22, 0.03), black, 0, 0.13, 0.05);
  add(mon, new THREE.BoxGeometry(0.2, 0.012, 0.15), black, 0, 0.006, 0.03);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), new THREE.MeshBasicMaterial({ color: 0xdfe8f0 }));
  glow.position.set(0, 0.36, -0.016);
  glow.rotation.y = Math.PI;
  mon.add(glow);
  box(0.42, 0.018, 0.14, 0.2, 0.789, -0.1, black, 0.12);           // keyboard
  box(0.05, 0.02, 0.08, 0.52, 0.789, -0.1, black);                  // mouse
  // the chair back, behind him
  box(0.5, 0.46, 0.06, 0.3, 0.8, -0.74, black, -0.05);
  box(0.04, 0.4, 0.04, 0.3, 0.4, -0.7, black);
  await pause();

  /* ---------- Pradyumn: a 3D body in a hoodie + his photo ---------- */
  // fabric: fine knit + soft folds bent into the normal, and a little sheen at grazing angles
  const hoodie = new THREE.MeshStandardMaterial({ color: lin("#2c2c31"), roughness: 0.85, metalness: 0 });
  hoodie.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vOP;
float fh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  float fk = fn(vOP * 900.0) * 0.35 + fn(vOP * 26.0) * 0.65;
  vec3 fd = vec3(dFdx(fk), dFdy(fk), 0.0);
  normal = normalize(normal - (fd.x * normalize(dFdx(-vViewPosition)) + fd.y * normalize(dFdy(-vViewPosition))) * 0.9);`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
  float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 3.0);
  gl_FragColor.rgb += vec3(0.09, 0.09, 0.1) * fr;`);
  };
  hoodie.customProgramCacheKey = () => "foot-hoodie";
  const rib = hoodie.clone();
  const skin = new THREE.MeshStandardMaterial({ color: lin("#b47c5e"), roughness: 0.62 });
  const cord = new THREE.MeshStandardMaterial({ color: lin("#2a2a2e"), roughness: 0.8 });
  const tip = new THREE.MeshStandardMaterial({ color: lin("#e8e6e0"), roughness: 0.4, metalness: 0.3 });
  const man = new THREE.Group();
  man.position.x = 0.18;
  scene.add(man);
  const addMesh = (geo, m, parent = man) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  // a tube swept along a curve, with its radius (and squash) varying along the way
  function sweep(points, radius, { seg = 40, rad = 18, squash = () => 1, cap = true } = {}) {
    const curve = new THREE.CatmullRomCurve3(points);
    const frames = curve.computeFrenetFrames(seg, false);
    const pos = [], idx = [];
    for (let i = 0; i <= seg; i += 1) {
      const t = i / seg, c = curve.getPointAt(t), r = radius(t), q = squash(t);
      const N = frames.normals[i], B = frames.binormals[i];
      for (let j = 0; j <= rad; j += 1) {
        const a = (j / rad) * Math.PI * 2;
        const x = Math.cos(a) * r, y = Math.sin(a) * r * q;
        pos.push(c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y);
      }
    }
    for (let i = 0; i < seg; i += 1) for (let j = 0; j < rad; j += 1) {
      const a = i * (rad + 1) + j, b = a + rad + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    if (cap) {                                                     // round the far end
      const end = curve.getPointAt(1), ci = pos.length / 3;
      const dir = curve.getTangentAt(1).multiplyScalar(radius(1) * 0.6);
      pos.push(end.x + dir.x, end.y + dir.y, end.z + dir.z);
      const last = seg * (rad + 1);
      for (let j = 0; j < rad; j += 1) idx.push(last + j, ci, last + j + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  const Z = -0.42;

  // torso: lofted superellipse rings — narrow waist, fuller chest, sloped shoulders rounding into the neck,
  // with soft vertical folds below the chest
  {
    const ROWS = 34, COLS = 48, Y0 = 0.58, Y1 = 1.085;
    const pos = [], idx = [];
    const se = (c, n) => Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
    for (let i = 0; i <= ROWS; i += 1) {
      const t = i / ROWS, y = Y0 + (Y1 - Y0) * t;
      let a, b;
      if (t < 0.78) {
        const u = t / 0.78;
        a = 0.132 + 0.026 * Math.sin(u * Math.PI * 0.62) + 0.014 * u * u;  // waist → chest → shoulders
        b = 0.105 + 0.03 * Math.sin(u * Math.PI * 0.8);
      } else {
        const u = (t - 0.78) / 0.22, k = Math.sqrt(Math.max(0, 1 - u * u));
        a = 0.062 + (0.172 - 0.062) * Math.pow(k, 0.8);                        // shoulders curve over to the neck
        b = 0.06 + (0.11 - 0.06) * k;
      }
      const lean = t * 0.045;
      for (let j = 0; j <= COLS; j += 1) {
        const th = (j / COLS) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
        const fold = 1 + 0.018 * Math.sin(th * 9 + t * 4) * (1 - smoothT(0.45, 0.75, t)) + 0.01 * Math.sin(th * 23) * (1 - t);
        const n = 2.7 - t * 0.5;
        pos.push(se(c, n) * a * fold, y, Z + 0.03 + lean + se(sn, n) * b * fold);
      }
    }
    for (let i = 0; i < ROWS; i += 1) for (let j = 0; j < COLS; j += 1) {
      const a = i * (COLS + 1) + j, b = a + COLS + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    addMesh(g, hoodie);
  }
  function smoothT(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  // neck, ribbed collar, the folded hood lying behind it, drawstrings
  addMesh(new THREE.CylinderGeometry(0.042, 0.048, 0.06, 20), skin).position.set(0, 1.09, Z + 0.075);
  const collar = addMesh(new THREE.TorusGeometry(0.066, 0.016, 10, 32), rib);
  collar.position.set(0, 1.075, Z + 0.075);
  collar.rotation.x = Math.PI / 2 + 0.25;
  const hood = addMesh(sweep(
    [V(-0.085, 1.05, Z + 0.06), V(-0.08, 1.08, Z - 0.01), V(0, 1.09, Z - 0.05), V(0.08, 1.08, Z - 0.01), V(0.085, 1.05, Z + 0.06)],
    (t) => 0.018 + Math.sin(t * Math.PI) * 0.02, { squash: () => 0.5, cap: false, seg: 36 }), hoodie);
  hood.castShadow = true;
  for (const sx of [-1, 1]) {
    const x0 = sx * 0.035, z0 = Z + 0.13;
    addMesh(sweep([V(x0, 1.06, z0), V(x0 + sx * 0.006, 0.99, z0 + 0.03), V(x0 + sx * 0.012, 0.92, z0 + 0.045)], () => 0.0035, { rad: 6, seg: 12 }), cord);
    addMesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.018, 8), tip).position.set(x0 + sx * 0.013, 0.91, z0 + 0.047);
  }

  // arms: shoulder → elbow (out and down) → wrist (forward onto the keyboard), sleeves ending in ribbed cuffs
  const KEY_Y = 0.803;
  const hands = [];
  for (const sx of [-1, 1]) {
    const sh = V(sx * 0.148, 1.0, Z + 0.05);
    const el = V(sx * 0.215, 0.85, Z + 0.17);
    const wr = V(sx * 0.11 + 0.02, 0.815, Z + 0.3);
    addMesh(sweep([sh.clone().add(V(-sx * 0.03, 0.02, 0)), sh, el, wr], (t) => (t < 0.15 ? 0.052 + t * 0.08 : 0.064 - t * 0.024), { squash: (t) => 0.92 + t * 0.06, seg: 44 }), hoodie);
    const cuff = addMesh(new THREE.CylinderGeometry(0.041, 0.043, 0.035, 18), rib);
    const fwd = wr.clone().sub(el).normalize();
    cuff.position.copy(wr).addScaledVector(fwd, -0.004);
    cuff.quaternion.setFromUnitVectors(V(0, 1, 0), fwd);
    // the hand: a palm and four fingers resting on the keys, the thumb tucked under
    const hand = new THREE.Group();
    hand.position.copy(wr).addScaledVector(fwd, 0.02);
    hand.lookAt(hand.position.clone().add(V(fwd.x, 0, fwd.z)));
    man.add(hand);
    const palm = addMesh(new THREE.SphereGeometry(1, 16, 12), skin, hand);
    palm.scale.set(0.036, 0.014, 0.04);
    palm.position.set(0, -0.004, 0.03);
    const fingers = [];
    for (let k = 0; k < 4; k += 1) {
      const f = new THREE.Group();
      f.position.set((k - 1.5) * 0.017 * -sx, -0.004, 0.064);
      hand.add(f);
      const len = [0.032, 0.036, 0.035, 0.028][k];
      const seg = addMesh(sweep([V(0, 0, 0), V(0, -0.004, len * 0.55), V(0, -0.014, len)], () => 0.0072, { rad: 8, seg: 8 }), skin, f);
      seg.castShadow = false;
      fingers.push({ f, ph: k * 1.7 + (sx > 0 ? 0.8 : 0) });
    }
    const thumb = addMesh(sweep([V(sx * -0.026, -0.006, 0.02), V(sx * -0.034, -0.012, 0.045), V(sx * -0.03, -0.016, 0.062)], () => 0.0085, { rad: 8, seg: 8 }), skin, hand);
    thumb.castShadow = false;
    hands.push({ hand, fingers, y: hand.position.y });
  }

  // the portrait: a cut-out of his photo, standing upright and always facing the camera
  // assets/head.webp is a 1536×1024 cut-out (transparent around the head); use just the head's box,
  // x 382–1134, y 18–954 px, which ends at the chin
  // the photo becomes an ImageBitmap made from the file's bytes, decoded off the main thread (an <img>
  // is decoded on the main thread the moment it's uploaded); the portrait stays hidden until it's in
  const headTex = new THREE.Texture();
  headTex.encoding = THREE.sRGBEncoding;
  headTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  headTex.repeat.set((1134 - 382) / 1536, (954 - 18) / 1024);
  headTex.offset.set(382 / 1536, 1 - 954 / 1024);
  const loadHeadImg = () => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = "assets/head.webp"; });
  (window.createImageBitmap
    ? fetch("assets/head.webp").then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: "none" })).catch(loadHeadImg)
    : loadHeadImg()
  ).then((pic) => {
    headTex.image = pic;
    if (!(pic instanceof HTMLImageElement)) {
      // a bitmap can't be flipped on upload, so its rows run top-down: the crop is flipped instead
      headTex.flipY = false;
      headTex.repeat.y = -(954 - 18) / 1024;
      headTex.offset.y = 954 / 1024;
    }
    headTex.needsUpdate = true;
    head.visible = true;
    shadowDirty = true;
    render();
  }, () => {});
  const HEAD_H = 0.33, HEAD_W = HEAD_H * ((1134 - 382) / (954 - 18));
  const headMat = new THREE.MeshBasicMaterial({ map: headTex, transparent: true, alphaTest: 0.08, depthWrite: true, fog: false, toneMapped: false });
  const headPivot = new THREE.Group();                // at the neck, so it leans from there
  headPivot.position.set(0, 1.075, Z + 0.1);
  man.add(headPivot);
  const head = new THREE.Mesh(new THREE.PlaneGeometry(HEAD_W, HEAD_H), headMat);
  head.visible = false;                                 // (until the photo is decoded, above)
  head.position.set(0, HEAD_H * 0.5 - 0.005, 0);        // chin just over the collar
  headPivot.add(head);
  // a soft contact shadow for the portrait onto the chair / body
  const headShadow = new THREE.Mesh(new THREE.PlaneGeometry(HEAD_W, HEAD_H), new THREE.MeshBasicMaterial({ visible: false }));
  headShadow.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: headTex, alphaTest: 0.5 });
  headShadow.castShadow = true;
  head.add(headShadow);

  /* ---------- theme switch ---------- */
  function setTheme(red) {
    const t = red ? THEMES.red : THEMES.green;
    skyU.uTop.value.copy(lin(t.skyTop));
    skyU.uLow.value.copy(lin(t.skyLow));
    scene.fog.color.copy(lin(t.skyLow));
    grassU.uLow.value.copy(lin(t.grassLow));
    grassU.uMid.value.copy(lin(t.grassMid));
    grassU.uTip.value.copy(lin(t.grassTip));
    soilMat.color.copy(lin(t.soil));
    waterMat.color.copy(lin(t.water));
    padMat.color.copy(lin(t.pad));
    sun.color.copy(lin(t.sun));
    hemi.color.copy(lin(t.skyTop));
    bakeEnv(t);
  }
  await pause();
  setTheme(isRed());
  window.addEventListener("themechange", (e) => { setTheme(e.detail.red); shadowDirty = true; render(); });
  await pause();

  /* ---------- size + quality ---------- */
  function resize() {
    const w = frame.clientWidth, h = frame.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 48 : w / h < 1.6 ? 36 : 30;
    camera.updateProjectionMatrix();
    shadowDirty = true;
  }
  new ResizeObserver(() => { resize(); render(); }).observe(frame);
  // the tier (index.html) decides the resolution, the shadow map's size and how many grass shells
  // are drawn (evenly spread through the fur's height, always keeping the tips); it can change live
  function applyTier() {
    const want = Math.min(shells.length, perf.pick(4, 7, 14)), n = shells.length;
    shells.forEach((m, i) => { m.visible = Math.floor(((i + 1) * want) / n) > Math.floor((i * want) / n); });
    if (sun.shadow.mapSize.x !== shadowSize()) {
      sun.shadow.mapSize.set(shadowSize(), shadowSize());
      sun.shadow.map?.dispose();
      sun.shadow.map = null;                            // three.js makes a new one at the new size
    }
    renderer.setPixelRatio(pixelRatio());
    resize();
  }
  applyTier();
  window.addEventListener("perftier", () => { applyTier(); render(); });

  /* ---------- mouse ---------- */
  const ptr = { x: 0, y: 0 }, eased = { x: 0, y: 0 };
  const outX = foot.querySelector("[data-foot-x]"), outY = foot.querySelector("[data-foot-y]");
  window.addEventListener("pointermove", (e) => {
    if (!onScreen) return;                               // (nothing to follow while the footer is off screen)
    if (reduceMotion) requestRender();
    const r = frame.getBoundingClientRect();
    ptr.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
    ptr.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    const fr = foot.getBoundingClientRect();
    if (outX) { outX.textContent = (e.clientX - fr.left).toFixed(2); outY.textContent = (e.clientY - fr.top).toFixed(2); }
  });

  /* ---------- render ---------- */
  const tmp = V(0, 0, 0);
  let frameNo = 0;
  function render(time = 0) {
    if (lost || !ready) return;
    const k = reduceMotion ? 1 : 0.06;
    eased.x += (ptr.x - eased.x) * k;
    eased.y += (ptr.y - eased.y) * k;
    camera.position.set(camBase.x + eased.x * 0.6, camBase.y - eased.y * 0.25, camBase.z - Math.abs(eased.x) * 0.15);
    camera.lookAt(lookAt);
    const t = reduceMotion ? 0 : time / 1000;
    grassU.uTime.value = t;
    // the portrait faces the camera (upright), leans toward the cursor, and nods along while typing
    tmp.copy(camera.position);
    headPivot.parent.worldToLocal(tmp);
    headPivot.rotation.set(0, 0, 0);
    headPivot.rotation.y = Math.atan2(tmp.x - headPivot.position.x, tmp.z - headPivot.position.z);
    headPivot.rotation.z = -eased.x * 0.12 + Math.sin(t * 1.3) * 0.015;
    headPivot.rotation.x = eased.y * 0.06 + Math.sin(t * 0.8) * 0.012;
    man.position.y = Math.sin(t * 1.6) * 0.003;
    man.position.x = 0.18;
    // typing: each finger taps on its own beat, the hands drift a touch
    hands.forEach((hd, i) => {
      hd.hand.position.y = hd.y + Math.sin(t * 2.2 + i * 1.3) * 0.002;
      for (const fg of hd.fingers) fg.f.rotation.x = Math.max(0, Math.sin(t * 11 + fg.ph)) ** 4 * -0.35;
    });
    frameNo += 1;
    renderer.shadowMap.needsUpdate = shadowDirty || perf.pick(false, frameNo % 2 === 0, true);
    shadowDirty = false;
    renderer.render(scene, camera);
  }

  let raf = 0, lastDraw = 0;
  const loop = (t) => {
    raf = requestAnimationFrame(loop);
    if ((perf.level === 0 || perf.mobile) && t - lastDraw < 32) return;   // ~30 fps on phones + the low tier
    lastDraw = t;
    render(t);
  };
  // reduced motion: nothing moves on its own, so it's drawn only when the pointer moves
  let pending = 0;
  const requestRender = () => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; render(); }); };

  // shaders compiled object by object before the first frame, a little per task (three.js r128 has no
  // async compile; its compile() finds materials through scene.traverse, so that's narrowed to one
  // object per call — shaders already built are a cache hit and cost nothing)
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
  }
  ready = true;

  new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (reduceMotion) { if (onScreen) { resize(); requestRender(); } return; }
    perf.active("foot", onScreen);
    if (onScreen && !raf && !lost) { resize(); raf = requestAnimationFrame(loop); }
    else if (!onScreen && raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(frame);
  // the browser can drop a WebGL context (GPU reset, memory pressure): pause, redraw when it's back
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    setTheme(isRed());                                  // (rebakes the environment map, which lived on the GPU)
    resize();
    render();
    if (onScreen && !raf) raf = requestAnimationFrame(loop);
  });

  foot.__scene = { scene, renderer, render, sun, hemi };   // (lets tests poke the scene)
  resize();
  render();
})();
