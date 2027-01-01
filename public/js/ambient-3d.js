/* Interactive ambient 3D movable items in empty spaces — draggable mint cubes,
   orbital rings, and glass crystals that drift gently with pointer parallax & scroll. */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const ITEMS = [
    { kind: "cube", x: "6%", y: "26%", size: 42, speed: 0.7, hideSm: false, alpha: 0.78 },
    { kind: "ring", x: "86%", y: "22%", size: 84, speed: -0.5, hideSm: false, alpha: 0.65 },
    { kind: "diamond", x: "11%", y: "74%", size: 28, speed: 0.9, hideSm: false, alpha: 0.75 },
    { kind: "cube", x: "89%", y: "68%", size: 36, speed: -0.8, hideSm: true, alpha: 0.72 },
    { kind: "ring", x: "4%", y: "54%", size: 54, speed: 0.4, hideSm: true, alpha: 0.52 },
    { kind: "diamond", x: "82%", y: "44%", size: 22, speed: 1.1, hideSm: true, alpha: 0.68 },
  ];

  const layer = document.createElement("div");
  layer.className = "amb3d";
  layer.setAttribute("aria-hidden", "true");

  const nodes = ITEMS.map((cfg, idx) => {
    const el = document.createElement("div");
    el.className = `amb3d__item${cfg.hideSm ? " amb3d__item--hide-sm" : ""}`;
    el.style.setProperty("--x", cfg.x);
    el.style.setProperty("--y", cfg.y);
    el.style.setProperty("--size", `${cfg.size}px`);
    el.style.setProperty("--alpha", String(cfg.alpha));

    if (cfg.kind === "cube") {
      el.innerHTML = `<div class="amb3d__cube">
        <i class="amb3d__face amb3d__face--f"></i><i class="amb3d__face amb3d__face--b"></i>
        <i class="amb3d__face amb3d__face--r"></i><i class="amb3d__face amb3d__face--l"></i>
        <i class="amb3d__face amb3d__face--t"></i><i class="amb3d__face amb3d__face--d"></i>
      </div>`;
    } else if (cfg.kind === "ring") {
      el.innerHTML = `<div class="amb3d__ring"></div>`;
    } else {
      el.innerHTML = `<div class="amb3d__diamond"></div>`;
    }

    const st = {
      el,
      inner: el.firstElementChild,
      speed: cfg.speed,
      phase: idx * 1.37,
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
  window.addEventListener("pointermove", (e) => {
    tx = (e.clientX / Math.max(1, innerWidth) - 0.5) * 2;
    ty = (e.clientY / Math.max(1, innerHeight) - 0.5) * 2;
  }, { passive: true });

  const start = performance.now();
  const loop = (now) => {
    const t = (now - start) * 0.001;
    px += (tx - px) * 0.05;
    py += (ty - py) * 0.05;
    const sy = window.scrollY || 0;

    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      const bobY = Math.sin(t * 0.9 + n.phase) * 14;
      const driftX = px * 22 * n.speed;
      const driftY = py * 18 * n.speed - (sy * 0.06 * n.speed) % 180;
      n.el.style.transform = `translate3d(${(n.dx + driftX).toFixed(1)}px, ${(n.dy + driftY + bobY).toFixed(1)}px, 0)`;
      const rx = (t * 22 * n.speed + py * 28).toFixed(1);
      const ry = (t * 30 * n.speed + px * 34).toFixed(1);
      n.inner.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
})();
