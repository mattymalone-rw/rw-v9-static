/* Sandbox-only refresh behavior (carried from Folio VIII v08 spec). Not for production. */
if ("scrollRestoration" in history) { history.scrollRestoration = "manual"; }
window.addEventListener("pageshow", event => {
  const navigation = performance.getEntriesByType("navigation")[0];
  if (event.persisted || navigation?.type === "reload" || navigation?.type === "navigate") {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
});

async function validateReliefWaterFonts() {
  const required = ['400 32px "Rooney"', '400 16px "Avenir Next Thai New"', 'italic 400 16px "Avenir Next Thai New"'];
  const results = await Promise.all(required.map(async font => {
    try {
      const faces = await document.fonts.load(font);
      return { font, loaded: faces.length > 0 && faces.every(face => face.status === "loaded") };
    } catch { return { font, loaded: false }; }
  }));
  const ready = results.every(r => r.loaded);
  /* Review build: Rooney is a Typekit hotlink and Avenir Next comes from the system, so a pass here is not a licensed self-hosted asset. */
  document.documentElement.dataset.rwFonts = ready ? "provisional-loaded" : "missing";
  console.table(results);
  if (!ready) console.warn("PROVISIONAL TYPOGRAPHY: Required licensed Relief Water webfonts are not yet available.");
  return ready;
}
validateReliefWaterFonts();

/* Quiet Stream cue: P3L adds .is-streaming after 1400ms on landing. */
const cue = document.querySelector("[data-scroll-cue]");
setTimeout(() => cue.classList.add("is-streaming"), 1400);

/* Active navigation selection */
const navLinks = [...document.querySelectorAll(".rw-nav-left a")];
function setActive(key) {
  navLinks.forEach(a => a.setAttribute("aria-current", String(a.dataset.nav === key)));
  startCarbonation();
}
navLinks.forEach(a => a.addEventListener("click", () => setActive(a.dataset.nav)));
if ("IntersectionObserver" in window) {
  new IntersectionObserver(es => es.forEach(e => setActive(e.isIntersecting && e.intersectionRatio > 0.5 ? "pour" : "og")), { threshold: [0, 0.5, 1] }).observe(document.getElementById("pour"));
}

/* Carbonation: tiny hollow bubbles confined to the active label's footprint, rising and dissolving. */
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let raf = 0, bubbles = [], nextAt = 0, ctx = null, W = 0, H = 0, activeCanvas = null;
function startCarbonation() {
  cancelAnimationFrame(raf);
  bubbles = [];
  document.querySelectorAll(".rw-carbonation").forEach(c => c.getContext("2d").clearRect(0, 0, c.width, c.height));
  if (reduce.matches) return;
  activeCanvas = document.querySelector('.rw-nav a[aria-current="true"] .rw-carbonation');
  if (!activeCanvas) return;
  const r = activeCanvas.getBoundingClientRect();
  W = r.width; H = r.height;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  activeCanvas.width = W * dpr; activeCanvas.height = H * dpr;
  ctx = activeCanvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let last = performance.now(); nextAt = last + 150;
  const spawn = x => bubbles.push({ x, y: H - 2 - Math.random() * 3, r: 0.6 + Math.random() * Math.random() * 1.6, v: 3 + Math.random() * 6, ph: Math.random() * 6.28, sw: Math.random() * 0.8, a: 0.3 + Math.random() * 0.45, born: 0, life: 0 });
  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (now >= nextAt) {
      const x = 3 + Math.random() * Math.max(W - 6, 1);
      spawn(x);
      if (Math.random() < 0.2) for (let i = 0, n = 1 + (Math.random() * 2 | 0); i < n; i++) spawn(Math.min(W - 3, Math.max(3, x + (Math.random() - .5) * 8)));
      nextAt = now + 160 + Math.pow(Math.random(), 1.5) * 900;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 0.7;
    bubbles = bubbles.filter(b => {
      b.y -= b.v * dt; b.ph += dt * 1.6; b.life += dt;
      if (b.y < b.r) return false;
      const rise = (H - b.y) / H;                 /* 0 at start, 1 at top */
      const env = Math.min(1, b.life / 0.6) * Math.min(1, (1 - rise) * 3); /* gentle in, gentle out */
      const x = Math.min(W - b.r, Math.max(b.r, b.x + Math.sin(b.ph) * b.sw));
      ctx.strokeStyle = "rgba(247,244,237," + (b.a * env).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(x, b.y, b.r, 0, 6.2832); ctx.stroke();
      return true;
    });
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}
reduce.addEventListener?.("change", startCarbonation);
addEventListener("resize", () => { clearTimeout(window.__rwr); window.__rwr = setTimeout(startCarbonation, 200); });
startCarbonation();
