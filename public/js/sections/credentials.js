/* 10 Credentials — Scroll-Pinned 3D Orbital Monolith Vault
   Scrolling rotates cleanly through all 8 cards (01 -> 08) before releasing to the footer.
   Every card is fully clickable to open its real verified resume link in a new tab. */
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
  const MAX_SCROLL_ANGLE = -(N - 1) * STEP; // 0 (card 01) -> -315deg (card 08)

  let scrollAngle = 0;    // driven by page scroll through .creds runway
  let targetScrollAngle = 0;
  let dragOffset = 0;     // user drag override offset
  let velocity = 0;
  let dragging = false;
  let moved = false;
  let startX = 0;
  let lastX = 0;
  let lastT = 0;
  let activeIdx = 0;
  let pointerX = 0;
  let pointerY = 0;
  let tiltX = -5;
  let tiltY = 0;
  let radius = 415;
  let visible = false;
  let rafId = 0;

  function readRadius() {
    const raw = parseFloat(getComputedStyle(section).getPropertyValue("--creds-r"));
    radius = Number.isFinite(raw) && raw > 120 ? raw : 415;
  }

  function updateScrollProgress() {
    const rect = section.getBoundingClientRect();
    const travel = Math.max(1, section.offsetHeight - window.innerHeight);
    const scrolled = Math.min(travel, Math.max(0, -rect.top));
    const progress = scrolled / travel;
    targetScrollAngle = progress * MAX_SCROLL_ANGLE;
  }

  function scrollToCard(idx) {
    const i = Math.max(0, Math.min(N - 1, idx));
    const travel = Math.max(1, section.offsetHeight - window.innerHeight);
    const top = window.scrollY + section.getBoundingClientRect().top + (i / (N - 1)) * travel;
    dragOffset = 0;
    velocity = 0;
    window.scrollTo({ top, behavior: "smooth" });
  }

  function setActive(idx) {
    activeIdx = idx;
    cards.forEach((c, i) => c.classList.toggle("is-front", i === idx));
    dots.forEach((d, i) => {
      d.classList.toggle("is-active", i === idx);
      d.setAttribute("aria-selected", i === idx ? "true" : "false");
    });
  }

  function layoutCards(currentAngle) {
    let bestIdx = 0;
    let bestCos = -2;

    for (let i = 0; i < N; i++) {
      const deg = i * STEP + currentAngle;
      const rad = (deg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const x = sin * radius;
      const z = cos * radius;
      const yBob = Math.sin(rad * 2 + performance.now() * 0.0007 + i) * 5;

      const depth = (cos + 1) * 0.5;
      const scale = 0.72 + depth * 0.28; // capped at 1.0 so card never drops into bottom dock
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
    section.style.setProperty("--ring-spin", `${(currentAngle * 0.65).toFixed(2)}deg`);
  }

  function tick() {
    if (!visible) {
      rafId = 0;
      return;
    }

    updateScrollProgress();
    scrollAngle += (targetScrollAngle - scrollAngle) * 0.14;

    if (!dragging && Math.abs(velocity) > 0.02) {
      dragOffset += velocity;
      velocity *= 0.92;
    }

    const wantTiltX = -4.5 + pointerY * -4;
    const wantTiltY = pointerX * 7;
    tiltX += (wantTiltX - tiltX) * 0.08;
    tiltY += (wantTiltY - tiltY) * 0.08;
    camera.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
    camera.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);

    layoutCards(scrollAngle + dragOffset);
    rafId = requestAnimationFrame(tick);
  }

  function ensureRunning() {
    if (visible && !rafId) rafId = requestAnimationFrame(tick);
  }

  /* ---------- Drag with momentum (does not block clicks on cards or links!) ---------- */
  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("a")) return;
    dragging = true;
    moved = false;
    velocity = 0;
    startX = lastX = e.clientX;
    lastT = performance.now();
    section.classList.add("is-dragging");
  });

  window.addEventListener("pointermove", (e) => {
    const pin = section.querySelector(".creds__pin");
    const rect = (pin || section).getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
      pointerY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    }

    if (!dragging) return;
    const dx = e.clientX - lastX;
    const now = performance.now();
    const dt = Math.max(8, now - lastT);
    if (Math.abs(e.clientX - startX) > 10) moved = true;
    dragOffset += dx * 0.25;
    velocity = (dx / dt) * 3.8;
    lastX = e.clientX;
    lastT = now;
  });

  window.addEventListener("pointerup", () => {
    if (!dragging) return;
    dragging = false;
    section.classList.remove("is-dragging");
  });

  /* ---------- Every card is 100% clickable to open its real link ---------- */
  cards.forEach((card) => {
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
      if (e.target.closest("a")) return; // let native <a> handle itself
      const link = card.querySelector("a.cred3d__link");
      const href = link?.getAttribute("href");
      if (href) {
        window.open(href, "_blank", "noopener,noreferrer");
      }
    });
  });

  /* ---------- Bottom dock controls & keyboard arrows ---------- */
  prevBtn?.addEventListener("click", () => scrollToCard(activeIdx - 1));
  nextBtn?.addEventListener("click", () => scrollToCard(activeIdx + 1));
  dots.forEach((dot, idx) => dot.addEventListener("click", () => scrollToCard(idx)));

  section.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollToCard(activeIdx - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollToCard(activeIdx + 1);
    }
  });

  /* ---------- Only run RAF when section is near/in viewport ---------- */
  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((en) => en.isIntersecting);
      ensureRunning();
    },
    { rootMargin: "250px 0px" }
  );
  io.observe(section);

  window.addEventListener("resize", () => {
    readRadius();
    updateScrollProgress();
    layoutCards(scrollAngle + dragOffset);
  });

  readRadius();
  updateScrollProgress();
  scrollAngle = targetScrollAngle;
  setActive(0);
  layoutCards(scrollAngle);
})();
