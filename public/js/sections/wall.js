/* Proof wall (About section) — columns of real, checkable things that scroll around the 3D head at
   different speeds and in alternating directions, like a sponsor wall: live projects (click to
   open the site), the tools used, and a few plain promises. On narrow screens it becomes a slow
   marquee strip. Edit the three lists below; add real client names / testimonials here when you
   have them. */
(() => {
  const section = document.querySelector(".me");
  const wall = section?.querySelector(".me__wall");
  const strip = section?.querySelector(".me__strip");
  if (!section || !wall) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- content ---------- */
  const PROJECTS = [   // Pradyumn's real apps, clients & projects (Bloomi, CopyClip, KalaFrame Studio, Adisakti Roadlines, Lume, Resume IQ...)
    { name: "★ Bloomi (Play Store)", url: "https://play.google.com/store/apps/details?id=com.bloomi.app.bloomi", img: "assets/work/bloomi.webp" },
    { name: "Lume Backend", url: "projects/lume-video-backend", img: "assets/work/lume-video-backend.webp" },
    { name: "Resume IQ", url: "projects/resume-iq", img: "assets/work/resume-iq.webp" },
    { name: "★ CopyClip (Play Store)", url: "https://play.google.com/store/apps/details?id=com.technopradyumn.copyclip", img: "assets/work/copyclip.webp" },
    { name: "KalaFrame Studio", url: "https://kalaframestudio.vercel.app", img: "assets/work/kalaframe-studio.webp" },
    { name: "Adisakti Roadlines", url: "https://adisaktiroadlines.vercel.app", img: "assets/work/adisakti-roadlines.webp" },
    { name: "Bloomi Workouts", url: "projects/bloomi", img: "assets/work/bloomi.webp" },
    { name: "KalaFrame 3D", url: "https://kalaframestudio.vercel.app", img: "assets/work/kalaframe-studio.webp" },
    { name: "Adisakti Logistics", url: "https://adisaktiroadlines.vercel.app", img: "assets/work/adisakti-roadlines.webp" },
    { name: "SnapyFile (50+ Tools)", url: "https://snapyfile.netlify.app/", img: "assets/work/snapyfile.webp" },
    { name: "Pradyumn.dev", url: "https://technopradyumn.vercel.app", img: "assets/work/bloomi.webp" },
  ];
  const TOOLS = [
    ["TypeScript", "box"], ["JavaScript", "serif"], ["Next.js", "mono"], ["React", "sans"], ["Flutter", "box"],
    ["Three.js", "sans"], ["GSAP", "mono"], ["WebGL", "serif"], ["Blender", "ital"],
  ];
  // plain statements about how Pradyumn works
  const NOTES = [
    "Anthropic certified AI Engineer",
    "B.Tech CSE · CEC Mohali (7.58 CGPA)",
    "Mobile App Developer at AiToXr",
    "CopyClip shipped to Google Play Store",
    "~60% lower perceived AI latency",
    "Systems built for real production",
  ];

  /* ---------- items ---------- */
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const proj = (p) => `<li class="me__item"><a class="me__proj" href="${p.url}" target="_blank" rel="noopener"><img src="${p.img}" alt="" width="960" height="480" loading="lazy" decoding="async" /><b>${esc(p.name)}</b><span>Live site</span></a></li>`;
  const tool = ([n, k]) => `<li class="me__item"><span class="me__mark me__mark--${k}">${esc(n)}</span></li>`;
  const note = (t) => `<li class="me__item"><p class="me__note">${esc(t)}</p></li>`;

  // spread the three kinds across four columns so each column mixes them
  const COLS = [
    [proj(PROJECTS[0]), tool(TOOLS[0]), proj(PROJECTS[7]), note(NOTES[0]), tool(TOOLS[4]), proj(PROJECTS[4]), tool(TOOLS[7])],
    [tool(TOOLS[2]), note(NOTES[1]), proj(PROJECTS[1]), tool(TOOLS[5]), proj(PROJECTS[5]), tool(TOOLS[8]), proj(PROJECTS[8])],
    [note(NOTES[2]), tool(TOOLS[3]), proj(PROJECTS[3]), tool(TOOLS[1]), note(NOTES[5]), proj(PROJECTS[9]), tool(TOOLS[6])],
    [tool(TOOLS[1]), proj(PROJECTS[2]), note(NOTES[3]), proj(PROJECTS[10]), tool(TOOLS[4]), proj(PROJECTS[6]), note(NOTES[4])],
  ];
  const SPEED = [0.85, 1.3, 1.05, 0.7];       // relative speeds
  const DIR = [1, -1, -1, 1];                 // 1 = moves up, -1 = moves down
  const IDLE = 9;                             // px / s of slow drift when you're not scrolling
  const TRAVEL = 1500;                        // px a column moves over the whole section's scroll

  wall.innerHTML = COLS.map((items) => `<div class="me__col"><ul class="me__list">${items.join("")}${items.join("")}</ul></div>`).join("");
  // the second copy of each list only exists for the seamless loop: hide it from screen readers / Tab
  wall.querySelectorAll(".me__list").forEach((list) => {
    const items = [...list.children];
    items.slice(items.length / 2).forEach((li) => {
      li.setAttribute("aria-hidden", "true");
      li.querySelectorAll("a").forEach((a) => a.setAttribute("tabindex", "-1"));
    });
  });
  const cols = [...wall.querySelectorAll(".me__col")].map((el, i) => ({ el, list: el.firstElementChild, speed: SPEED[i], dir: DIR[i], h: 0, vis: false }));

  // narrow screens: a marquee strip of the same things
  if (strip) {
    const chips = [
      ...PROJECTS.map((p) => `<span class="is-proj">${esc(p.name)} ↗</span>`),
      ...TOOLS.map(([n]) => `<span>${esc(n)}</span>`),
      ...NOTES.map((n) => `<span>${esc(n)}</span>`),
    ].join("");
    strip.innerHTML = `<div class="me__strip-track">${chips}${chips}</div>`;
  }

  /* ---------- motion ---------- */
  const measure = () => cols.forEach((c) => { c.vis = c.el.offsetParent !== null; c.h = c.vis ? c.list.scrollHeight / 2 : 0; });
  measure();
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  wall.addEventListener("load", measure, true);               // thumbnails finishing (heights are fixed by aspect-ratio, but be safe)

  const progress = () => {
    const span = section.offsetHeight - window.innerHeight;
    return span > 0 ? Math.min(1, Math.max(0, -section.getBoundingClientRect().top / span)) : 0;
  };
  const place = (time) => {
    const p = section.dataset.progress !== undefined ? +section.dataset.progress : progress();
    cols.forEach((c) => {
      if (!c.vis || !c.h) return;
      const drift = reduceMotion || (window.__PERF?.level ?? 2) < 2 ? 0 : time * IDLE * c.speed;
      const o = (((drift + p * TRAVEL * c.speed) % c.h) + c.h) % c.h;
      c.list.style.transform = `translate3d(0, ${c.dir > 0 ? -o : o - c.h}px, 0)`;
    });
  };

  place(0);
  section.__wall = { place };                     // (lets tests step the wall without waiting for animation frames)
  if (reduceMotion) return;
  let raf = 0;
  const loop = (t) => { place(t / 1000); raf = requestAnimationFrame(loop); };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !raf) { measure(); raf = requestAnimationFrame(loop); }
    else if (!e.isIntersecting && raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(section);
})();
