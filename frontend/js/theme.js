import { state } from "./state.js";

export function getEffectiveTheme() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark") return "dark";
  if (attr === "light") return "light";
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function updateMapTiles() {
  if (!state.map || !window.L) return;
  const theme = getEffectiveTheme();
  if (state.currentTileTheme === theme && state.tileLayer) return;

  if (state.tileLayer) {
    state.map.removeLayer(state.tileLayer);
  }

  const tileUrl = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
  const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

  state.tileLayer = L.tileLayer(tileUrl, {
    attribution: attribution,
    subdomains: ["a", "b", "c"],
    maxZoom: 19,
  }).addTo(state.map);

  state.currentTileTheme = theme;
}

export function setTheme(mode) {
  if (mode === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else if (mode === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
  } else {
    document.documentElement.removeAttribute("data-theme");
    mode = "system";
  }
  localStorage.setItem("trajectories_theme", mode);
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themeVal === mode);
  });
  updateMapTiles();
}

export function initTheme() {
  const saved = localStorage.getItem("trajectories_theme") || "system";
  setTheme(saved);

  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      setTheme(btn.dataset.themeVal);
    });
  });

  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      const current = localStorage.getItem("trajectories_theme") || "system";
      if (current === "system") {
        updateMapTiles();
      }
    });
  }
}
