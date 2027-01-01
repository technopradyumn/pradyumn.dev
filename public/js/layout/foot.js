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
  // Brushed aluminum Mac Studio Display (with Pradyumn logo on back) + Mac Studio cube + silver keyboard/mouse
  const alu = new THREE.MeshStandardMaterial({ color: lin("#d4d6d9"), roughness: 0.28, metalness: 0.72 });
  const aluDark = new THREE.MeshStandardMaterial({ color: lin("#9aa0a6"), roughness: 0.36, metalness: 0.65 });
  const monLogoTex = (() => {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 320;
    const x = c.getContext("2d");
    x.fillStyle = "#d8dade"; x.fillRect(0, 0, 512, 320);
    // Subtle brushed highlight
    const g = x.createLinearGradient(0, 0, 512, 320);
    g.addColorStop(0, "rgba(255,255,255,0.35)");
    g.addColorStop(0.5, "rgba(255,255,255,0.02)");
    g.addColorStop(1, "rgba(0,0,0,0.08)");
    x.fillStyle = g; x.fillRect(0, 0, 512, 320);
    // Crisp mint-accented Pradyumn "P." logo emblem (instead of Apple logo)
    x.fillStyle = "#111312";
    x.beginPath(); x.arc(256, 134, 42, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#3ed39a";
    x.font = "700 48px Georgia, serif";
    x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText("P", 256, 136);
    x.fillStyle = "#111312";
    x.font = "600 26px 'Segoe UI', Arial, sans-serif";
    x.fillText("PRADYUMN", 256, 210);
    x.fillStyle = "#157a52";
    x.font = "600 13px monospace";
    x.fillText("STUDIO · DEV", 256, 236);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  })();
  const monBackMat = new THREE.MeshStandardMaterial({ map: monLogoTex, roughness: 0.3, metalness: 0.45 });

  const mon = new THREE.Group();
  mon.position.set(-0.38, 0.78, -0.02);
  mon.rotation.y = -0.58;
  scene.add(mon);
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  // Display body + branded rear plate facing viewer
  add(mon, new THREE.BoxGeometry(0.64, 0.40, 0.028), alu, 0, 0.39, 0);
  const logoPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.38), monBackMat);
  logoPlate.position.set(0, 0.39, 0.0155);
  mon.add(logoPlate);
  // Sleek L-stand
  add(mon, new THREE.BoxGeometry(0.14, 0.09, 0.024), aluDark, 0, 0.34, 0.022);
  add(mon, new THREE.BoxGeometry(0.10, 0.25, 0.018), alu, 0, 0.13, 0.036);
  add(mon, new THREE.BoxGeometry(0.22, 0.014, 0.16), alu, 0, 0.007, 0.03);
  // Glowing screen facing Pradyumn
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.36), new THREE.MeshBasicMaterial({ color: 0xe6f2ee }));
  glow.position.set(0, 0.39, -0.0155);
  glow.rotation.y = Math.PI;
  mon.add(glow);

  // Mac Studio compact aluminum cube beside the monitor
  const mac = new THREE.Group();
  mac.position.set(-0.02, 0.78, 0.12);
  mac.rotation.y = -0.22;
  scene.add(mac);
  add(mac, new THREE.BoxGeometry(0.19, 0.095, 0.19), alu, 0, 0.0475, 0);
  add(mac, new THREE.BoxGeometry(0.184, 0.012, 0.184), black, 0, 0.006, 0);
  // Subtle mint power LED dot on front of Mac Studio
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3ed39a }));
  led.position.set(0.06, 0.026, -0.096);
  mac.add(led);
  // Tiny "P" emblem on top of Mac Studio
  const macLogo = new THREE.Mesh(new THREE.CircleGeometry(0.028, 24), new THREE.MeshBasicMaterial({ color: 0x157a52 }));
  macLogo.rotation.x = -Math.PI / 2;
  macLogo.position.set(0, 0.096, 0);
  mac.add(macLogo);

  box(0.42, 0.014, 0.13, 0.2, 0.787, -0.1, alu, 0.12);              // silver Magic Keyboard
  box(0.05, 0.016, 0.085, 0.52, 0.788, -0.1, alu);                  // silver Magic Mouse
  // the chair back, behind him
  box(0.5, 0.46, 0.06, 0.3, 0.8, -0.74, black, -0.05);
  box(0.04, 0.4, 0.04, 0.3, 0.4, -0.7, black);
  await pause();

  // Remove the mismatched fake 3D torso/hoodie/hands; show Pradyumn's clean full 3D voxel bust
  // seated directly behind the desk in the real 3D meadow world.
  const man = new THREE.Group();
  man.position.x = 0.22;
  scene.add(man);
  const Z = -0.42;
  const KEY_Y = 0.803;
  const hands = [];

  const headTex = new THREE.Texture();
  headTex.encoding = THREE.sRGBEncoding;
  headTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const loadHeadImg = () => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = "assets/pradyumn-voxel.webp"; });
  (window.createImageBitmap
    ? fetch("assets/pradyumn-voxel.webp").then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: "none" })).catch(loadHeadImg)
    : loadHeadImg()
  ).then((pic) => {
    headTex.image = pic;
    if (!(pic instanceof HTMLImageElement)) {
      headTex.flipY = false;
      headTex.repeat.set(1, -1);
      headTex.offset.set(0, 1);
    }
    headTex.needsUpdate = true;
    head.visible = true;
    shadowDirty = true;
    render();
  }, () => {});
  const HEAD_H = 0.62, HEAD_W = HEAD_H * (905 / 927);
  const headMat = new THREE.MeshBasicMaterial({ map: headTex, transparent: true, alphaTest: 0.08, depthWrite: true, fog: false, toneMapped: false });
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, Z + 0.06);
  man.add(headPivot);
  const head = new THREE.Mesh(new THREE.PlaneGeometry(HEAD_W, HEAD_H), headMat);
  head.visible = false;
  head.position.set(0, HEAD_H * 0.5, 0);
  headPivot.add(head);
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
