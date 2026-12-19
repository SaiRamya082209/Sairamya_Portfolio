/* ==========================================================
   Sairamya Aluru - portfolio behaviour (vanilla JavaScript)
   ========================================================== */

/* ---- EDIT ME: paste your URLs between the quotes ----
   A button with an empty URL is shown dimmed.          */
const LINKS = {
  github: "",
  linkedin: "",
  movieDemo: "",      movieCode: "",
  medicalDemo: "",    medicalCode: "",
  chatbotDemo: "",    chatbotCode: "",
  portfolioDemo: "",  portfolioCode: "",
};

/* Optional: a form service URL (for example from Formspree) sends messages
   straight from the page. Left empty, the visitor's email app opens instead. */
const FORM_ENDPOINT = "";
const EMAIL = "alurusairamya@gmail.com";

document.documentElement.classList.add("js");
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Project and social links ---------- */
$$("[data-link]").forEach((link) => {
  const url = LINKS[link.dataset.link];
  if (url) {
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  } else {
    link.classList.add("is-empty");
    link.setAttribute("aria-disabled", "true");
    link.title = "Link coming soon";
  }
});

/* ---------- Profile photo: fall back to initials ---------- */
$$(".portrait img").forEach((img) => {
  if (img.complete && !img.naturalWidth) img.remove();
  else img.addEventListener("error", () => img.remove());
});

/* ---------- Mobile menu ---------- */
const header = $(".site-header");
const menu = $("#menu");
const menuBtn = $(".menu-btn");

function setMenu(open) {
  menu.classList.toggle("open", open);
  header.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", open);
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menuBtn.firstElementChild.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
}
menuBtn.addEventListener("click", () => setMenu(!menu.classList.contains("open")));
menu.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
});
document.addEventListener("click", (e) => { if (!header.contains(e.target)) setMenu(false); });
matchMedia("(min-width: 901px)").addEventListener("change", () => setMenu(false));

/* ---------- Header state, active link, back-to-top ---------- */
const sections = [...$$("main section[id]")];
function onScroll() {
  header.classList.toggle("scrolled", scrollY > 20);
  $(".to-top").classList.toggle("show", scrollY > innerHeight * 0.6);

  // The current section is the last one whose top has passed 40% of the screen
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
  const current = atEnd ? sections.at(-1)
    : sections.filter((s) => s.getBoundingClientRect().top <= innerHeight * 0.4).at(-1) || sections[0];
  $$(".menu a").forEach((a) => a.classList.toggle("active", a.hash === "#" + current.id));
}
addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* ---------- Scroll reveal ---------- */
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  $$(".reveal").forEach((el) => observer.observe(el));
} else {
  $$(".reveal").forEach((el) => el.classList.add("visible"));
}

/* ---------- Contact form ---------- */
const form = $("#form");
const status = $("#status");
const rules = {
  name: (v) => v.length >= 2 ? "" : "Enter your name (at least 2 characters).",
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Enter an email like you@example.com.",
  subject: (v) => v.length >= 3 ? "" : "Add a subject (at least 3 characters).",
  message: (v) => v.length >= 10 ? "" : "Write a message of at least 10 characters.",
};

function validate(input) {
  const message = rules[input.name](input.value.trim());
  input.setAttribute("aria-invalid", Boolean(message));
  $("#" + input.id + "-error").textContent = message;
  return !message;
}

const inputs = [...form.querySelectorAll("input, textarea")];
inputs.forEach((input) => {
  input.addEventListener("blur", () => { if (input.value) validate(input); });
  input.addEventListener("input", () => { if (input.getAttribute("aria-invalid") === "true") validate(input); });
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  status.textContent = "";
  const invalid = inputs.filter((input) => !validate(input));
  if (invalid.length) { invalid[0].focus(); return; }

  const data = Object.fromEntries(new FormData(form));

  if (!FORM_ENDPOINT) {
    const body = `${data.message}\n\nFrom: ${data.name} (${data.email})`;
    location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
    status.textContent = "Opening your email app. Press send there to finish.";
    return;
  }

  status.textContent = "Sending...";
  try {
    const response = await fetch(FORM_ENDPOINT, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
    if (!response.ok) throw new Error(response.status);
    form.reset();
    status.textContent = "Message sent.";
  } catch {
    status.textContent = `Message not sent. Please email ${EMAIL} instead.`;
  }
});

$("#copy").addEventListener("click", async (e) => {
  const label = e.currentTarget.querySelector("span");
  try {
    await navigator.clipboard.writeText(EMAIL);
    label.textContent = "Email copied";
  } catch {
    label.textContent = "Select the address above to copy";
  }
  setTimeout(() => (label.textContent = "Copy email"), 2500);
});

$("#year").textContent = new Date().getFullYear();

/* ---------- Hero: live k-nearest-neighbour classifier ----------
   Two clusters of labelled points drift gently. The pointer is a new,
   unlabelled sample: its 5 closest neighbours vote on its class.     */
(function classifier() {
  const canvas = $("#field");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const COLORS = ["#5b8cff", "#c084fc"];
  const K = 5;
  let points = [], width = 0, height = 0, pointer = null, visible = true, frame = 0;

  function setup() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const count = width < 700 ? 44 : 100;
    points = Array.from({ length: count }, (_, i) => {
      const label = i % 2;
      const cx = width * (label ? 0.74 : 0.26), cy = height * (label ? 0.3 : 0.7);
      const angle = Math.random() * Math.PI * 2, radius = Math.sqrt(Math.random());
      return { label, x: cx + Math.cos(angle) * radius * width * 0.34, y: cy + Math.sin(angle) * radius * height * 0.36, phase: Math.random() * 6.28 };
    });
    draw(0);
  }

  function draw(time) {
    ctx.clearRect(0, 0, width, height);
    const now = points.map((p) => ({
      label: p.label,
      x: p.x + Math.sin(time / 2200 + p.phase) * 7,
      y: p.y + Math.cos(time / 2600 + p.phase) * 7,
    }));

    ctx.globalAlpha = 0.5;
    now.forEach((p) => {
      ctx.fillStyle = COLORS[p.label];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.6, 0, 6.29);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    if (!pointer) return;

    const nearest = now
      .map((p) => ({ ...p, d: Math.hypot(p.x - pointer.x, p.y - pointer.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, K);
    const winner = nearest.filter((p) => p.label === 1).length > K / 2 ? 1 : 0;

    ctx.lineWidth = 1;
    nearest.forEach((p) => {
      ctx.strokeStyle = COLORS[p.label];
      ctx.beginPath();
      ctx.moveTo(pointer.x, pointer.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, 6.29);
      ctx.stroke();
    });
    ctx.fillStyle = COLORS[winner];
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 8, 0, 6.29);
    ctx.fill();
  }

  // Animate only while the hero is on screen
  function loop(time) {
    draw(time);
    frame = visible ? requestAnimationFrame(loop) : 0;
  }

  const hero = canvas.parentElement;
  const track = (e) => {
    const box = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
    if (reducedMotion) draw(0);
  };
  hero.addEventListener("pointermove", track);
  hero.addEventListener("pointerdown", track);
  hero.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") { pointer = null; if (reducedMotion) draw(0); }
  });

  let lastWidth = 0;
  addEventListener("resize", () => {
    // Ignore height-only changes (mobile address bar) to avoid reshuffling
    if (canvas.clientWidth !== lastWidth) { lastWidth = canvas.clientWidth; setup(); }
  });
  lastWidth = canvas.clientWidth;
  setup();

  if (!reducedMotion) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    }).observe(hero);
  }
})();
