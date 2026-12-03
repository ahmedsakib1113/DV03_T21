// Entry point: mobile menu, active-section highlighting in the nav, and chart start-up.

// Q1 (National trend) and E5 (First Nations) use Weelinton's charts:
// Weelinton_Q1.js and Weelinton_Q5.js, loaded from index.html.
import { initQ5 } from "./chart-q5.js";
import { initE3 } from "./chart-e3.js";
import { initE4 } from "./chart-e4.js";
import { initHomepageMap } from "./homepage-map.js";
import { initFirstNationsLink } from "./first-nations-link.js";

const menu = document.getElementById("nav-menu");
const toggle = document.getElementById("nav-toggle");

const heroStats = [
  {
    element: document.getElementById("stat-2021"),
    target: 39505,
    format: (value) => Math.floor(value).toLocaleString("en-AU")
  },
  {
    element: document.getElementById("stat-change"),
    target: 16.1,
    format: (value) => `+${value.toFixed(1)}%`
  },
  {
    element: document.getElementById("stat-years"),
    target: 11,
    format: (value) => String(Math.floor(value))
  }
];

function animateStat({ element, target, format }) {
  return new Promise((resolve) => {
    const startTime = performance.now();
    function update(currentTime) {
      const progress = Math.min((currentTime - startTime) / 1000, 1);
      element.textContent = format(target * progress);
      if (progress < 1) requestAnimationFrame(update);
      else resolve();
    }
    requestAnimationFrame(update);
  });
}

async function animateHeroStats() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches
      || heroStats.some(({ element }) => !element)) return;

  heroStats.forEach(({ element, format }) => {
    element.textContent = format(0);
  });
  for (const stat of heroStats) await animateStat(stat);
}

animateHeroStats();

function setMenuOpen(isOpen) {
  menu.classList.toggle("is-open", isOpen);
  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.querySelector(".visually-hidden").textContent = isOpen ? "Close menu" : "Open menu";
}

toggle.addEventListener("click", () => setMenuOpen(!menu.classList.contains("is-open")));
menu.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setMenuOpen(false)));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setMenuOpen(false);
});

// Highlight the nav link for the section currently in the middle of the screen.
const links = [...document.querySelectorAll(".nav-link")];
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    links.forEach((link) => {
      const active = link.getAttribute("href") === `#${entry.target.id}`;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  });
}, { rootMargin: "-45% 0px -50% 0px" });
document.querySelectorAll("main > section").forEach((section) => observer.observe(section));

// Charts load independently, so one failed data file does not stop the others.
// D3: the charts need D3 (assets/vendor/d3.v7.min.js); if it failed to load, show a message instead.
if (window.d3) {
  // Listens for Weelinton's First Nations charts, so it starts before Weelinton_Q5.js runs.
  initFirstNationsLink();
  [initHomepageMap, initQ5, initE3, initE4].forEach((init) => init().catch((error) => console.error(error)));
} else {
  document.querySelectorAll(".chart").forEach((chart) => {
    chart.textContent = "The D3 library could not be loaded, so the charts cannot be shown.";
  });
}
