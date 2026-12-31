/* LineSidebar — a port of React Bits' <LineSidebar /> to plain JS (no React).
   The markup lives in the HTML (a .line-sidebar nav whose .line-sidebar__item rows hold real links);
   this script adds the proximity effect: as the pointer nears an item it slides right and shifts toward
   the accent colour, and its marker line grows. One rAF loop eases every item's --effect (0–1) with
   frame-rate independent smoothing, so colour, shift and scale all move together.
   Settings come from data- attributes on the nav: data-proximity (px), data-falloff
   (linear | smooth | sharp), data-smoothing (ms). The active item is set with
   nav.__lineSidebar.setActive(index) (script.js does that as you scroll). */
(() => {
  const FALLOFF = {
    linear: (p) => p,
    smooth: (p) => p * p * (3 - 2 * p),
    sharp: (p) => p * p * p,
  };

  function init(nav) {
    const list = nav.querySelector(".line-sidebar__list");
    const items = [...list.querySelectorAll(".line-sidebar__item")];
    if (!items.length) return;
    const radius = +(nav.dataset.proximity || 100);
    const ease = FALLOFF[nav.dataset.falloff] || FALLOFF.smooth;
    const smoothing = Math.max(+(nav.dataset.smoothing || 100), 1) / 1000;

    const targets = items.map(() => 0);
    const current = items.map(() => 0);
    const linkOf = (i) => items[i]?.querySelector("a");
    let active = items.findIndex((li) => li.querySelector("a")?.hasAttribute("aria-current"));
    let focused = -1, raf = 0, last = 0;

    const frame = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const k = 1 - Math.exp(-dt / smoothing);
      let moving = false;
      items.forEach((el, i) => {
        const target = Math.max(targets[i], i === active || i === focused ? 1 : 0);
        const next = current[i] + (target - current[i]) * k;
        const settled = Math.abs(target - next) < 0.0015;
        current[i] = settled ? target : next;
        el.style.setProperty("--effect", current[i].toFixed(4));
        if (!settled) moving = true;
      });
      raf = moving ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    list.addEventListener("pointermove", (e) => {
      const y = e.clientY - list.getBoundingClientRect().top;
      items.forEach((el, i) => {
        const center = el.offsetTop + el.offsetHeight / 2;   // (the list is position: relative)
        targets[i] = ease(Math.max(0, 1 - Math.abs(y - center) / radius));
      });
      kick();
    });
    list.addEventListener("pointerleave", () => { targets.fill(0); kick(); });

    // keyboard: the focused link lights up like a hovered one
    items.forEach((el, i) => {
      el.addEventListener("focusin", () => { focused = i; kick(); });
      el.addEventListener("focusout", () => { if (focused === i) focused = -1; kick(); });
    });

    const setActive = (i) => {
      if (i === active) return;
      linkOf(active)?.removeAttribute("aria-current");
      active = i;
      linkOf(i)?.setAttribute("aria-current", "location");
      kick();
    };
    items.forEach((el, i) => el.addEventListener("click", () => setActive(i)));

    nav.__lineSidebar = { setActive, items };
    kick();
  }

  document.querySelectorAll(".line-sidebar").forEach(init);
})();
