/* Interactive ambient 3D sculpted environment filling empty space across the page.
   12 lightweight GPU-composited 3D objects (glass cubes, gyroscopic orbital rings,
   sculpted mint crystals, voxel clusters, and wireframe reticles) that respond to
   scroll depth, pointer parallax, and direct click-and-drag. */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const ITEMS = [
    // Left margin — sculpted 3D elements + organic branching trees
    { kind: "tree",    x: "-2%", y: "62%", size: 220, speed:  0.35, scrollRot:  0.4, hideSm: true,  alpha: 0.56, flip: 1, seed: 11 },
    { kind: "tree",    x: "2%",  y: "4%",  size: 165, speed: -0.30, scrollRot: -0.35, hideSm: true, alpha: 0.44, flip: 1, seed: 29 },
    { kind: "cube",    x: "5%",  y: "20%", size: 46, speed:  0.75, scrollRot:  1.1, hideSm: false, alpha: 0.78 },
    { kind: "gyro",    x: "3%",  y: "48%", size: 68, speed: -0.50, scrollRot: -0.9, hideSm: true,  alpha: 0.62 },
    { kind: "crystal", x: "9%",  y: "76%", size: 36, speed:  0.95, scrollRot:  1.4, hideSm: false, alpha: 0.76 },
    { kind: "cluster", x: "14%", y: "34%", size: 44, speed: -0.65, scrollRot:  0.8, hideSm: true,  alpha: 0.68 },
    { kind: "cross",   x: "17%", y: "64%", size: 22, speed:  1.20, scrollRot:  1.8, hideSm: true,  alpha: 0.56 },

    // Right margin — sculpted 3D elements + organic branching trees
    { kind: "tree",    x: "84%", y: "58%", size: 240, speed: -0.38, scrollRot: -0.42, hideSm: true, alpha: 0.54, flip: -1, seed: 47 },
    { kind: "tree",    x: "86%", y: "-2%", size: 170, speed:  0.32, scrollRot:  0.36, hideSm: true, alpha: 0.42, flip: -1, seed: 63 },
    { kind: "gyro",    x: "86%", y: "18%", size: 88, speed: -0.45, scrollRot:  0.9, hideSm: false, alpha: 0.66 },
    { kind: "crystal", x: "83%", y: "42%", size: 32, speed:  1.05, scrollRot: -1.3, hideSm: true,  alpha: 0.74 },
    { kind: "cube",    x: "90%", y: "66%", size: 42, speed: -0.80, scrollRot:  1.2, hideSm: false, alpha: 0.74 },
    { kind: "cluster", x: "81%", y: "80%", size: 48, speed:  0.60, scrollRot: -0.8, hideSm: true,  alpha: 0.70 },
    { kind: "cross",   x: "79%", y: "28%", size: 20, speed: -1.10, scrollRot: -1.6, hideSm: true,  alpha: 0.54 },
  ];

  function buildTreeSvg(seed, flip) {
    let s = seed * 9301 + 49297;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const paths = [];
    const leaves = [];

    function branch(x, y, len, ang, depth, width) {
      const bend = (rnd() - 0.5) * 0.28;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      const cx = (x + x2) / 2 + Math.cos(ang + Math.PI / 2) * len * bend;
      const cy = (y + y2) / 2 + Math.sin(ang + Math.PI / 2) * len * bend;
      const cls = depth <= 2 ? ' class="twig-mint"' : "";
      paths.push(`<path${cls} d="M${x.toFixed(1)},${y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" stroke-width="${width.toFixed(2)}"/>`);
      if (depth <= 1) {
        leaves.push(`<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${(1.8 + rnd() * 2.2).toFixed(1)}"/>`);
        return;
      }
      const forks = depth === 4 ? 2 : rnd() > 0.35 ? 2 : 3;
      for (let i = 0; i < forks; i += 1) {
        const spread = (i - (forks - 1) / 2) * (0.48 + rnd() * 0.26) + (rnd() - 0.5) * 0.16;
        branch(x2, y2, len * (0.68 + rnd() * 0.14), ang + spread, depth - 1, width * 0.68);
      }
    }
    branch(100, 195, 58, -Math.PI / 2 + (rnd() - 0.5) * 0.18, 4, 4.2);
    return `<svg class="amb3d__tree" viewBox="0 0 200 200" style="transform:scaleX(${flip})">${paths.join("")}${leaves.join("")}</svg>`;
  }

  const layer = document.createElement("div");
  layer.className = "amb3d";
  layer.setAttribute("aria-hidden", "true");

  const markup = (cfg) => {
    switch (cfg.kind) {
      case "tree":
        return buildTreeSvg(cfg.seed || 11, cfg.flip || 1);
      case "cube":
        return `<div class="amb3d__cube">
          <i class="amb3d__face amb3d__face--f"></i><i class="amb3d__face amb3d__face--b"></i>
          <i class="amb3d__face amb3d__face--r"></i><i class="amb3d__face amb3d__face--l"></i>
          <i class="amb3d__face amb3d__face--t"></i><i class="amb3d__face amb3d__face--d"></i>
        </div>`;
      case "gyro":
        return `<div class="amb3d__gyro">
          <i class="amb3d__ring"></i>
          <i class="amb3d__ring amb3d__ring--inner"></i>
          <i class="amb3d__core"></i>
        </div>`;
      case "crystal":
        return `<div class="amb3d__crystal">
          <i class="amb3d__facet amb3d__facet--a"></i>
          <i class="amb3d__facet amb3d__facet--b"></i>
          <i class="amb3d__facet amb3d__facet--c"></i>
        </div>`;
      case "cluster":
        return `<div class="amb3d__cluster">
          <i class="amb3d__vox amb3d__vox--1"></i>
          <i class="amb3d__vox amb3d__vox--2"></i>
          <i class="amb3d__vox amb3d__vox--3"></i>
        </div>`;
      default:
        return `<div class="amb3d__cross"></div>`;
    }
  };

  const nodes = ITEMS.map((cfg, idx) => {
    const el = document.createElement("div");
    el.className = `amb3d__item${cfg.hideSm ? " amb3d__item--hide-sm" : ""}`;
    el.style.setProperty("--x", cfg.x);
    el.style.setProperty("--y", cfg.y);
    el.style.setProperty("--size", `${cfg.size}px`);
    el.style.setProperty("--alpha", String(cfg.alpha));
    el.innerHTML = markup(cfg);

    const st = {
      el,
      inner: el.firstElementChild,
      speed: cfg.speed,
      scrollRot: cfg.scrollRot,
      phase: idx * 1.13,
      dx: 0,
      dy: 0,
      dragging: false,
      sx: 0,
      sy: 0,
      sdx: 0,
      sdy: 0,
    };

    el.addEventListener("pointerdown", (e) => {
      st.dragging = true;
      st.sx = e.clientX;
      st.sy = e.clientY;
      st.sdx = st.dx;
      st.sdy = st.dy;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (!st.dragging) return;
      st.dx = st.sdx + (e.clientX - st.sx);
      st.dy = st.sdy + (e.clientY - st.sy);
    });
    const endDrag = () => { st.dragging = false; };
    el.addEventListener("pointerup", endDrag);
    el.addEventListener("pointercancel", endDrag);

    layer.appendChild(el);
    return st;
  });

  document.body.appendChild(layer);

  let px = 0, py = 0, tx = 0, ty = 0;
  let scrollSmooth = window.scrollY || 0;

  window.addEventListener("pointermove", (e) => {
    tx = (e.clientX / Math.max(1, innerWidth) - 0.5) * 2;
    ty = (e.clientY / Math.max(1, innerHeight) - 0.5) * 2;
  }, { passive: true });

  const start = performance.now();
  const loop = (now) => {
    const t = (now - start) * 0.001;
    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    const rawSy = window.scrollY || 0;
    scrollSmooth += (rawSy - scrollSmooth) * 0.08;

    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const sp = scrollSmooth / maxScroll; // 0..1 across whole site

    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      const bobY = Math.sin(t * 0.85 + n.phase) * 14;
      const driftX = px * 24 * n.speed + Math.sin(sp * Math.PI * 2 + n.phase) * 18;
      const driftY = py * 18 * n.speed + Math.cos(sp * Math.PI * 2 + n.phase) * 24;
      const scale = 0.86 + Math.sin(sp * Math.PI * 3 + n.phase) * 0.16;

      n.el.style.transform = `translate3d(${(n.dx + driftX).toFixed(1)}px, ${(n.dy + driftY + bobY).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;

      const rx = (t * 20 * n.speed + scrollSmooth * 0.14 * n.scrollRot + py * 26).toFixed(1);
      const ry = (t * 28 * n.speed + scrollSmooth * 0.18 * n.scrollRot + px * 32).toFixed(1);
      const rz = (Math.sin(t * 0.5 + n.phase) * 16).toFixed(1);
      n.inner.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
