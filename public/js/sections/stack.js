/* Toolkit — an endless strip of tool cards. Each card is painted on a canvas like a photo of the
   tool's logo; hovering crunches it down into chunky pixel art on a vivid background (and back).
   The strip drifts on its own, speeds up with scroll and slows down while you hover it. */
(() => {
  const section = document.querySelector(".stack");
  const track = section?.querySelector(".stack__track");
  if (!section || !track) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const SPEED = 45;            // px / s
  const PIXEL = 11;            // pixel size (css px) when fully crunched
  const PIXEL_BG = "#3ed39a";  // site green backdrop in pixel mode

  /* ---------- logo painters: draw into a w×h box centred on (0,0), size s ---------- */
  const shield = (c, s, dark, light, label) => {
    c.beginPath();
    c.moveTo(-s * .5, -s * .55); c.lineTo(s * .5, -s * .55); c.lineTo(s * .41, s * .43); c.lineTo(0, s * .55);
    c.lineTo(-s * .41, s * .43); c.closePath();
    c.fillStyle = dark; c.fill();
    c.beginPath();
    c.moveTo(0, -s * .47); c.lineTo(s * .42, -s * .47); c.lineTo(s * .34, s * .37); c.lineTo(0, s * .47); c.closePath();
    c.fillStyle = light; c.fill();
    c.fillStyle = "#fff";
    c.font = `800 ${s * .52}px Inter, Arial, sans-serif`;
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillText(label, 0, s * .02);
  };
  const TOOLS = [
    { name: "TypeScript", tags: ["Full-Stack", "Core"], bg: ["#3178c6", "#163b66"], draw: (c, s) => {
      c.fillStyle = "#3178c6"; c.beginPath(); c.roundRect ? c.roundRect(-s*.42, -s*.42, s*.84, s*.84, s*.12) : c.rect(-s*.42, -s*.42, s*.84, s*.84); c.fill();
      c.fillStyle = "#fff"; c.font = `900 ${s * .42}px Inter, Arial, sans-serif`;
      c.textAlign = "right"; c.textBaseline = "bottom";
      c.fillText("TS", s*.34, s*.36);
    } },
    { name: "JavaScript", tags: ["Full-Stack", "Core"], bg: ["#f7df1e", "#a88f00"], pixelBg: "#111312", draw: (c, s) => {
      c.fillStyle = "#f7df1e"; c.beginPath(); c.roundRect ? c.roundRect(-s*.42, -s*.42, s*.84, s*.84, s*.1) : c.rect(-s*.42, -s*.42, s*.84, s*.84); c.fill();
      c.fillStyle = "#111312"; c.font = `900 ${s * .42}px Inter, Arial, sans-serif`;
      c.textAlign = "right"; c.textBaseline = "bottom";
      c.fillText("JS", s*.34, s*.36);
    } },
    { name: "Next.js", tags: ["Full-Stack", "Web"], bg: ["#2b2d30", "#0b0c0d"], draw: (c, s) => {
      c.fillStyle = "#fff"; c.font = `800 ${s * .27}px Inter, Arial, sans-serif`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("NEXT.JS", 0, 0);
    } },
    { name: "React", tags: ["Frontend", "UI"], bg: ["#1f4e5f", "#0b1f27"], draw: (c, s) => {
      c.strokeStyle = "#61dafb"; c.lineWidth = s * .045;
      for (let i = 0; i < 3; i++) {
        c.save(); c.rotate((i * Math.PI) / 3);
        c.beginPath(); c.ellipse(0, 0, s * .42, s * .16, 0, 0, Math.PI * 2); c.stroke();
        c.restore();
      }
      c.fillStyle = "#61dafb"; c.beginPath(); c.arc(0, 0, s * .08, 0, Math.PI * 2); c.fill();
    } },
    { name: "Node.js", tags: ["Backend", "JS / TS"], bg: ["#3c873a", "#173c16"], draw: (c, s) => {
      c.fillStyle = "#fff"; c.font = `800 ${s * .27}px Inter, Arial, sans-serif`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("NODE", 0, 0);
    } },
    { name: "Flutter", tags: ["Mobile", "Play Store"], bg: ["#54c5f8", "#01579b"], draw: (c, s) => {
      c.fillStyle = "#fff";
      c.beginPath(); c.moveTo(-s*.32, 0); c.lineTo(s*.12, -s*.44); c.lineTo(s*.36, -s*.44); c.lineTo(-s*.2, s*.12); c.closePath(); c.fill();
      c.fillStyle = "#b3e5fc";
      c.beginPath(); c.moveTo(-s*.12, s*.2); c.lineTo(s*.12, -s*.04); c.lineTo(s*.36, -s*.04); c.lineTo(s*.12, s*.2); c.lineTo(s*.36, s*.44); c.lineTo(s*.12, s*.44); c.closePath(); c.fill();
    } },
    { name: "GSAP", tags: ["Motion", "3D"], bg: ["#245a33", "#0b1f10"], pixelBg: "#111312", draw: (c, s) => {
      c.fillStyle = "#88ce02"; c.font = `900 ${s * .32}px Inter, Arial, sans-serif`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("GSAP", 0, 0);
    } },
    { name: "Three.js", tags: ["3D", "WebGL"], bg: ["#20262e", "#090b0e"], draw: (c, s) => {
      c.strokeStyle = "#fff"; c.lineWidth = s * .055; c.lineJoin = "round";
      c.beginPath(); c.moveTo(0, -s*.42); c.lineTo(s*.38, s*.32); c.lineTo(-s*.38, s*.32); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(0, -s*.08); c.lineTo(s*.18, s*.32); c.lineTo(-s*.18, s*.32); c.closePath(); c.stroke();
    } },
    { name: "WebGL", tags: ["3D", "Shaders"], bg: ["#990000", "#3a0404"], draw: (c, s) => {
      c.fillStyle = "#fff"; c.font = `800 ${s * .28}px monospace`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText("WebGL", 0, -s*.06);
      c.fillStyle = "#ffb4b4"; c.font = `600 ${s * .14}px monospace`;
      c.fillText("GLSL", 0, s*.2);
    } },
    { name: "Blender", tags: ["3D", "Sometimes"], bg: ["#e87d0d", "#5a2f04"], draw: (c, s) => {
      c.strokeStyle = "#fff"; c.lineWidth = s * .07;
      c.beginPath(); c.arc(s*.06, s*.06, s*.24, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(-s*.38, -s*.18); c.lineTo(s*.02, -s*.18); c.stroke();
      c.beginPath(); c.moveTo(-s*.32, s*.22); c.lineTo(-s*.12, -s*.02); c.stroke();
      c.fillStyle = "#265787"; c.beginPath(); c.arc(s*.06, s*.06, s*.1, 0, Math.PI * 2); c.fill();
    } },
    { name: "Supabase", tags: ["Backend", "Realtime"], bg: ["#3ecf8e", "#124d34"], draw: (c, s) => {
      c.fillStyle = "#fff";
      c.beginPath(); c.moveTo(s*.06, -s*.4); c.lineTo(-s*.3, s*.06); c.lineTo(s*.04, s*.06); c.lineTo(-s*.06, s*.4); c.lineTo(s*.3, -s*.06); c.lineTo(-s*.04, -s*.06); c.closePath(); c.fill();
    } },
    { name: "MongoDB", tags: ["Database", "NoSQL"], bg: ["#47a248", "#184719"], draw: (c, s) => {
      c.fillStyle = "#fff";
      c.beginPath(); c.moveTo(0, -s*.42); c.quadraticCurveTo(s*.32, 0, 0, s*.42); c.quadraticCurveTo(-s*.32, 0, 0, -s*.42); c.fill();
      c.fillStyle = "#47a248"; c.fillRect(-s*.02, -s*.24, s*.04, s*.54);
    } },
    { name: "Python", tags: ["Tools", "Least Used"], bg: ["#3b7cb8", "#1e3f66"], draw: (c, s) => {
      c.fillStyle = "#3776ab"; c.beginPath(); c.roundRect ? c.roundRect(-s*.42, -s*.42, s*.55, s*.55, s*.14) : c.rect(-s*.42, -s*.42, s*.55, s*.55); c.fill();
      c.fillStyle = "#ffd43b"; c.beginPath(); c.roundRect ? c.roundRect(-s*.13, -s*.13, s*.55, s*.55, s*.14) : c.rect(-s*.13, -s*.13, s*.55, s*.55); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(-s*.22, -s*.22, s*.06, 0, Math.PI*2); c.fill();
      c.fillStyle = "#111"; c.beginPath(); c.arc(s*.22, s*.22, s*.06, 0, Math.PI*2); c.fill();
    } },
  ];

  /* ---------- pixel stickers (two-tone bitmaps: # outline, o fill) ---------- */
  const STICKERS = [
    ["..##.##..", ".#oo#oo#.", "#ooooooo#", "#ooooooo#", ".#ooooo#.", "..#ooo#..", "...#o#...", "....#...."],
    ["....#....", "...#o#...", "####o####", "#ooooooo#", ".#ooooo#.", ".#oo#oo#.", "#oo#.#oo#", "##.....##"],
    ["....###", "...#oo#", "..#oo#.", ".#oooo#", "#####o#", "...#o#.", "..#o#..", ".##.#..", "#......"],
    ["#.......", "##......", "#o#.....", "#oo#....", "#ooo#...", "#oooo#..", "#oo####.", "#o#.....", "##......"],
    [".##...##.", "#o#...#o#", "#o#...#o#", "#o#####o#", "#ooooooo#", "#o#####o#", "#o#...#o#", "##.....##"],
  ];
  function stickerSvg(rows) {
    const h = rows.length, w = Math.max(...rows.map((r) => r.length));
    let rects = "";
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === "#") rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="currentColor"/>`;
      if (ch === "o") rects += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="var(--sticker-fill, #fff8f6)"/>`;
    }));
    return `<svg viewBox="-1 -1 ${w + 2} ${h + 2}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }

  /* ---------- build cards (two copies for a seamless loop) ---------- */
  const cards = [];
  for (let copy = 0; copy < 2; copy += 1) {
    TOOLS.forEach((tool, i) => {
      const li = document.createElement("li");
      li.className = "stack__card";
      if (copy) li.setAttribute("aria-hidden", "true");
      li.innerHTML = `
        <div class="stack__frame">
          <canvas></canvas>
          <div class="stack__tags">${tool.tags.map((t) => `<span>${t}</span>`).join("")}</div>
        </div>
        <p class="stack__name">${tool.name}</p>`;
      if (i % 2 === 1) {
        const st = document.createElement("div");
        st.className = "stack__sticker";
        const r = (i * 37 % 40) - 20;
        st.style.setProperty("--r", `${r}deg`);
        st.style.transform = `rotate(${r}deg)`;
        st.style.left = "-76px";
        st.style.top = `${i % 4 === 1 ? 18 : 52}%`;
        st.innerHTML = stickerSvg(STICKERS[(i >> 1) % STICKERS.length]);
        li.appendChild(st);
      }
      track.appendChild(li);
      cards.push({ el: li, tool, canvas: li.querySelector("canvas"), px: 0, tween: null });
    });
  }

  /* ---------- painting ---------- */
  // phones + the low tier (index.html): a lower resolution and no film grain
  const perf = window.__PERF || { level: 2, mobile: false };
  const light = perf.level === 0 || perf.mobile;
  const src = document.createElement("canvas");   // full-res art
  const tiny = document.createElement("canvas");  // down-sampled for pixel mode
  // both are read back (getImageData), so they're kept in CPU memory, where that's fast
  const sctx = src.getContext("2d", { willReadFrequently: true });
  const tctx = tiny.getContext("2d", { willReadFrequently: true });
  function paintArt(ctx, w, h, tool, flat) {
    if (flat) {
      ctx.fillStyle = tool.pixelBg || (document.documentElement.classList.contains("theme-red") ? "#ff5442" : PIXEL_BG);
      ctx.fillRect(0, 0, w, h);
    } else {
      // "photo": soft lit backdrop, vignette and grain
      const g = ctx.createRadialGradient(w * .4, h * .3, 0, w * .5, h * .5, h * .8);
      g.addColorStop(0, tool.bg[0]); g.addColorStop(1, tool.bg[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.save();
    ctx.translate(w / 2, h * .54);
    if (!flat) { ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = w * .06; ctx.shadowOffsetY = w * .03; }
    tool.draw(ctx, w * .52);
    ctx.restore();
    if (!flat) {
      const img = ctx.getImageData(0, 0, w, h), d = img.data;
      if (!light) for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }   // film grain (skipped on phones)
      ctx.putImageData(img, 0, 0);
      const v = ctx.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, h * .75);
      v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.35)");
      ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    }
  }

  function render(card) {
    const cv = card.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, light ? 1.25 : 2);
    const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d");
    const p = card.px;
    if (p <= 0.001) {
      // the photo version is painted once per tool and shared by both copies of its card
      const tool = card.tool;
      if (!tool.photo || tool.photo.width !== W || tool.photo.height !== H) {
        src.width = W; src.height = H;
        paintArt(sctx, W, H, tool, false);
        tool.photo = sctx.getImageData(0, 0, W, H);
      }
      ctx.putImageData(tool.photo, 0, 0);
      return;
    }
    // crunch: grow the pixel size, switch to the flat vivid backdrop halfway through
    const size = Math.max(1, Math.round(PIXEL * dpr * p));
    src.width = W; src.height = H;
    paintArt(sctx, W, H, card.tool, p > 0.45);
    const tw = Math.max(1, Math.ceil(W / size)), th = Math.max(1, Math.ceil(H / size));
    tiny.width = tw; tiny.height = th;
    const t = tctx;
    t.imageSmoothingEnabled = true;
    t.drawImage(src, 0, 0, tw, th);
    if (p > 0.45) {                            // posterise into a small palette, like pixel art
      const img = t.getImageData(0, 0, tw, th), d = img.data;
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k += 1) d[i + k] = Math.round(d[i + k] / 64) * 64;
      t.putImageData(img, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(tiny, 0, 0, tw * size, th * size);
  }

  function setPixel(card, target) {
    if (reduceMotion || !window.gsap) { card.px = target; render(card); return; }
    card.tween?.kill();
    // stepped easing so it crunches in chunky jumps rather than gliding
    card.tween = gsap.to(card, { px: target, duration: 0.45, ease: "steps(6)", onUpdate: () => render(card) });
  }

  // a short click as the pointer lands on a card (assets/Sound-Effect/skills.mp3), only when the visitor
  // entered "with sound" (window.__sound); a few copies take turns, so a quick sweep across cards clicks
  // on every one without cutting the last off
  const clicks = Array.from({ length: 4 }, () => { const a = new Audio("assets/Sound-Effect/skills.mp3"); a.preload = "auto"; a.volume = 0.5; return a; });
  let nextClick = 0;
  const playClick = () => {
    if (window.__sound !== true || document.hidden) return;
    const a = clicks[nextClick];
    nextClick = (nextClick + 1) % clicks.length;
    a.currentTime = 0;
    a.play().catch(() => {});
  };

  cards.forEach((card) => {
    card.el.addEventListener("pointerenter", () => { setPixel(card, 1); playClick(); });
    card.el.addEventListener("pointerleave", () => setPixel(card, 0));
  });

  // the strip's loop length = distance from a card to its copy (scrollWidth / 2 is off by half a flex
  // gap); measured when needed, not every frame
  let half = 0;

  // paint every card, handing the main thread back every ~8 ms; a newer repaint (resize) takes over
  const pause = () => (window.scheduler?.yield ? window.scheduler.yield() : new Promise((r) => setTimeout(r)));
  let job = 0;
  const renderAll = async () => {
    const mine = ++job;
    TOOLS.forEach((t) => { t.photo = null; });
    let at = performance.now();
    for (const c of cards) {
      if (mine !== job) return;
      render(c);
      if (performance.now() - at > 8) { await pause(); at = performance.now(); }
    }
    half = 0;                                  // (card positions may have moved: re-measure the loop)
  };
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(renderAll, 150); });
  // painted once the web fonts are in (the logos use them), not before and again after
  (document.fonts && document.fonts.status !== "loaded" ? document.fonts.ready : Promise.resolve()).then(renderAll);

  // data-pixel="n" pre-crunches the n-th card (static previews)
  if (section.dataset.pixel !== undefined) { const c = cards[+section.dataset.pixel]; if (c) { c.px = 1; render(c); } }

  /* ---------- horizontal scrollable + gentle endless drift ---------- */
  const rail = section.querySelector(".stack__rail");
  let x = 0, speedK = 1, lastY = window.scrollY, hover = false, dragging = false, startX = 0, startScroll = 0;

  if (rail) {
    rail.addEventListener("pointerenter", () => (hover = true));
    rail.addEventListener("pointerleave", () => { hover = false; dragging = false; rail.classList.remove("is-drag"); });
    rail.addEventListener("pointerdown", (e) => {
      dragging = true;
      startX = e.clientX;
      startScroll = rail.scrollLeft;
      rail.classList.add("is-drag");
    });
    rail.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      rail.scrollLeft = startScroll - (e.clientX - startX);
    });
    window.addEventListener("pointerup", () => { dragging = false; rail.classList.remove("is-drag"); });
    rail.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && e.shiftKey) {
        rail.scrollLeft += e.deltaY;
        e.preventDefault();
      } else if (Math.abs(e.deltaX) > 0) {
        rail.scrollLeft += e.deltaX;
      }
    }, { passive: false });
  }

  if (reduceMotion || !window.gsap) return;
  const tick = (time, dtMs) => {
    if (dragging) return;
    const dt = Math.min(dtMs, 50) / 1000;
    const v = (window.scrollY - lastY) / Math.max(dt, 0.001);
    lastY = window.scrollY;
    const target = (hover ? 0.15 : 1) + Math.min(Math.abs(v) / 300, 5);
    speedK += (target - speedK) * Math.min(1, dt * 4);
    x -= SPEED * speedK * dt * (v < -20 ? -1 : 1);     // scrolling up runs it backwards
    if (!half) half = cards[TOOLS.length].el.offsetLeft - cards[0].el.offsetLeft;
    if (!half) return;
    if (x <= -half) x += half;
    if (x > 0) x -= half;
    track.style.transform = `translate3d(${x}px, 0, 0)`;
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { lastY = window.scrollY; gsap.ticker.add(tick); }
    else gsap.ticker.remove(tick);
  }).observe(section);
})();
