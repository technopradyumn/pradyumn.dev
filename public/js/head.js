/* About (04) — Real interactive Three.js 3D voxel bust built directly from
   assets/pradyumn-voxel.webp. As you scroll through the section, scattered
   mint-glowing pixel cubes fly in and connect/lock into Pradyumn's 3D bust,
   accompanied by soft crystalline Web Audio API pixel-snap chimes. */
(() => {
  const section = document.querySelector(".me");
  const canvas = section?.querySelector(".me__voxel-canvas");
  const fallback = section?.querySelector(".me__voxel-fallback");
  if (!section || !canvas) return;

  const showFallback = () => {
    canvas.hidden = true;
    if (fallback) fallback.hidden = false;
  };
  if (!window.THREE) {
    showFallback();
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const perf = window.__PERF || { level: 2, mobile: false, pick: (l, m, h) => h, active() {} };

  /* ---------- Crystal pixel Web Audio synthesizer ---------- */
  let audioCtx = null;
  let lastChimeAt = 0;
  let lastBand = -1;
  // Pentatonic crystalline chime frequencies (Hz)
  const CHIMES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  function playCrystalSnap(progress) {
    if (!window.__sound || reduceMotion) return;
    const nowMs = performance.now();
    if (nowMs - lastChimeAt < 58) return;
    const band = Math.min(CHIMES.length - 1, Math.floor(progress * CHIMES.length));
    if (band === lastBand) return;
    lastBand = band;
    lastChimeAt = nowMs;

    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});

      const t = audioCtx.currentTime;
      const baseFreq = CHIMES[band] * (0.985 + Math.random() * 0.03);

      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();

      osc1.type = "triangle";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(baseFreq, t);
      osc2.frequency.setValueAtTime(baseFreq * 2.0, t);

      filter.type = "bandpass";
      filter.frequency.setValueAtTime(baseFreq * 1.5, t);
      filter.Q.value = 3.2;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.055, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 0.26);
      osc2.stop(t + 0.26);
    } catch (_) { /* audio blocked */ }
  }

  /* ---------- Three.js scene ---------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: perf.level > 0 });
  } catch (_) {
    showFallback();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf.pick(1, 1.5, 2)));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.set(0, 0.06, 5.2);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9dfd0, 0.95));
  const key = new THREE.DirectionalLight(0xffffff, 0.65);
  key.position.set(-2.5, 3.2, 4.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x3ed39a, 0.55);
  rim.position.set(3.2, 1.2, -3.0);
  scene.add(rim);

  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  root.add(spinGroup);
  scene.add(root);

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  /* ---------- Build real 3D voxel bust from assets/pradyumn-voxel.webp ---------- */
  const GRID_W = perf.pick(30, 38, 46);
  let mesh = null;
  let voxels = [];
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const mintColor = new THREE.Color(0x3ed39a);
  const baseColor = new THREE.Color();

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const GW = GRID_W;
    const GH = Math.round(GRID_W * aspect);

    const off = document.createElement("canvas");
    off.width = GW;
    off.height = GH;
    const ctx = off.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, GW, GH);
    const data = ctx.getImageData(0, 0, GW, GH).data;

    const unit = 2.65 / Math.max(GW, GH);
    const list = [];

    for (let gy = 0; gy < GH; gy += 1) {
      for (let gx = 0; gx < GW; gx += 1) {
        const i = (gy * GW + gx) * 4;
        const a = data[i + 3];
        if (a < 130) continue;

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

        const nx = (gx - GW / 2) / (GW / 2);
        const ny = (GH / 2 - gy) / (GH / 2);
        // Sculpted 3D depth relief: face & suit center curve forward cleanly in Z
        const dome = Math.max(0, 1 - (nx * nx * 1.15 + Math.max(0, ny - 0.1) ** 2 * 0.55));
        const zBase = (dome * 0.52 + (1 - luma) * 0.08) * 1.05;

        const tx = (gx - GW / 2) * unit;
        const ty = (GH / 2 - gy) * unit;
        const tz = zBase - 0.22;

        // Deterministic scatter vector for crystal-assembly scroll animation
        const seed = Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453;
        const s1 = seed - Math.floor(seed);
        const seed2 = Math.sin(gx * 39.346 + gy * 11.135) * 24634.6345;
        const s2 = seed2 - Math.floor(seed2);
        const angle = s1 * Math.PI * 2;
        const radius = 1.6 + s2 * 2.8;

        const vx = {
          tx, ty, tz,
          sx: tx + Math.cos(angle) * radius,
          sy: ty + Math.sin(angle) * radius * 0.85,
          sz: tz + (s2 - 0.4) * 3.6,
          rx: (s1 - 0.5) * Math.PI * 4,
          ry: (s2 - 0.5) * Math.PI * 4,
          delay: (gy / GH) * 0.48 + s1 * 0.18,
          r: r / 255, g: g / 255, b: b / 255,
          depthScale: 1.0 + dome * 1.45,
        };
        list.push(vx);
      }
    }

    voxels = list;
    const geo = new THREE.BoxGeometry(unit * 0.96, unit * 0.96, unit * 1.9);
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.48,
      metalness: 0.08,
    });
    mesh = new THREE.InstancedMesh(geo, mat, voxels.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    spinGroup.add(mesh);

    updateAssembly(reduceMotion ? 1 : currentProgress);
  };
  img.onerror = showFallback;
  img.src = "assets/pradyumn-voxel.webp";

  const smooth = (t) => t * t * (3 - 2 * t);
  function updateAssembly(p) {
    if (!mesh) return;
    for (let i = 0; i < voxels.length; i += 1) {
      const v = voxels[i];
      const local = Math.min(1, Math.max(0, (p - v.delay * 0.65) / 0.42));
      const e = smooth(local);

      const x = v.sx + (v.tx - v.sx) * e;
      const y = v.sy + (v.ty - v.sy) * e;
      const z = v.sz + (v.tz - v.sz) * e;

      dummy.position.set(x, y, z);
      dummy.rotation.set(v.rx * (1 - e), v.ry * (1 - e), 0);
      const scale = 0.25 + e * 0.75;
      dummy.scale.set(scale, scale, scale * (0.6 + e * v.depthScale * 0.75));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      // Cubes glow mint while flying, then settle into Pradyumn's exact portrait color on lock-in
      baseColor.setRGB(v.r, v.g, v.b);
      colorTmp.copy(mintColor).lerp(baseColor, Math.min(1, e * 1.15));
      mesh.setColorAt(i, colorTmp);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /* ---------- Scroll progress + drag rotation ---------- */
  let currentProgress = reduceMotion ? 1 : 0;
  let targetProgress = currentProgress;
  let dragRotY = 0, dragRotX = 0, pointerTiltX = 0, pointerTiltY = 0;
  let dragging = false, lastX = 0, lastY = 0;

  const measureScroll = () => {
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight || 1;
    // As .me enters and pins through mid-screen, assemble from 0 → 1
    const p = Math.min(1, Math.max(0, (vh * 0.92 - r.top) / (vh * 0.85)));
    targetProgress = p;
  };
  window.addEventListener("scroll", measureScroll, { passive: true });
  measureScroll();

  canvas.style.cursor = "grab";
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const r = section.getBoundingClientRect();
    pointerTiltY = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 0.36;
    pointerTiltX = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 0.22;
    if (!dragging) return;
    dragRotY += (e.clientX - lastX) * 0.009;
    dragRotX = Math.max(-0.55, Math.min(0.55, dragRotX + (e.clientY - lastY) * 0.007));
    lastX = e.clientX;
    lastY = e.clientY;
  });
  const stopDrag = () => {
    dragging = false;
    canvas.style.cursor = "grab";
  };
  canvas.addEventListener("pointerup", stopDrag);
  canvas.addEventListener("pointercancel", stopDrag);

  /* ---------- Render loop ---------- */
  let active = false;
  let rafId = 0;
  const startTime = performance.now();

  const render = (now) => {
    const t = (now - startTime) * 0.001;
    const prev = currentProgress;
    currentProgress += (targetProgress - currentProgress) * 0.1;

    if (Math.abs(currentProgress - prev) > 0.0008) {
      updateAssembly(currentProgress);
      if (currentProgress > 0.06 && currentProgress < 0.96 && currentProgress > prev) {
        playCrystalSnap(currentProgress);
      } else if (currentProgress < 0.04) {
        lastBand = -1;
      }
    }

    if (!dragging) {
      dragRotY += (pointerTiltY - dragRotY) * 0.03;
      dragRotX += (pointerTiltX - dragRotX) * 0.03;
    }

    const idleYaw = reduceMotion ? 0 : Math.sin(t * 0.75) * 0.16;
    spinGroup.rotation.y = dragRotY + idleYaw;
    spinGroup.rotation.x = dragRotX;
    root.position.y = reduceMotion ? 0 : Math.sin(t * 1.1) * 0.06;

    renderer.render(scene, camera);
    if (active) rafId = requestAnimationFrame(render);
  };

  const io = new IntersectionObserver((entries) => {
    const vis = entries.some((e) => e.isIntersecting);
    if (vis && !active) {
      active = true;
      perf.active("head", true);
      rafId = requestAnimationFrame(render);
    } else if (!vis && active) {
      active = false;
      perf.active("head", false);
      cancelAnimationFrame(rafId);
    }
  }, { threshold: 0.02 });
  io.observe(section);
})();
