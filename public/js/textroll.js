/* Text roll on hover (after Skiper's "TextRoll") — on hovering a link or button, each letter slides up
   out of view while a copy of it rolls in from below, staggered from the middle of the word outward.
   Faster than the original: 0.22 s a letter, 16 ms apart.
   How: the label's text is split into letters once; each letter carries its own copy as a CSS ::after
   just below it (clipped), and CSS moves the letter up on the link's :hover / :focus-visible, which brings
   the copy into place (half the DOM of the old two-sets-of-letters build, same look); the original text stays for screen readers in a visually
   hidden span. Buttons built later (the reel's link, the autoplay card) are picked up as the pointer
   moves. Skipped with reduced motion. (Not used where a script rewrites the text — the Menu / Close
   label — or reads it back — the phone number.) */
(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const SEL = ".line-sidebar__text, .nav__quote, .nav__play > span, .nav__cta, .menu__social a, .menu__cta, .jungle__scroll, .lab__links a, .lab__card-link, .flex-carousel__link, .reel__all, .svc__go, .svc__faq-ask, .svc__cta a, .foot__mail, .foot__bar nav a, .foot__social a, .foot__top-link, .loader__go, .ap__end-actions > *";
  const STAGGER = 0.016;

  const letters = (text, cls) => {
    const span = document.createElement("span");
    span.className = cls;
    const chars = [...text];
    chars.forEach((ch, i) => {
      const l = document.createElement("span");
      l.textContent = ch === " " ? "\u00a0" : ch;
      l.dataset.ch = l.textContent;
      l.style.setProperty("--d", `${(STAGGER * Math.abs(i - (chars.length - 1) / 2)).toFixed(3)}s`);
      span.appendChild(l);
    });
    return span;
  };

  function split(el) {
    if (el.classList.contains("roll-done")) return;
    el.classList.add("roll-done");
    // every run of text inside it (also inside its inner spans) becomes a roll; icons stay as they are
    const runs = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.textContent.trim() && !n.parentElement.closest("svg, .roll")) runs.push(n);
    runs.forEach((n) => {
      const text = n.textContent.replace(/\s+/g, " ");
      const roll = document.createElement("span");
      roll.className = "roll";
      const sr = document.createElement("span");
      sr.className = "roll__sr";
      sr.textContent = text;
      // (the letters are only made the first time the link is hovered or focused: until then the
      // visible copy is one plain span, so the page doesn't carry hundreds of hidden letter spans)
      const a = document.createElement("span");
      a.className = "roll__a";
      a.textContent = text.replace(/ /g, "\u00a0");   // (no-break spaces, as the letters use: same width before and after)
      a.setAttribute("aria-hidden", "true");
      roll.append(sr, a);
      n.replaceWith(roll);
    });
    (el.closest("a, button") || el).classList.add("roll-host");
  }
  // first hover / focus: split its labels into letters, then arm the roll a frame later (so the
  // letters start from rest and the first roll animates like every later one)
  const arm = (host) => {
    if (!host || host.classList.contains("roll-arm") || host.dataset.rollArming) return;
    host.dataset.rollArming = "1";
    host.querySelectorAll(".roll__a:not(.is-split)").forEach((a) => {
      const l = letters(a.textContent, "roll__a is-split");
      l.setAttribute("aria-hidden", "true");
      a.replaceWith(l);
    });
    requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add("roll-arm")));
  };
  const near = (e) => arm(e.target.closest?.(".roll-host"));
  document.addEventListener("pointerover", near, { passive: true });
  document.addEventListener("focusin", near);
  // (never inside a roll already made: its own letter spans would match and split again, endlessly)
  const scan = () => document.querySelectorAll(SEL).forEach((el) => { if (!el.closest(".roll")) split(el); });
  scan();
  window.addEventListener("load", scan);
  // late-built buttons: looked for (at most twice a second) as the pointer moves
  let next = 0;
  document.addEventListener("pointerover", () => {
    const now = performance.now();
    if (now < next) return;
    next = now + 500;
    scan();
  }, { passive: true });
})();
