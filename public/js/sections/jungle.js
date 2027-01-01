(() => {
  const section = document.querySelector(".jungle");
  if (!section) return;
  const stage = section.querySelector(".jungle__stage");
  const still = window.JUNGLE_STILL || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Config ---------- */
  const DESIGN_W = 1200;          // branch coordinates are authored in a 1200×750 frame
  const DESIGN_H = 750;
  const BLEED = 0.12;             // must match .jungle__layer left/top in jungle.css
  const perf = window.__PERF || { level: 2, pick: (l, m, h) => h, active() {} };
  const maxDpr = () => perf.pick(1, 1.25, 1.5);   // fine lines stay crisp; keeps the layers + growth caches light
  const GREEN = "104, 190, 134";
  const SPACING = 3.2;            // design units between contour lines inside a branch
  const BRANCH_DUR = 0.5;         // growth time of a main branch (timeline is normalised to 0–1)
  const SKEW_MAX = 4;             // max scroll-velocity skew in degrees (front layer)

  // depth drives parallax strength; alpha + line weight push far layers back
  const LAYERS = {
    back:  { depth: 0.35, alpha: 0.45, weight: 0.55, seed: 11 },
    mid:   { depth: 0.65, alpha: 0.85, weight: 0.65, seed: 23 },
    front: { depth: 1.0,  alpha: 1.0,  weight: 0.7,  seed: 37 },
  };

  /* ---------- Branch spines (design-space points, base → tip) ---------- */
  // w: [base width, tip width]; twigs: average spacing between side twigs (0 = none);
  // at: when the branch starts growing on scroll (relative to the other branches)
  const TREES = {
    back: [
      { pts: [[620,-20],[626,40],[652,92],[664,130],[642,160],[630,180],[662,176],[704,150],[744,120],[790,104],[818,80],[834,52],[842,24]], w: [10, 3], twigs: 70, leafy: true, at: 0.12 },
      { pts: [[-30,700],[60,656],[150,602],[204,542],[228,472],[224,420]], w: [22, 4], twigs: 60, leafy: true, at: 0.0 },
      { pts: [[-20,446],[40,440],[110,452],[170,448],[206,436]], w: [9, 2], twigs: 50, leafy: true, at: 0.22 },
    ],
    mid: [
      // top-left tree
      { pts: [[-40,256],[50,226],[130,186],[190,132],[222,72],[236,-30]], w: [34, 6], twigs: 18, leafy: true, depth: 3, at: 0.0 },
      { pts: [[-40,190],[40,142],[90,82],[110,12],[112,-40]], w: [22, 5], twigs: 18, leafy: true, depth: 3, at: 0.06 },
      { pts: [[90,206],[150,240],[210,262],[268,282],[322,300]], w: [11, 2], twigs: 40, leafy: true, at: 0.28 },
      // central trunk with its looping limbs
      { pts: [[565,790],[548,660],[524,540],[504,450],[504,380],[518,330],[548,292]], w: [74, 18], twigs: 90, leafy: true, at: 0.0 },
      { pts: [[508,432],[440,400],[350,385],[268,372],[208,355],[164,352]], w: [22, 4], twigs: 55, leafy: true, at: 0.3 },
      { pts: [[518,338],[482,264],[454,200],[444,170],[462,160],[486,196],[476,242],[412,264],[340,300],[294,332]], w: [16, 3], twigs: 60, leafy: true, at: 0.42 },
      { pts: [[502,470],[430,490],[330,542],[240,602],[150,662],[50,722],[-40,770]], w: [24, 10], twigs: 90, leafy: true, at: 0.24 },
    ],
    front: [
      // big trunk sweeping from bottom-center up the right side
      { pts: [[470,800],[580,652],[710,594],[870,562],[990,524],[1056,452],[1078,332],[1090,224],[1126,134],[1158,46],[1178,-40]], w: [150, 14], twigs: 110, leafy: true, at: 0.0 },
      { pts: [[780,580],[880,560],[990,538],[1110,526],[1260,534]], w: [70, 64], twigs: 0, leafy: false, at: 0.22 },
      { pts: [[1128,130],[1070,106],[1012,94],[978,112]], w: [13, 2], twigs: 32, leafy: true, depth: 3, at: 0.55 },
      { pts: [[1150,72],[1100,42],[1060,20],[1040,-12]], w: [11, 2], twigs: 32, leafy: true, depth: 3, at: 0.6 },
      { pts: [[1072,382],[1100,342],[1122,302],[1152,288]], w: [11, 2], twigs: 36, leafy: true, at: 0.45 },
      { pts: [[1056,452],[1010,412],[962,394],[940,370]], w: [10, 2], twigs: 40, leafy: true, at: 0.4 },
    ],
  };

  /* ---------- Helpers ---------- */
  const mulberry = (a) => () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

  // smooth 2D value noise — neighbouring contour lines sample nearby values, so they
  // bunch and spread together like wood grain instead of crossing randomly
  function makeNoise(seed) {
    const hash = (x, y) => {
      let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const sm = (t) => t * t * (3 - 2 * t);
    const n = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = sm(x - xi), yf = sm(y - yi);
      return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), xf), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), xf), yf) * 2 - 1;
    };
    return (x, y) => n(x, y) * 0.7 + n(x * 2.3 + 17, y * 2.3 + 5) * 0.3;
  }

  // Catmull-Rom → dense points with tangents/normals and arc length
  function densify(pts, step = 3) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n - 1; i += 1) {
      const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)];
      const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let j = 0; j < m; j += 1) {
        const t = j / m, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push({ x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) });
      }
    }
    out.push({ x: pts[n - 1][0], y: pts[n - 1][1] });

    let d = 0;
    for (let i = 0; i < out.length; i += 1) {
      const a = out[Math.max(i - 1, 0)], b = out[Math.min(i + 1, out.length - 1)];
      const tx = b.x - a.x, ty = b.y - a.y, len = Math.hypot(tx, ty) || 1;
      out[i].tx = tx / len; out[i].ty = ty / len;
      out[i].nx = -out[i].ty; out[i].ny = out[i].tx;
      if (i > 0) d += Math.hypot(out[i].x - out[i - 1].x, out[i].y - out[i - 1].y);
      out[i].d = d;
    }
    return out;
  }

  /* ---------- Recording ----------
     Branches aren't drawn straight to canvas: every stroke is recorded with the moment it is
     "born" along the growth timeline, so the scene can be grown progressively on scroll. */
  function leafShape(ctx, x, y, ang, len, wid) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const tx = x + ca * len, ty = y + sa * len;
    const mx = x + ca * len * 0.5, my = y + sa * len * 0.5;
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(mx - sa * wid, my + ca * wid, tx, ty);
    ctx.quadraticCurveTo(mx + sa * wid, my - ca * wid, x, y);
    ctx.lineTo(x + ca * len * 0.75, y + sa * len * 0.75);   // midrib
  }

  function recordLeaves(rec, rnd, path, alpha, t) {
    const L = path[path.length - 1].d;
    const n = 3 + Math.floor(rnd() * 5);
    const leaves = [];
    for (let i = 0; i < n; i += 1) {
      // leaves sit along the last stretch of the twig, alternating sides
      const target = L * (1 - rnd() * 0.3);
      const p = path.find((q) => q.d >= target) || path[path.length - 1];
      const side = i % 2 ? 1 : -1;
      leaves.push([p.x, p.y, Math.atan2(p.ty, p.tx) + side * (0.5 + rnd() * 0.7), 6 + rnd() * 6, 2 + rnd() * 1.6]);
    }
    const tip = path[path.length - 1];
    leaves.push([tip.x, tip.y, Math.atan2(tip.ty, tip.tx), 7 + rnd() * 5, 2.4 + rnd() * 1.4]);
    rec.push({ kind: "leaves", t0: t, t1: t + 0.04, alpha, leaves });
  }

  // A branch = a tube outline filled with contour lines that follow a smooth grain field.
  // Lines drop out as the branch narrows, so spacing stays even instead of clumping.
  function recordBranch(rec, rnd, noise, pts, w0, w1, opts, level, t0, dur) {
    const path = densify(pts);
    const L = path[path.length - 1].d || 1;
    const timeAt = (d) => t0 + dur * (d / L);
    // every branch narrows over its last stretch so nothing ends in a flat cut
    const taper = (t) => lerp(w0, w1, t) * (opts.point ? 1 - Math.pow(t, 3) * 0.6 : 1) * (t > 0.85 ? 1 - ((t - 0.85) / 0.15) * 0.75 : 1);
    const N = clamp(Math.round(w0 / SPACING), 1, 56) + 1;
    const ranks = [];
    for (let s = 1; s < N - 1; s += 1) ranks.push(s);
    for (let i = ranks.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rnd() * (i + 1));
      [ranks[i], ranks[j]] = [ranks[j], ranks[i]];
    }
    const rankOf = new Map(ranks.map((s, r) => [s, r]));
    const nOff = rnd() * 100;

    for (let s = 0; s < N; s += 1) {
      const u0 = -1 + (2 * s) / (N - 1);
      const edge = s === 0 || s === N - 1;
      const rank = edge ? -1 : rankOf.get(s);
      // inner lines start staggered so a branch grows out of its parent without a seam
      const startD = edge ? 0 : rnd() * Math.min(L * 0.12, 60);
      const alpha = opts.alpha * (edge ? 1 : 0.75);
      let xs = [], ts = [];
      const flush = () => {
        if (xs.length >= 4) rec.push({ kind: "line", t0: ts[0], t1: ts[ts.length - 1], alpha, xy: Float32Array.from(xs), ts: Float32Array.from(ts) });
        xs = []; ts = [];
      };
      for (let k = 0; k < path.length; k += 1) {
        const p = path[k];
        const w = taper(p.d / L);
        const active = edge || (rank < w / SPACING - 1 && p.d >= startD);
        if (!active) { flush(); continue; }
        // grain: displace inner lines along a smooth field, pinned at the edges
        const g = noise(p.d * 0.012 + nOff, u0 * 1.4) * 0.5 + noise(p.d * 0.045 + nOff, u0 * 3) * 0.08;
        const u = edge ? u0 : clamp(u0 + g * (1 - u0 * u0), -0.98, 0.98);
        const off = (u * w) / 2;
        xs.push(p.x + p.nx * off, p.y + p.ny * off);
        ts.push(timeAt(p.d));
      }
      flush();
    }

    // knots on thick wood: little nests of closed contour rings
    if (w0 > 40) {
      const knots = Math.round(L / 180);
      for (let i = 0; i < knots; i += 1) {
        const p = path[Math.floor(lerp(0.15, 0.8, rnd()) * (path.length - 1))];
        const w = taper(p.d / L);
        const side = (rnd() - 0.5) * w * 0.5;
        const rings = 3 + Math.floor(rnd() * 4);
        const rx = w * (0.12 + rnd() * 0.12);
        const t = timeAt(p.d);
        rec.push({ kind: "knot", t0: t, t1: t + 0.05, alpha: opts.alpha * 0.55,
          cx: p.x + p.nx * side, cy: p.y + p.ny * side, ang: Math.atan2(p.ty, p.tx), rings, rx });
      }
    }

    // side twigs: smooth, upward-leaning curves that taper to a point; they sprout
    // when the parent's growth reaches them
    const maxLevel = opts.depth ?? 2;
    if (opts.twigs > 0 && level < maxLevel) {
      const count = Math.max(1, Math.round(L / opts.twigs));
      for (let i = 0; i < count; i += 1) {
        const tAt = lerp(0.15, 0.96, (i + rnd()) / count);
        const p = path[Math.floor(tAt * (path.length - 1))];
        const wAt = taper(p.d / L);
        if (wAt < 2.5) continue;
        const tw = clamp(wAt * (0.18 + rnd() * 0.17), 2.2, 11);
        const side = rnd() < 0.5 ? -1 : 1;
        let ang = Math.atan2(p.ty, p.tx) + side * (0.45 + rnd() * 0.55);
        // lean toward the sky
        ang = Math.atan2(Math.sin(ang) - 0.35, Math.cos(ang));
        const len = clamp(tw * (7 + rnd() * 7), 28, 150);
        const bend = (rnd() - 0.5) * 0.9;
        const twig = [[p.x + p.nx * side * wAt * 0.35, p.y + p.ny * side * wAt * 0.35]];
        for (let j = 1; j <= 3; j += 1) {
          const a = ang + bend * (j / 3);
          const last = twig[twig.length - 1];
          twig.push([last[0] + Math.cos(a) * (len / 3), last[1] + Math.sin(a) * (len / 3)]);
        }
        const twigDur = Math.max(0.06, dur * (len / L) * 1.8);
        recordBranch(rec, rnd, noise, twig, tw, tw * 0.25, { ...opts, twigs: opts.twigs * 0.55, point: true }, level + 1, timeAt(p.d), twigDur);
      }
    }

    if (opts.leafy && (level > 0 || w1 < 6)) recordLeaves(rec, rnd, path, opts.alpha * 0.9, t0 + dur);
  }

  /* ---------- Playback ---------- */
  function drawStroke(ctx, st, T) {
    ctx.strokeStyle = `rgba(${GREEN},${st.alpha})`;
    if (st.kind === "line") {
      const { xy, ts } = st;
      ctx.beginPath();
      ctx.moveTo(xy[0], xy[1]);
      const n = ts.length;
      for (let i = 1; i < n; i += 1) {
        if (ts[i] <= T) { ctx.lineTo(xy[i * 2], xy[i * 2 + 1]); continue; }
        // interpolate the growing tip so lines extend smoothly between points
        const f = (T - ts[i - 1]) / Math.max(ts[i] - ts[i - 1], 1e-6);
        ctx.lineTo(lerp(xy[i * 2 - 2], xy[i * 2], f), lerp(xy[i * 2 - 1], xy[i * 2 + 1], f));
        break;
      }
      ctx.stroke();
      return;
    }
    // leaves and knots pop in: fade + scale up over their short window
    const k = clamp((T - st.t0) / (st.t1 - st.t0), 0, 1);
    ctx.globalAlpha = k;
    ctx.beginPath();
    if (st.kind === "leaves") {
      for (const [x, y, a, len, wid] of st.leaves) leafShape(ctx, x, y, a, len * (0.4 + 0.6 * k), wid * (0.4 + 0.6 * k));
    } else {
      for (let r = 1; r <= st.rings; r += 1) {
        const rr = ((st.rx * r) / st.rings) * k;
        ctx.moveTo(st.cx + Math.cos(st.ang) * rr * 2.2, st.cy + Math.sin(st.ang) * rr * 2.2);
        ctx.ellipse(st.cx, st.cy, rr * 2.2, rr * 0.7, st.ang, 0, Math.PI * 2);
      }
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* ---------- Layers ---------- */
  const layers = [...section.querySelectorAll(".jungle__layer")].map((el) => {
    const cfg = LAYERS[el.dataset.layer];
    const rec = [];
    const rnd = mulberry(cfg.seed);
    const noise = makeNoise(cfg.seed);
    for (const t of TREES[el.dataset.layer]) {
      recordBranch(rec, rnd, noise, t.pts, t.w[0], t.w[1], { twigs: t.twigs, leafy: t.leafy, depth: t.depth, alpha: cfg.alpha }, 0, t.at || 0, BRANCH_DUR);
    }
    return { el, ctx: el.getContext("2d"), cache: document.createElement("canvas"), ...cfg, rec, phase: cfg.seed * 0.37 };
  });

  // normalise the whole growth timeline to 0–1 and order strokes by completion
  const maxT = Math.max(...layers.flatMap((l) => l.rec.map((st) => st.t1)));
  for (const l of layers) {
    for (const st of l.rec) {
      st.t0 /= maxT; st.t1 /= maxT;
      if (st.ts) for (let i = 0; i < st.ts.length; i += 1) st.ts[i] /= maxT;
    }
    l.rec.sort((a, b) => a.t1 - b.t1);
    l.cctx = l.cache.getContext("2d");
  }

  let view = null;            // current canvas geometry
  let grown = 0;              // growth time currently shown (0–1)

  const prep = (ctx) => {
    ctx.setTransform(view.dpr * view.s, 0, 0, view.dpr * view.s, view.dpr * view.ox, view.dpr * view.oy);
    ctx.lineWidth = view.lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  };

  // finished strokes are baked into a per-layer cache; only strokes still growing are redrawn
  function paint(T) {
    for (const l of layers) {
      if (!l.cache.width) continue;          // fully grown (cache released below): this layer is final
      prep(l.cctx);
      l.cctx.lineWidth = l.weight / view.s;
      while (l.next < l.rec.length && l.rec[l.next].t1 <= T) drawStroke(l.cctx, l.rec[l.next++], 1);

      const { ctx } = l;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, l.el.width, l.el.height);
      ctx.drawImage(l.cache, 0, 0);
      prep(ctx);
      ctx.lineWidth = l.weight / view.s;
      for (let i = l.next; i < l.rec.length; i += 1) {
        const st = l.rec[i];
        if (st.t0 < T) drawStroke(ctx, st, T);
      }
      // fully grown: the layer now holds exactly what the cache holds, so free the cache's memory
      // (resetGrowth gives it back when the branches grow again)
      if (l.next === l.rec.length) l.cache.width = l.cache.height = 0;
    }
    grown = T;
  }

  function resetGrowth() {
    for (const l of layers) {
      l.next = 0;
      if (l.cache.width !== l.el.width || l.cache.height !== l.el.height) { l.cache.width = l.el.width; l.cache.height = l.el.height; }
      l.cctx.setTransform(1, 0, 0, 1, 0, 0);
      l.cctx.clearRect(0, 0, l.cache.width, l.cache.height);
    }
  }

  let renderedFor = "";
  function resize() {
    const W = stage.clientWidth, H = stage.clientHeight;
    const key = `${W}x${H}`;
    if (key === renderedFor) return;       // skip identical redraws (e.g. mobile URL bar)
    renderedFor = key;
    const dpr = Math.min(maxDpr(), window.devicePixelRatio || 1);
    const s = Math.max(W / DESIGN_W, H / DESIGN_H);     // "cover" fit
    view = { dpr, s, ox: (W - DESIGN_W * s) / 2 + W * BLEED, oy: (H - DESIGN_H * s) / 2 + H * BLEED };
    for (const l of layers) {
      l.el.width = l.cache.width = Math.round(W * (1 + BLEED * 2) * dpr);
      l.el.height = l.cache.height = Math.round(H * (1 + BLEED * 2) * dpr);
      // sway pivots around the bottom-center of the stage
      l.el.style.transformOrigin = `50% ${(1 - BLEED / (1 + 2 * BLEED)) * 100}%`;
    }
    resetGrowth();
    paint(grown);
  }

  resetGrowth();
  resize();
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 200);
  });
  // a new quality tier changes the resolution: rebuild the layers at the new size
  window.addEventListener("perftier", () => { renderedFor = ""; resize(); });

  section.querySelector(".jungle__scroll")?.addEventListener("click", () => {
    const top = section.offsetTop + section.offsetHeight;
    if (window.lenis) window.lenis.scrollTo(top, { duration: 1.4 });
    else window.scrollTo({ top, behavior: "smooth" });
  });
  /* ---------- Sound switch: the site's one sound is the face assembling (head.js); this switch turns it
     on or off (window.__sound). It starts as the visitor chose on the loader ("Enter with sound" / without). ---------- */
  const sound = section.querySelector(".jungle__vlabel--sound");
  if (sound) {
    const showSound = (on) => sound.setAttribute("aria-pressed", String(on));
    sound.addEventListener("click", () => {
      const on = sound.getAttribute("aria-pressed") !== "true";
      window.__sound = on;
      try { localStorage.setItem("site-sound", on ? "1" : "0"); } catch (e) {}
      showSound(on);
    });
    window.addEventListener("sound:change", (e) => showSound(e.detail));
    if (window.__sound === true) showSound(true);
  }

  section.__jungle = { layers, stage };              // shared with jungle-morph.js

  if (still || !window.gsap) {
    paint(1);
    return;
  }

  /* ---------- Parallax: pointer (or device tilt) + scroll + idle sway ---------- */
  const ptr = { x: 0, y: 0 };
  const eased = { x: 0, y: 0, p: 0.5 };
  let lastScroll = window.scrollY;
  let skew = 0;
  window.addEventListener("pointermove", (e) => {
    ptr.x = e.clientX / window.innerWidth - 0.5;
    ptr.y = e.clientY / window.innerHeight - 0.5;
  });
  window.addEventListener("deviceorientation", (e) => {
    if (e.gamma == null) return;
    ptr.x = clamp(e.gamma / 45, -0.5, 0.5);
    ptr.y = clamp((e.beta - 45) / 45, -0.5, 0.5);
  });

  const titleWrap = section.querySelector(".jungle__title-wrap");
  gsap.set(titleWrap, { opacity: 0 });
  let titleShown = false;
  const tick = (time, dt) => {
    const k = 1 - Math.pow(0.94, dt / 16.67);
    const r = section.getBoundingClientRect();
    const vh = window.innerHeight;

    // growth: follows scroll as the section comes up from the bottom of the screen,
    // fully grown by the time it fills the viewport; it never un-grows while on screen
    const enter = clamp((vh - r.top) / vh, 0, 1);
    const target = clamp((enter - 0.08) / 0.8, 0, 1);
    if (target > grown + 0.0005) paint(Math.min(target, grown + (target - grown) * (1 - Math.pow(0.88, dt / 16.67)) + 0.002));
    const showTitle = grown > 0.55;
    if (showTitle !== titleShown) {
      titleShown = showTitle;
      gsap.to(titleWrap, { opacity: showTitle ? 1 : 0, duration: 0.8, overwrite: true });
    }

    // 0 when the section's top enters the viewport bottom, 1 when its bottom leaves the top
    const progress = clamp((vh - r.top) / (vh + r.height), 0, 1);
    eased.x += (ptr.x - eased.x) * k;
    eased.y += (ptr.y - eased.y) * k;
    eased.p += (progress - eased.p) * k;

    // skew follows scroll speed (px per 60fps frame) and springs back to 0 when scrolling stops
    const velocity = (window.scrollY - lastScroll) / Math.max(dt / 16.67, 0.5);
    lastScroll = window.scrollY;
    const skewTarget = clamp(velocity * 0.12, -SKEW_MAX, SKEW_MAX);
    skew += (skewTarget - skew) * (1 - Math.pow(0.86, dt / 16.67));

    for (const l of layers) {
      const d = l.depth;
      const x = -eased.x * 60 * d + Math.sin(time * 0.35 + l.phase) * 7 * d;
      const y = -eased.y * 36 * d + Math.cos(time * 0.27 + l.phase) * 5 * d - (eased.p - 0.5) * 140 * d;
      const rot = Math.sin(time * 0.3 + l.phase) * 0.35 * d + eased.x * 0.8 * d;
      l.el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rot}deg) skewY(${skew * d}deg)`;
      l.tf = { x, y, rot, skew: skew * d };          // read by jungle-morph.js to line its lens up with the layers
    }
    titleWrap.style.transform = `translate3d(${eased.x * 14}px, ${eased.y * 10 + (eased.p - 0.5) * 60}px, 0) skewY(${skew * 0.5}deg)`;
  };

  // only animate while the section is on screen; once it drops back below the fold
  // (scrolled up to the hero) the branches are cleared so they grow again next time
  new IntersectionObserver(([entry]) => {
    perf.active("jungle", entry.isIntersecting);
    if (entry.isIntersecting) {
      lastScroll = window.scrollY;
      gsap.ticker.add(tick);
    } else {
      gsap.ticker.remove(tick);
      if (entry.boundingClientRect.top > 0) {
        resetGrowth();
        paint(0);
      }
    }
  }, { threshold: 0 }).observe(section);
})();
