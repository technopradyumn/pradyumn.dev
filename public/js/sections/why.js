/* Why me — a pinned section where scrolling steps through four reasons. The centre is a pixel grid:
   each reason has its own pixel-art picture (three are Pradyumn's face photos, crunched to a small
   palette with a black outline; the last is a pixel thumbs-up), and moving between steps sweeps a
   horizontal scan line down the grid, revealing the next picture row by row. */
(() => {
  const section = document.querySelector(".why");
  const canvas = section?.querySelector(".why__grid");
  if (!section || !canvas) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const N = 32;                               // grid cells per side
  const FACES = ["assets/why/face-1.webp", "assets/why/face-2.webp", "assets/why/face-3.webp"];
  const STEPS = 4;
  const LINE = "#e1e1db", INK = "#111312";

  const steps = [...section.querySelectorAll(".why__step")];
  const dots = [...section.querySelectorAll(".why__dots li")];

  /* ---------- pixel art from a transparent photo ---------- */
  const LEVELS = 6;                           // colour steps per channel → chunky, game-like palette
  const quant = (v) => Math.round(Math.round((v / 255) * (LEVELS - 1)) * (255 / (LEVELS - 1)));
  function pixelate(img) {
    const w = img.naturalWidth, h = img.naturalHeight;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h).data;
    // bounding box of the head
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y += 2) for (let xx = 0; xx < w; xx += 2) {
      if (d[(y * w + xx) * 4 + 3] > 120) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    const size = Math.max(x1 - x0, y1 - y0) / (N - 6);          // 3 empty cells of margin each side
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const cells = new Array(N * N).fill(null);
    for (let gy = 0; gy < N; gy += 1) for (let gx = 0; gx < N; gx += 1) {
      const sx = cx + (gx - N / 2) * size, sy = cy + (gy - N / 2) * size;
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let oy = 0; oy < 4; oy += 1) for (let ox = 0; ox < 4; ox += 1) {
        const px = Math.floor(sx + (ox + 0.5) * size / 4), py = Math.floor(sy + (oy + 0.5) * size / 4);
        n += 1;
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const i = (py * w + px) * 4, al = d[i + 3] / 255;
        r += d[i] * al; g += d[i + 1] * al; b += d[i + 2] * al; a += al;
      }
      if (a / n < 0.5) continue;
      cells[gy * N + gx] = sprite(r / a, g / a, b / a);
    }
    return outline(cells);
  }
  // map a photo colour onto a small sprite palette: dark hair tones + warm skin ramp
  const HAIR = ["#16110f", "#2b211d", "#4a3a33"];
  const SKIN = ["#6e3524", "#9c4f34", "#c96f4a", "#e8956a", "#f8bf98", "#ffe1c8"];
  function sprite(r, g, b) {
    const lum = r * 0.3 + g * 0.59 + b * 0.11;
    const warm = r - b;                              // skin is clearly warmer than hair
    if (lum < 70 || warm < 22) return HAIR[lum < 40 ? 0 : lum < 75 ? 1 : 2];
    const t = Math.min(SKIN.length - 1, Math.max(0, Math.floor((lum - 70) / 26)));
    return SKIN[t];
  }

  // black outline around the shape, like classic sprite art
  function outline(cells) {
    const out = cells.slice();
    for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
      if (cells[y * N + x]) continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx >= 0 && ny >= 0 && nx < N && ny < N && cells[ny * N + nx];
      });
      if (near) out[y * N + x] = INK;
    }
    return out;
  }
  // step 4: a pixel thumbs-up in the site's green
  function thumbsUp() {
    const art = [
      ".........##.........",
      "........#oo#........",
      "........#oo#........",
      ".......#ooo#........",
      ".......#oo#.........",
      "......#ooo#.........",
      ".....#oooo########..",
      "#####ooooooooooooo#.",
      "#ooo#oooooo#######..",
      "#ooo#ooooooooooooo#.",
      "#ooo#oooooo#######..",
      "#ooo#ooooooooooooo#.",
      "#ooo#oooooo######...",
      "#ooo#oooooooooooo#..",
      "#####oooooo#####....",
      "....#ooooooooo#.....",
      ".....#########......",
    ];
    const cells = new Array(N * N).fill(null);
    const ox = Math.floor((N - art[0].length) / 2), oy = Math.floor((N - art.length) / 2);
    art.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === "#") cells[(oy + y) * N + ox + x] = INK;
      if (ch === "o") cells[(oy + y) * N + ox + x] = (x + y) % 5 === 0 ? "light" : "accent";   // themed at draw time
    }));
    return cells;
  }

  /* ---------- drawing ---------- */
  let pictures = null;

  const THEMES = {
    green: { accent: "#3ed39a", light: "#8ff0a8", glow: "rgba(62, 211, 154, .18)" },
    red: { accent: "#ff5442", light: "#ff9a84", glow: "rgba(255, 84, 66, .18)" },
  };
  let T = THEMES.green;
  // reveal (0 → 1): driven by lab.js while its ending dissolves in a circle over this section
  let reveal = 1;
  const revealAt = new Float32Array(N * N);
  for (let i = 0; i < N * N; i += 1) {
    const dx = (i % N) - N / 2 + 0.5, dy = Math.floor(i / N) - N / 2 + 0.5;
    const h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    revealAt[i] = (Math.hypot(dx, dy) / (N * 0.71)) * 0.62 + h * 0.24;
  }
  function draw(pos) {
    if (!pictures) return;
    T = document.documentElement.classList.contains("theme-red") ? THEMES.red : THEMES.green;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(canvas.clientWidth * dpr);
    if (!W) return;
    if (canvas.width !== W) { canvas.width = W; canvas.height = W; }
    const c = canvas.getContext("2d");
    const cell = W / N;
    c.clearRect(0, 0, W, W);                              // transparent: the section paper shows through
    const from = Math.min(STEPS - 1, Math.floor(pos)), to = Math.min(STEPS - 1, from + 1);
    const t = pos - from;
    // a horizontal scan line sweeps down; rows above it already show the next picture
    const scan = t * N;                                   // row position of the line (0 → N)
    const R = reveal;                                     // < 1 while the lab's circle is still opening over us
    for (let i = 0; i < N * N; i += 1) {
      const row = Math.floor(i / N);
      let col = row < scan ? pictures[to][i] : pictures[from][i];
      if (!col) continue;
      if (col === "accent") col = T.accent; else if (col === "light") col = T.light;
      let k = 1;
      if (R < 1) {
        // each cell pops in on its own beat: centre first, outward, a little random
        k = Math.min(1, Math.max(0, (R - revealAt[i]) / 0.12));
        if (k <= 0) continue;
        if (k < 0.6) col = T.accent;                      // freshly landed pixels flash the accent first
      }
      c.fillStyle = col;
      const x = (i % N) * cell, y = row * cell;
      if (k >= 1) c.fillRect(Math.floor(x), Math.floor(y), Math.ceil(cell), Math.ceil(cell));
      else {
        const sz = cell * (0.35 + 0.65 * k), o = (cell - sz) / 2;
        c.fillRect(Math.floor(x + o), Math.floor(y + o), Math.ceil(sz), Math.ceil(sz));
      }
    }
    // graph-paper grid on top
    c.globalAlpha = R < 1 ? Math.min(1, R * 1.6) : 1;
    c.strokeStyle = LINE;
    c.lineWidth = Math.max(1, dpr * 0.8);
    c.beginPath();
    for (let k = 0; k <= N; k += 1) {
      const p = Math.round(k * cell) + 0.5;
      c.moveTo(p, 0); c.lineTo(p, W);
      c.moveTo(0, p); c.lineTo(W, p);
    }
    c.stroke();
    c.globalAlpha = 1;
    // the scan line itself, snapped to the grid, only while a transition is running
    if (t > 0 && t < 1 && from !== to) {
      const y = Math.round(Math.min(N - 1, Math.floor(scan)) * cell);
      c.fillStyle = T.accent;
      c.fillRect(0, y, W, Math.max(2, Math.round(cell * 0.35)));
      c.fillStyle = T.glow;
      c.fillRect(0, y - cell, W, cell);
    }
  }

  /* ---------- sound: pixels popping in after the blast, the scan line ticking down the rows ----------
     Synthesised, soft and quiet (the same rounded tone as the site's UI sounds), only when the visitor
     entered "with sound" (window.__sound). The reveal is a short cascade of tiny blips that thickens and
     settles, once per reveal; the scan ticks every other row it crosses, rising in pitch as it moves
     down, so it follows the scroll: a quick scroll sweeps, a slow one ticks. */
  let sac = null, lastTickRow = -1, revealSounded = false;
  const audio = () => {
    if (window.__sound !== true || document.hidden) return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!sac) {
      sac = new Ctx();
      const lp = sac.createBiquadFilter(), g = sac.createGain();
      lp.type = "lowpass"; lp.frequency.value = 4800; g.gain.value = 1;
      lp.connect(g).connect(sac.destination);
      sac.out = lp;
    }
    if (sac.state === "suspended") sac.resume();
    return sac;
  };
  function blip(ac, t, freq, level, len = 0.05, type = "sine") {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ac.out);
    o.start(t); o.stop(t + len + 0.02);
  }
  function scanTick(rowFrac) {
    const ac = audio();
    if (!ac) return;
    blip(ac, ac.currentTime + 0.002, 520 + rowFrac * 900, 0.045, 0.035, "triangle");
  }
  function revealSound() {
    const ac = audio();
    if (!ac) return;
    const t0 = ac.currentTime + 0.01, NOTES = [659.3, 784, 987.8, 1174.7, 1318.5, 1568];   // a bright pentatonic-ish set
    for (let i = 0; i < 26; i += 1) {
      const at = t0 + Math.pow(i / 26, 0.8) * 0.7 + Math.random() * 0.02;   // denser at first, then spreading out
      blip(ac, at, NOTES[Math.floor(Math.random() * NOTES.length)] * (Math.random() < 0.3 ? 2 : 1), 0.03 * (1 - i / 34), 0.045);
    }
    blip(ac, t0 + 0.72, 1318.5, 0.05, 0.22);                // a soft landing note
  }

  /* ---------- scroll → step ---------- */
  function position() {
    if (section.dataset.pos !== undefined) return +section.dataset.pos;     // static previews
    // data-preroll="n": the first n screens of scroll are spent pinned underneath the lab's ending
    // (the lab dissolves on top of this section), so the steps only start counting after that
    const pre = (+section.dataset.preroll || 0) * window.innerHeight;
    const span = section.offsetHeight - window.innerHeight - pre;
    const p = span > 0 ? Math.min(1, Math.max(0, (-section.getBoundingClientRect().top - pre) / span)) : 0;
    // hold each picture for a while, then transition: step k fully shown around p = k / (STEPS - 1)
    const raw = p * (STEPS - 1);
    const k = Math.floor(raw), f = raw - k;
    const eased = f < 0.35 ? 0 : f > 0.85 ? 1 : (f - 0.35) / 0.5;
    return Math.min(STEPS - 1, k + eased);
  }
  let shown = -1;
  let lastPos = -1, lastW = 0;
  function update() {
    const pos = position();
    const w = canvas.clientWidth;
    if (pos !== lastPos || w !== lastW) {                  // only repaint the grid when something changed
      lastPos = pos; lastW = w;
      draw(reduceMotion ? Math.round(pos) : pos);
    }
    // the scan line's ticks (every other row it crosses, only mid-transition)
    if (!reduceMotion && reveal >= 1) {
      const t = pos - Math.floor(pos);
      const row = t > 0 && t < 1 && Math.floor(pos) < STEPS - 1 ? Math.floor((t * N) / 2) : -1;
      if (row !== lastTickRow) { if (row >= 0 && lastTickRow >= 0) scanTick(row / (N / 2)); lastTickRow = row; }
    }
    const step = Math.round(pos);
    if (step !== shown) {
      shown = step;
      steps.forEach((s, i) => s.classList.toggle("is-on", i === step));
      dots.forEach((d, i) => d.classList.toggle("is-on", i === step));
    }
  }

  const load = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  Promise.all(FACES.map(load)).then((imgs) => {
    try {
      pictures = [...imgs.map(pixelate), thumbsUp()];
    } catch (e) {
      return;                                   // file:// blocks reading the photos
    }
    lastPos = -1;                               // photos are ready now: force the first paint
    update();
  }).catch(() => {});                           // a photo failed to load: the grid just stays empty

  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); });
  }, { passive: true });
  window.addEventListener("resize", update);
  window.addEventListener("themechange", () => { lastPos = -1; update(); });
  window.addEventListener("labreveal", (e) => {
    const r = Math.min(1, Math.max(0, e.detail));
    if (r === reveal) return;
    // the pixels start popping in: their sound, once per reveal (re-armed when covered again)
    if (!revealSounded && r > 0.04 && r < 0.6) { revealSounded = true; revealSound(); }
    else if (r <= 0.001) revealSounded = false;
    reveal = r;
    lastPos = -1;
    update();
  });
  update();
})();
