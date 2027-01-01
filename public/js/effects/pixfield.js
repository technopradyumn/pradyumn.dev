/* Pixel field (after the hover on ethiack.com's service cards).
   A canvas made of big square cells:
   - the background: dim concentric rings in the accent colour, drawn in a few stepped brightness
     levels, with cells flickering a little. The rings' centre drifts after the pointer.
   - waves: a bright band of cells sweeps out from a point (where the pointer came in) and fades.
   - the content (a screenshot) shows up in pixels: cell by cell, spreading from a point, each cell
     going from one flat colour, to four smaller blocks, to the sharp image.
   - fading in or out, whole cells switch on / off in random order (a blocky dissolve).
   Usage: const f = PixelField.create(canvas, { src, accent: [r,g,b], cell, rest, area(W,H) });
          f.run() / f.stop() · f.reveal(x, y) · f.setImage(canvas) · f.point(x, y) / f.point(null) · f.showImage(bool) · f.reset() */
window.PixelField = (() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const out3 = (v) => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 3);
  const LEVELS = 9;
  const live = new Set();
  let raf = 0, last = 0;

  function tick(t) {
    raf = 0;
    if (!live.size) { last = 0; return; }
    const dt = last ? Math.min(100, t - last) : 16;
    last = t;
    for (const f of live) {
      // ~60fps while something is moving through, ~30fps for the idle flicker
      if (f.busy() || t - f.drawn >= 32) f.draw(t, t - (f.drawn || t - dt));
    }
    raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

  class Field {
    constructor(canvas, o) {
      this.c = canvas;
      this.ctx = canvas.getContext("2d");
      this.o = o;
      this.I = 0;                       // how strongly the background shows (0 to 1)
      this.It = o.rest ?? 0.4;          // where it is heading
      this.waves = [];
      this.p = null;                    // pointer, in canvas CSS px
      this.C = null;                    // the rings' centre
      this.show = false;                // draw the image?
      this.rev = null;                  // the pixel show-up in progress
      this.done = false;                // image fully sharp
      this.layer = null;
      this.drawn = 0;
      this.W = 0; this.H = 0;
      if (o.image) this.im = o.image;                            // a canvas (e.g. text drawn into one)
      if (o.src) {
        const im = new Image();
        im.decoding = "async";
        im.onload = () => { this.im = im; this.size(true); if (!this.running) this.paint(); };
        im.src = o.src;
      }
    }

    size(force) {
      const r = this.c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.round(r.width), H = Math.round(r.height);
      if (!W || !H) return false;
      if (!force && W === this.W && H === this.H && dpr === this.dpr) return true;
      Object.assign(this, { W, H, dpr });
      this.c.width = W * dpr; this.c.height = H * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cell = this.cell = typeof this.o.cell === "function" ? this.o.cell(W, H) : this.o.cell || 22;
      const cols = this.cols = Math.ceil(W / cell), rows = this.rows = Math.ceil(H / cell), n = cols * rows;
      this.rnd = Float32Array.from({ length: n }, Math.random);
      this.rnd2 = Float32Array.from({ length: n }, Math.random);
      this.delay = new Float32Array(n);
      this.wv = new Float32Array(n);
      this.maxR = Math.hypot(W, H);
      const A = this.A = this.o.area ? this.o.area(W, H) : { x: 0, y: 0, w: W, h: H, fade: null, alpha: 1 };
      this.restC = { x: A.x + A.w * 0.6, y: A.y + A.h * 0.42 };
      if (!this.C) this.C = { ...this.restC };
      this.buildLayer();
      if (this.rev) this.setDelays();
      return true;
    }

    // the screenshot, cover-cropped into its area (anchored to the top), faded, plus its cell colours
    buildLayer() {
      const im = this.im;
      if (!im) return;
      const { W, H, dpr, A, cols, rows, cell } = this;
      const L = this.layer = document.createElement("canvas");
      L.width = W * dpr; L.height = H * dpr;
      const g = L.getContext("2d");
      g.scale(dpr, dpr);
      const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height;
      const s = Math.max(A.w / nw, A.h / nh);
      const sw = A.w / s, sh = A.h / s;
      g.imageSmoothingQuality = "high";
      g.globalAlpha = A.alpha ?? 1;
      g.drawImage(im, (nw - sw) / 2, 0, sw, sh, A.x, A.y, A.w, A.h);
      g.globalAlpha = 1;
      if (A.fade) {
        const gr = A.fade === "left" ? g.createLinearGradient(A.x, 0, A.x + A.w * 0.4, 0) : g.createLinearGradient(0, A.y, 0, A.y + A.h * 0.6);
        gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "#000");
        g.globalCompositeOperation = "destination-in";
        g.fillStyle = gr;
        g.fillRect(0, 0, W, H);
      }
      const avg = (cw, ch) => {
        const sm = document.createElement("canvas");
        sm.width = cw; sm.height = ch;
        const sg = sm.getContext("2d", { willReadFrequently: true });
        sg.imageSmoothingQuality = "high";
        sg.drawImage(L, 0, 0, cols * cell * dpr, rows * cell * dpr, 0, 0, cw, ch);
        const d = sg.getImageData(0, 0, cw, ch).data, outS = [], outA = new Uint8Array(cw * ch);
        for (let k = 0; k < cw * ch; k += 1) {
          outA[k] = d[k * 4 + 3];
          outS.push(`rgba(${d[k * 4]},${d[k * 4 + 1]},${d[k * 4 + 2]},${(d[k * 4 + 3] / 255).toFixed(3)})`);
        }
        return [outS, outA];
      };
      [this.avg1, this.a1] = avg(cols, rows);
      [this.avg2] = avg(cols * 2, rows * 2);
    }

    setDelays() {
      const { cols, rows, cell, rev, maxR } = this;
      for (let y = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1) {
        const k = y * cols + x, d = Math.hypot((x + 0.5) * cell - rev.x, (y + 0.5) * cell - rev.y);
        this.delay[k] = (d / maxR) * 760 + this.rnd2[k] * 300;
      }
    }

    run() { if (reduce) { this.paint(); return; } this.running = true; live.add(this); wake(); }
    stop() { this.running = false; live.delete(this); }          // freezes on the last frame
    destroy() { this.stop(); this.im = null; }

    // the content shows up in pixels, spreading from (x, y); the background sweeps in first
    reveal(x, y) {
      if (!this.W) this.size();
      x = x ?? (this.A ? this.A.x + this.A.w : 0); y = y ?? 0;
      this.show = true; this.done = reduce;
      this.rev = { x, y, t0: null };
      if (this.W) this.setDelays();
      this.wave(x, y);
      if (!this.running) this.paint();
    }
    setImage(im) { this.im = im; this.size(true); }
    showImage(on) { this.show = on; if (on) this.done = true; if (!this.running) this.paint(); }
    reset() { this.show = false; this.done = false; this.rev = null; this.waves = []; this.I = 0; this.ctx.clearRect(0, 0, this.W, this.H); }
    wave(x, y) { if (reduce) return; this.waves.push({ x, y, t: performance.now() }); if (this.waves.length > 3) this.waves.shift(); }
    point(x, y) {
      if (x == null) { this.p = null; this.It = this.o.rest ?? 0.4; return; }
      if (!this.p) { this.wave(x, y); this.It = 1; }               // pointer came in: a sweep from there
      this.p = { x, y };
    }
    busy() { return this.waves.length > 0 || (this.show && !this.done) || Math.abs(this.It - this.I) > 0.01; }
    paint() { if (reduce) { this.I = this.It; this.done = true; } this.draw(performance.now(), reduce ? 0 : 16); }

    draw(t, dt) {
      if (!this.size()) return;
      this.drawn = t;
      const { ctx, W, H, cell, cols, rows, rnd, wv, maxR } = this;
      const [ar, ag, ab] = this.o.accent;
      this.I += (this.It - this.I) * (1 - Math.exp(-dt / (this.It > this.I ? 170 : 130)));
      const tg = this.p || this.restC;
      const kc = 1 - Math.exp(-dt / 320);
      this.C.x += (tg.x - this.C.x) * kc; this.C.y += (tg.y - this.C.y) * kc;
      this.waves = this.waves.filter((w) => t - w.t < 1800);
      const waves = this.waves.map((w) => {
        const age = Math.max(0, t - w.t);
        return { x: w.x, y: w.y, R: out3(age / 1150) * maxR * 0.95, band: 34 + age * 0.05, a: Math.pow(1 - age / 1800, 2) };
      });
      const I = this.I, C = this.C, slot = (t * 0.006) | 0;
      const buckets = Array.from({ length: LEVELS }, () => []);
      for (let y = 0; y < rows; y += 1) {
        const cy = (y + 0.5) * cell;
        for (let x = 0; x < cols; x += 1) {
          const k = y * cols + x, cx = (x + 0.5) * cell;
          let w = 0;
          for (const s of waves) {
            const d = Math.hypot(cx - s.x, cy - s.y), u = (d - s.R) / s.band;
            w += Math.exp(-u * u) * s.a * 0.95 + (d < s.R ? 0.1 * s.a : 0);
          }
          wv[k] = w;
          // the resting rings (sharpened cosine), fading with distance, plus a little flicker
          const r = Math.hypot(cx - C.x, cy - C.y);
          let ring = 0.5 + 0.5 * Math.cos(r * 0.03 - t * 0.0011);
          ring *= ring * ring;
          const fall = Math.max(0, 1 - r / (maxR * 0.7));
          const n = ((Math.sin((k * 12.9898 + ((slot + rnd[k] * 9) | 0) * 78.233)) * 43758.5453) % 1 + 1) % 1;
          let v = I * fall * (0.07 + ring * 0.3 + n * 0.06);
          if (rnd[k] > I * 1.2) v = 0;                               // blocky dissolve in / out
          v += w;
          const q = Math.min(LEVELS - 1, Math.floor(v * LEVELS));
          if (q > 0) buckets[q].push(k);
        }
      }
      ctx.clearRect(0, 0, W, H);
      const fillCells = (list, style) => {
        if (!list.length) return;
        ctx.fillStyle = style;
        ctx.beginPath();
        for (const k of list) ctx.rect((k % cols) * cell, ((k / cols) | 0) * cell, cell, cell);
        ctx.fill();
      };
      for (let q = 1; q < LEVELS; q += 1) fillCells(buckets[q], `rgba(${ar},${ag},${ab},${(q / LEVELS * 0.92).toFixed(3)})`);

      // the content
      if (!this.show || !this.layer) return;
      const L = this.layer, dpr = this.dpr, a1 = this.a1;
      if (this.rev && this.rev.t0 == null) this.rev.t0 = t + (this.o.lead ?? 240);
      if (this.done) ctx.drawImage(L, 0, 0, W, H);
      else {
        let all = true;
        const t0 = this.rev ? this.rev.t0 : -1e9, half = cell / 2, c2 = cols * 2;
        for (let k = 0; k < cols * rows; k += 1) {
          if (a1[k] < 6) continue;
          const s = (t - t0 - this.delay[k]) / 260;
          if (s < 1) all = false;
          if (s < 0) continue;
          const x = k % cols, y = (k / cols) | 0, X = x * cell, Y = y * cell;
          if (s < 0.45) { ctx.fillStyle = this.avg1[k]; ctx.fillRect(X, Y, cell, cell); }
          else if (s < 1) {
            for (let j = 0; j < 4; j += 1) {
              const sx = x * 2 + (j & 1), sy = y * 2 + (j >> 1);
              ctx.fillStyle = this.avg2[sy * c2 + sx];
              ctx.fillRect(X + (j & 1) * half, Y + (j >> 1) * half, half, half);
            }
          } else ctx.drawImage(L, X * dpr, Y * dpr, cell * dpr, cell * dpr, X, Y, cell, cell);
        }
        if (all) this.done = true;
      }
      // over the image: where a wave passes, or under the pointer, it breaks into blocks
      const p = this.p, over = [];
      for (let k = 0; k < cols * rows; k += 1) {
        if (a1[k] < 6) continue;
        const x = k % cols, y = (k / cols) | 0;
        let hit = wv[k] > 0.16;
        if (!hit && p) { const dx = (x + 0.5) * cell - p.x, dy = (y + 0.5) * cell - p.y; hit = dx * dx + dy * dy < (cell * 2.6) ** 2; }
        if (!hit) continue;
        ctx.fillStyle = this.avg1[k];
        ctx.fillRect(x * cell, y * cell, cell, cell);
        if (wv[k] > 0.16) over.push(k);
      }
      for (let q = 1; q < LEVELS; q += 1) fillCells(over.filter((k) => Math.floor(Math.min(0.99, wv[k]) * LEVELS) === q), `rgba(${ar},${ag},${ab},${(q / LEVELS * 0.7).toFixed(3)})`);
    }
  }

  return { create: (canvas, o) => new Field(canvas, o) };
})();
