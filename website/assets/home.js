// Homepage zoom panels. URL hash is the state: #music, #music/performance, ... ; empty = grid.
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const panels = new Map([...document.querySelectorAll(".zoom-panel")].map(p => [p.dataset.section, p]));
let current = null;     // open panel
let origin = null;      // element the panel zooms out of / back into
let pushed = false;     // did we push a history entry from the grid?

const cardFor = sec => document.querySelector(`.hs-card[data-section="${sec}"]`);

const main = document.querySelector(".site-main");
const EASE = "cubic-bezier(.7, 0, .2, 1)";
const OUT = "cubic-bezier(.2, .8, .2, 1)";
let homeAnim = null;    // the "camera push" on the homepage while a panel is open

function showSub(panel, sub) {
  if (sub) panel.dataset.sub = sub; else delete panel.dataset.sub;
  panel.querySelectorAll(".zp-group").forEach(g => g.classList.toggle("is-active", g.dataset.sub === sub));
  let title = panel.querySelector(".zp-crumb").textContent;
  panel.querySelectorAll(".zp-tab").forEach(t => {
    const on = t.dataset.sub === sub;
    t.classList.toggle("is-active", on);
    if (on) title = t.textContent;
  });
  panel.querySelector(".zp-heading").textContent = title;
}

const centre = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// the clicked subtitle flies up and becomes the panel's heading
function flyLabel(label, heading) {
  const text = label.firstChild;
  if (!text || text.nodeType !== 3) return;
  const range = document.createRange();
  range.selectNodeContents(text);
  const a = range.getClientRects()[0] || range.getBoundingClientRect();
  const b = heading.getBoundingClientRect();
  const cs = getComputedStyle(label);
  const ghost = document.createElement("div");
  ghost.className = "zp-ghost";
  ghost.textContent = text.textContent;
  Object.assign(ghost.style, {
    left: a.left + "px", top: a.top + "px",
    font: cs.font, letterSpacing: cs.letterSpacing, lineHeight: cs.lineHeight, color: cs.color,
  });
  document.body.append(ghost);
  const scale = parseFloat(getComputedStyle(heading).fontSize) / parseFloat(cs.fontSize);
  heading.style.visibility = "hidden";
  const g = ghost.getBoundingClientRect();
  const dy = (b.top - a.top) + (b.height - g.height * scale) / 2;   // line-heights differ
  ghost.animate(
    [{ transform: "none" }, { transform: `translate(${b.left - a.left}px, ${dy}px) scale(${scale})` }],
    { duration: 750, easing: EASE, fill: "forwards" }
  ).onfinish = () => { heading.style.visibility = ""; ghost.remove(); };
}

function open(sec, sub) {
  const panel = panels.get(sec);
  if (!panel) return close();
  showSub(panel, sub);
  if (current === panel) return;                      // switching tabs inside a panel
  const from = (origin && document.contains(origin) && !current) ? origin : cardFor(sec);
  if (current) { current.hidden = true; }             // panel -> panel: no animation
  const animate = !reduce && from && !firstRoute && !current;
  current = panel;
  origin = from;
  const fromRect = from ? from.getBoundingClientRect() : null;
  document.body.classList.add("zp-open");
  panel.hidden = false;
  panel.scrollTop = 0;
  if (animate) {
    const p = centre(fromRect);
    const inner = panel.querySelector(".zp-inner");
    const heading = panel.querySelector(".zp-heading");
    const label = from.querySelector?.(".hs-sub-label");
    if (label) flyLabel(label, heading);              // measure before anything moves

    const m = main.getBoundingClientRect();
    main.style.transformOrigin = `${p.x - m.left}px ${p.y - m.top}px`;
    homeAnim = main.animate(
      [{ transform: "none", opacity: 1, filter: "blur(0)" }, { transform: "scale(1.25)", opacity: 0, filter: "blur(10px)" }],
      { duration: 700, easing: EASE, fill: "forwards" }
    );
    const ir = inner.getBoundingClientRect();
    inner.style.transformOrigin = `${p.x - ir.left}px ${p.y - ir.top}px`;
    panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 180, easing: "ease", fill: "backwards" });
    inner.animate([{ transform: "scale(.8)" }, { transform: "none" }], { duration: 800, delay: 120, easing: OUT, fill: "backwards" });
    [...panel.querySelectorAll(".zp-bar, .project-row")].filter(el => el.offsetParent).forEach((el, i) =>
      el.animate([{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }],
                 { duration: 650, delay: 380 + i * 70, easing: OUT, fill: "backwards" }));
  } else if (!homeAnim) {
    homeAnim = main.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1, fill: "forwards" });
  }
  panel.querySelector(".zp-back").focus({ preventScroll: true });
}

function close() {
  const panel = current;
  if (!panel) return;
  current = null;
  const back = cardFor(panel.dataset.section);
  const finish = () => {
    panel.hidden = true;
    panel.getAnimations({ subtree: true }).forEach(a => a.cancel());
    homeAnim?.cancel(); homeAnim = null;
    document.body.classList.remove("zp-open");
    (origin && document.contains(origin) ? origin : back)?.focus({ preventScroll: true });
    origin = null;
  };
  if (reduce || !homeAnim || homeAnim.effect.getComputedTiming().duration === 1) return finish();
  const inner = panel.querySelector(".zp-inner");
  // ease-in: the panel stays solid while the homepage starts pulling back, so there is no blank frame
  panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 560, easing: "cubic-bezier(.55, 0, .8, .2)", fill: "forwards" });
  inner.animate([{ transform: "none" }, { transform: "scale(.88)" }], { duration: 520, easing: EASE, fill: "forwards" });
  homeAnim.reverse();                                   // the camera pulls back out
  let done = false;
  const end = () => { if (!done) { done = true; finish(); } };
  homeAnim.onfinish = end;
  setTimeout(end, 900);   // finish events can be skipped (tab hidden)
}

function route() {
  const [sec, sub] = decodeURIComponent(location.hash.slice(1)).split("/");
  if (sec) open(sec, sub); else close();
}

// grid -> panel
document.addEventListener("click", e => {
  const opener = e.target.closest("[data-open]");
  if (opener) {
    e.preventDefault();
    origin = opener.classList.contains("hs-cover") ? opener.parentElement : opener;
    pushed = true;
    location.hash = opener.dataset.open;
    return;
  }
  const navLink = e.target.closest('.home-nav[href^="#"]');
  if (navLink && !current) { origin = cardFor(navLink.hash.slice(1)); pushed = true; }
  const backLink = e.target.closest(".zp-back");
  if (backLink) {
    e.preventDefault();
    if (pushed) { pushed = false; history.back(); }
    else { history.pushState(null, "", location.pathname + location.search); route(); }
  }
});

// tabs inside a panel replace the entry so "back" always returns to the grid
document.addEventListener("click", e => {
  const tab = e.target.closest(".zp-tab, .zp-crumb");
  if (!tab) return;
  e.preventDefault();
  history.replaceState(null, "", tab.getAttribute("href"));
  route();
});

addEventListener("keydown", e => { if (e.key === "Escape" && current) current.querySelector(".zp-back").click(); });
addEventListener("hashchange", route);
addEventListener("popstate", route);
let firstRoute = true;   // a shared link like /#music/performance opens without the zoom
route();
firstRoute = false;

// photo preview follows the subtitle under the pointer
document.querySelectorAll(".hs-card").forEach(card => {
  const show = key => card.querySelectorAll(".hs-pv").forEach(pv => pv.classList.toggle("is-on", pv.dataset.pv === key));
  card.querySelectorAll("[data-pv]").forEach(el => {
    if (el.classList.contains("hs-pv")) return;
    el.addEventListener("mouseenter", () => show(el.dataset.pv));
    el.addEventListener("focus", () => show(el.dataset.pv));
    // Music Tech: the motivation paragraph shares the right side, so give it back when the pointer leaves a diagram
    if (el.classList.contains("hs-diagram")) {
      el.addEventListener("mouseleave", () => show(null));
      el.addEventListener("blur", () => show(null));
    }
  });
  card.addEventListener("mouseleave", () => show(null));
  card.addEventListener("focusout", e => { if (!card.contains(e.relatedTarget)) show(null); });
});

// Hover a quadrant (briefly) and it takes over the whole page; leave the area or press Esc to fold back.
(() => {
  const grid = document.querySelector(".home-sections");
  if (!grid) return;
  const canExpand = matchMedia("(hover: hover) and (min-width: 801px)");
  const cards = [...grid.querySelectorAll(".hs-card")];
  let intent = null, leaveT = null;

  const expand = card => {
    clearTimeout(leaveT);
    if (!canExpand.matches || card.classList.contains("is-expanded")) return;
    cards.forEach(c => c.querySelectorAll(".hs-pv").forEach(pv => pv.classList.remove("is-on")));
    cards.forEach(c => c.classList.toggle("is-expanded", c === card));
    grid.dataset.expanded = cards.indexOf(card);
  };
  const collapse = () => {
    clearTimeout(intent);
    if (document.body.classList.contains("zp-open")) return;   // a list panel is on top
    cards.forEach(c => c.classList.remove("is-expanded"));
    delete grid.dataset.expanded;
    cards.forEach(c => c.querySelectorAll(".hs-pv").forEach(pv => pv.classList.remove("is-on")));
  };

  cards.forEach(card => {
    card.addEventListener("mouseenter", () => { clearTimeout(intent); intent = setTimeout(() => expand(card), 160); });
    card.addEventListener("mouseleave", () => clearTimeout(intent));
    card.addEventListener("focusin", () => expand(card));
  });
  grid.addEventListener("mouseleave", () => { leaveT = setTimeout(collapse, 120); });
  // the section names in the top nav switch the expanded quadrant too
  document.querySelectorAll('.home-nav[href^="#"]').forEach(a => {
    const card = grid.querySelector(`.hs-card[data-section="${a.hash.slice(1)}"]`);
    if (card) a.addEventListener("mouseenter", () => { clearTimeout(intent); expand(card); });
  });
  grid.addEventListener("mouseenter", () => clearTimeout(leaveT));
  addEventListener("keydown", e => { if (e.key === "Escape" && !document.body.classList.contains("zp-open")) collapse(); });

  // after a list panel closes, fold back unless the pointer is still on the expanded quadrant
  new MutationObserver(() => {
    if (!document.body.classList.contains("zp-open") && !grid.matches(":hover")) collapse();
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();

// Leaving for a project page: zoom in on what was clicked, flood the screen with that page's
// background colour from the click point, then navigate, so the project page seems to grow out of it.
(() => {
  let leaving = null;

  const reset = () => {
    if (!leaving) return;
    leaving.overlay.remove();
    leaving.ghost?.remove();
    leaving.anims.forEach(a => a.cancel());
    leaving = null;
  };
  addEventListener("pageshow", e => { if (e.persisted) reset(); });   // back button from the project

  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="/projects/"]');
    if (!a || !a.closest(".home-sections, .zoom-panel")) return;
    if (reduce || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (leaving) return;
    const href = a.href;
    const r = a.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const anims = [];

    // 1. camera push on whatever is on screen
    const scene = document.querySelector(".zoom-panel:not([hidden]) .zp-inner") || main;
    const sr = scene.getBoundingClientRect();
    scene.style.transformOrigin = `${x - sr.left}px ${y - sr.top}px`;
    anims.push(scene.animate([{ transform: "none", filter: "blur(0)" }, { transform: "scale(1.3)", filter: "blur(8px)" }],
                             { duration: 800, easing: EASE, fill: "forwards" }));

    // 2. the page colour floods out of the click point
    const overlay = document.createElement("div");
    overlay.className = "leave-flood";
    overlay.style.background = "var(--bg)";              // every project page sits on the site background
    document.body.append(overlay);
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    anims.push(overlay.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }],
                               { duration: 750, delay: 120, easing: EASE, fill: "both" }));

    // 3. a communication diagram rides along, growing to the centre of the screen
    let ghost = null;
    const svg = a.querySelector("svg.dg");
    if (svg) {
      const s = svg.getBoundingClientRect();
      ghost = svg.cloneNode(true);
      ghost.classList.add("leave-ghost");
      Object.assign(ghost.style, { left: s.left + "px", top: s.top + "px", width: s.width + "px", height: s.height + "px",
                                   color: "" });
      document.body.append(ghost);
      const scale = Math.min(innerWidth * .6 / s.width, innerHeight * .4 / s.height);
      const dx = innerWidth / 2 - (s.left + s.width / 2), dy = innerHeight / 2 - (s.top + s.height / 2);
      anims.push(ghost.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: 1, offset: .75 },
                                { transform: `translate(${dx}px, ${dy}px) scale(${scale * 1.06})`, opacity: 0 }],
                               { duration: 1000, easing: EASE, fill: "forwards" }));
    }

    leaving = { overlay, ghost, anims };
    setTimeout(() => { location.href = href; }, svg ? 950 : 820);
  });
})();
