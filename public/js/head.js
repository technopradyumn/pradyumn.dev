/* About (04) — Pradyumn's custom 3D voxel bust sculpture with smooth scroll-reactive
   scale/float and subtle 3D pointer tilt (zero heavy WebGL cube overhead). */
(() => {
  const section = document.querySelector(".me");
  const stage = section?.querySelector(".me__stage");
  const img = section?.querySelector(".me__voxel");
  if (!section || !stage || !img) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frame = section.querySelector(".me__frame");

  // Scroll-driven gentle zoom + frame expansion (replaces heavy WebGL loop)
  if (window.gsap && window.ScrollTrigger && !reduceMotion) {
    gsap.fromTo(
      stage,
      { scale: 0.9, y: 24 },
      {
        scale: 1.05,
        y: -18,
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      }
    );
    if (frame) {
      gsap.fromTo(
        frame,
        { scale: 0.94, opacity: 0.65 },
        {
          scale: 1.04,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    }
  }

  if (reduceMotion) return;

  // Smooth damped 3D tilt following pointer + gentle idle float
  let tx = 0, ty = 0, cx = 0, cy = 0;
  let rafId = 0, active = false, start = performance.now();

  const tick = (now) => {
    const t = (now - start) * 0.001;
    cx += (tx - cx) * 0.08;
    cy += (ty - cy) * 0.08;
    const floatY = Math.sin(t * 1.4) * 7;
    const rotY = cx * 12;
    const rotX = -cy * 8;
    img.style.transform = `perspective(1000px) translate3d(0, ${floatY.toFixed(2)}px, 0) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
    if (active) rafId = requestAnimationFrame(tick);
  };

  section.addEventListener("pointermove", (e) => {
    const r = section.getBoundingClientRect();
    tx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    ty = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
  }, { passive: true });

  section.addEventListener("pointerleave", () => {
    tx = 0;
    ty = 0;
  }, { passive: true });

  const io = new IntersectionObserver((entries) => {
    const vis = entries.some((e) => e.isIntersecting);
    if (vis && !active) {
      active = true;
      rafId = requestAnimationFrame(tick);
    } else if (!vis && active) {
      active = false;
      cancelAnimationFrame(rafId);
    }
  }, { threshold: 0.05 });
  io.observe(section);
})();
