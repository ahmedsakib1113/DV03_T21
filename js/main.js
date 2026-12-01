// Entry point: mobile menu, active-section highlighting in the nav, and chart start-up.

import { initQ1 } from "./chart-q1.js";
import { initQ5 } from "./chart-q5.js";
import { initE3 } from "./chart-e3.js";
import { initE4 } from "./chart-e4.js";
import { initE5 } from "./chart-e5.js";

const menu = document.getElementById("nav-menu");
const toggle = document.getElementById("nav-toggle");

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
if (window.d3) {
  [initQ1, initQ5, initE3, initE4, initE5].forEach((init) => init().catch((error) => console.error(error)));
} else {
  document.querySelectorAll(".chart").forEach((chart) => {
    chart.textContent = "The D3 library could not be loaded, so the charts cannot be shown.";
  });
}
