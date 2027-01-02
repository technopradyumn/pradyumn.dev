/* 10 Credentials — True 3D Orbital Monolith Vault
   Double-sided beveled 3D cards orbiting on a tilted cylinder with momentum drag,
   pointer camera tilt, depth lighting, holographic glare, and click-to-focus. */
(() => {
  const section = document.querySelector(".creds");
  if (!section) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stage = section.querySelector(".creds__stage");
  const camera = section.querySelector(".creds__camera");
  const carousel = section.querySelector(".creds__carousel");
  const cards = [...section.querySelectorAll(".cred3d")];
  const dots = [...section.querySelectorAll(".creds__dot")];
  const prevBtn = section.querySelector(".creds__nav--prev");
  const nextBtn = section.querySelector(".creds__nav--next");

  if (!stage || !camera || !carousel || !cards.length || reduce) return;

  const N = cards.length;
  const STEP = 360 / N;

  let angle = 0;          // current orbital rotation in degrees
  let targetAngle = null; // when snapping to a clicked card / dot
  let velocity = 0;       // inertial spin velocity (deg/frame)
  let dragging = false;
  let moved = false;
  let startX = 0;
  let lastX = 0;
  let lastT = 0;
  let hovering = false;
  let activeIdx = 0;
  let pointerX = 0;       // normalized -1..1 for camera tilt
  let pointerY = 0;
  let tiltX = -6;
  let tiltY = 0;
  let radius = 440;
  let visible = false;
  let rafId = 0;

  function readRadius() {
    const raw = parseFloat(getComputedStyle(section).getPropertyValue("--creds-r"));
    radius = Number.isFinite(raw) && raw > 120 ? raw : 440;
  }

  function norm360(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function shortestDelta(from, to) {
    let d = ((to - from + 540) % 360) - 180;
    if (d < -180) d += 360;
    return d;
  }

  function focusCard(idx) {
    const i = ((idx % N) + N) % N;
    const goal = -i * STEP;
    targetAngle = angle + shortestDelta(angle, goal);
    velocity = 0;
    setActive(i);
  }

  function setActive(idx) {
    if (idx === activeIdx && cards[idx]?.classList.contains("is-front")) return;
    activeIdx = idx;
    cards.forEach((c, i) => c.classList.toggle("is-front", i === idx));
    dots.forEach((d, i) => {
      d.classList.toggle("is-active", i === idx);
      d.setAttribute("aria-selected", i === idx ? "true" : "false");
    });
  }

  function layoutCards() {
    let bestIdx = 0;
    let bestCos = -2;

    for (let i = 0; i < N; i++) {
      const deg = i * STEP + angle;
      const rad = (deg * Math.PI) / 180;
      const cos = Math.cos(rad); // +1 front, -1 back
      const sin = Math.sin(rad);

      const x = sin * radius;
      const z = cos * radius;
      const yBob = Math.sin(rad * 2 + performance.now() * 0.0007 + i) * 7;

      // Depth cues: crisp & full-scale in front, softly dimmed & scaled behind
      const depth = (cos + 1) * 0.5; // 0 (back) .. 1 (front)
      const scale = 0.72 + depth * 0.32;
      const opacity = 0.24 + depth * 0.76;
      const zIndex = Math.round(depth * 100);

      const card = cards[i];
      card.style.transform = `translate3d(${x.toFixed(1)}px, ${yBob.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${deg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      card.style.opacity = opacity.toFixed(3);
      card.style.zIndex = String(zIndex);

      if (cos > bestCos) {
        bestCos = cos;
        bestIdx = i;
      }
    }

    if (bestIdx !== activeIdx) setActive(bestIdx);
    section.style.setProperty("--ring-spin", `${(angle * 0.65).toFixed(2)}deg`);
  }

  function tick() {
    if (!visible) {
      rafId = 0;
      return;
    }

    if (!dragging) {
      if (targetAngle !== null) {
        const d = targetAngle - angle;
        angle += d * 0.095;
        if (Math.abs(d) < 0.08) {
          angle = targetAngle;
          targetAngle = null;
        }
      } else if (Math.abs(velocity) > 0.02) {
        angle += velocity;
        velocity *= 0.94;
      } else if (!hovering) {
        angle -= 0.14; // calm continuous 3D orbit
      }
    }

    // Smooth camera parallax tilt
    const wantTiltX = -5.5 + pointerY * -5.5;
    const wantTiltY = pointerX * 8.5;
    tiltX += (wantTiltX - tiltX) * 0.08;
    tiltY += (wantTiltY - tiltY) * 0.08;
    camera.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
    camera.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);

    layoutCards();
    rafId = requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (visible && !rafId) rafId = requestAnimationFrame(tick);
  }

  /* ---------- Pointer Drag with Momentum ---------- */
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a")) return; // let direct verify/open links click cleanly
    dragging = true;
    moved = false;
    targetAngle = null;
    velocity = 0;
    startX = lastX = e.clientX;
    lastT = performance.now();
    section.classList.add("is-dragging");
  });

  window.addEventListener("pointermove", (e) => {
    const rect = section.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerX = Math.max(-1, Math.min(1, pointerX));
      pointerY = Math.max(-1, Math.min(1, pointerY));
    }

    if (!dragging) return;
    const dx = e.clientX - lastX;
    const now = performance.now();
    const dt = Math.max(8, now - lastT);
    if (Math.abs(e.clientX - startX) > 6) moved = true;
    angle += dx * 0.28;
    velocity = (dx / dt) * 4.2;
    lastX = e.clientX;
    lastT = now;
  });

  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    section.classList.remove("is-dragging");
  });

  /* ---------- Card hover holographic glare & click-to-focus ---------- */
  cards.forEach((card, idx) => {
    card.addEventListener("pointerenter", () => {
      hovering = true;
    });
    card.addEventListener("pointerleave", () => {
      hovering = false;
    });
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const mx = ((e.clientX - r.left) / r.width) * 100;
      const my = ((e.clientY - r.top) / r.height) * 100;
      card.style.setProperty("--mx", `${mx.toFixed(1)}%`);
      card.style.setProperty("--my", `${my.toFixed(1)}%`);
    });
    card.addEventListener("click", (e) => {
      if (moved) {
        e.preventDefault();
        return;
      }
      if (e.target.closest("a")) return;
      focusCard(idx);
    });
  });

  /* ---------- Controls: Prev / Next / Dots / Keyboard ---------- */
  prevBtn?.addEventListener("click", () => focusCard(activeIdx - 1));
  nextBtn?.addEventListener("click", () => focusCard(activeIdx + 1));
  dots.forEach((dot, idx) => {
    dot.addEventListener("click", () => focusCard(idx));
  });

  section.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusCard(activeIdx - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      focusCard(activeIdx + 1);
    }
  });

  /* ---------- Only run RAF while section is in/near viewport ---------- */
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((en) => en.isIntersecting);
      ensureRunning();
    },
    { rootMargin: "200px 0px" }
  );
  io.observe(section);

  window.addEventListener("resize", () => {
    readRadius();
    layoutCards();
  });

  readRadius();
  setActive(0);
  layoutCards();
})();
