/* Sandbox-only refresh behavior (carried from Folio VIII v08 spec). Not for production. */
if ("scrollRestoration" in history) { history.scrollRestoration = "manual"; }
window.addEventListener("pageshow", event => {
  const navigation = performance.getEntriesByType("navigation")[0];
  if (event.persisted || navigation?.type === "reload" || navigation?.type === "navigate") {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }
});

async function verifyOGFonts() {
  const required = [
    "Avenir Next Thai",
    "Rooney"
  ];

  const results = [];

  for (const family of required) {
    try {
      const faces = await document.fonts.load(
        `400 24px "${family}"`,
        "Relief Water"
      );

      const loaded = faces.some(
        face => face.status === "loaded"
      );

      results.push({ family, loaded });
    } catch {
      results.push({ family, loaded: false });
    }
  }

  console.table(results);

  if (results.some(result => !result.loaded)) {
    throw new Error(
      "OG approval blocked: required font missing."
    );
  }
}

verifyOGFonts();

/* Quiet Stream cue: P3L adds .is-streaming after 1400ms on landing. */
const cue = document.querySelector("[data-scroll-cue]");
setTimeout(() => cue.classList.add("is-streaming"), 1400);

/* Navigation selection (single controller): carbonation belongs to the active item only; the SV oval has no carbonation. */
const SECTION_FROM_HASH = { "#og": "og", "#pour": "pour", "#about-simple-vodka": "about-simple-vodka" };
const navLinks = [...document.querySelectorAll(".rw-nav-link[data-section]")];
let activeKey = null;

function syncNavigationIndicators(activeSection) {

  const links = document.querySelectorAll(
    '.rw-nav-link[data-section]'
  );

  links.forEach(link => {

    const active =
      link.dataset.section === activeSection;

    const isSV =
      link.dataset.section === 'about-simple-vodka';

    link.classList.toggle('is-active', active);

    link.classList.toggle(
      'has-active-carbonation',
      active && !isSV
    );

    if (active) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }

  });

}

function setActive(key) {
  if (key === activeKey) return; /* never re-trigger on scroll: keeps the oval and bubbles from restarting */
  activeKey = key;
  syncNavigationIndicators(key);
  startCarbonation();
}
navLinks.forEach(a => a.addEventListener("click", () => setActive(a.dataset.section)));

/* One observer for the two scroll sections. The section with the larger visible share (over half) wins; ties keep the current item. */
const sectionRatios = {};
const sectionEls = { "pour": document.getElementById("pour"), "about-simple-vodka": document.getElementById("about-simple-vodka") };
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(es => {
    es.forEach(e => { sectionRatios[e.target.id] = e.isIntersecting ? e.intersectionRatio : 0; });
    let best = 0, keys = [];
    Object.keys(sectionEls).forEach(k => {
      const r = sectionRatios[k] || 0;
      if (r > best + 0.001) { best = r; keys = [k]; } else if (Math.abs(r - best) <= 0.001 && r > 0) { keys.push(k); }
    });
    if (best <= 0.5) setActive("og");
    else setActive(keys.includes(activeKey) ? activeKey : keys[keys.length - 1]);
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
  Object.values(sectionEls).forEach(el => io.observe(el));
}

/* Organic carbonation: hollow bubbles, irregular, independent of any other page. */
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const mobileNav = matchMedia("(max-width: 767px)"); /* mobile flag used by the carbonation renderer */
let raf = 0, canvas, ctx, bubbles = [], nextAt = 0, W = 0, H = 26;
function startCarbonation() {
  cancelAnimationFrame(raf);
  document.querySelectorAll(".rw-carbonation canvas").forEach(c => c.remove());
  bubbles = [];
  if (reduce.matches) return;
  const host = document.querySelector('.rw-nav-link.has-active-carbonation .rw-carbonation');
  if (!host) return;
  const mobile = mobileNav.matches;
  H = mobile ? 14 : 26;
  W = host.parentElement.getBoundingClientRect().width;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas = document.createElement("canvas");
  canvas.width = W * dpr; canvas.height = H * dpr;
  canvas.style.width = W + "px"; canvas.style.height = H + "px";
  canvas.style.bottom = "auto"; canvas.style.top = "0";
  host.appendChild(canvas);
  ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  nextAt = performance.now() + 200;
  let last = performance.now();
  const spawn = (x) => bubbles.push({ x, y: H + 2, r: 0.7 + Math.random() * Math.random() * 2.2, v: 6 + Math.random() * 16, ph: Math.random() * 6.28, sw: 0.2 + Math.random() * 0.8, a: 0.25 + Math.random() * 0.5 });
  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (now >= nextAt) {
      const x = Math.random() * W;
      spawn(x);
      if (Math.random() < 0.22) for (let i = 0, n = 1 + (Math.random() * 3 | 0); i < n; i++) spawn(x + (Math.random() - .5) * 10);
      nextAt = mobile
        ? now + 90 + Math.pow(Math.random(), 1.6) * 420
        : now + 120 + Math.pow(Math.random(), 1.6) * 900;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = mobile ? 1 : 0.7;
    bubbles = bubbles.filter(b => {
      b.y -= b.v * dt; b.ph += dt * 2;
      const x = b.x + Math.sin(b.ph) * b.sw * 2;
      const fade = Math.min(1, b.y / (mobile ? 4 : 8), (H + 2 - b.y) / 3);
      const opacity = mobile ? 0.30 + b.a * 0.70 : b.a;
      if (b.y < -3) return false;
      ctx.strokeStyle = "rgba(243,235,216," +
        (opacity * Math.max(fade, 0)).toFixed(3) + ")";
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


/* Initial state: valid hash restores its section, otherwise THE OG. */
const initialKey = SECTION_FROM_HASH[location.hash] || "og";
setActive(initialKey);
window.addEventListener("pageshow", () => {
  const el = initialKey !== "og" && document.getElementById(location.hash.slice(1));
  if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: "instant" }));
});

/* Sticky header height, exposed for scroll-padding-top (brief section 5). */
const rwHeader = document.querySelector('.rw-sticky-header');

if (rwHeader) {
  const updateHeaderHeight = () => {
    document.documentElement.style.setProperty(
      '--rw-header-height',
      `${Math.ceil(rwHeader.getBoundingClientRect().height)}px`
    );
  };

  updateHeaderHeight();

  if ('ResizeObserver' in window) {
    const headerObserver =
      new ResizeObserver(updateHeaderHeight);

    headerObserver.observe(rwHeader);
  } else {
    window.addEventListener('resize', updateHeaderHeight);
  }

  document.fonts?.ready.then(updateHeaderHeight);
}
