import { bindGeneratorControls } from "./js/generator.js";
import {
  fitCurrentTrajectory,
  initTimelineControls,
  populateMapSelect,
  renderMap,
  renderMapObservationsTable,
} from "./js/map.js";
import { buildPairMap, state } from "./js/state.js";
import {
  renderEntities,
  renderMetrics,
  renderObservationsTable,
  renderPairs,
} from "./js/tables.js";
import { initTheme } from "./js/theme.js";
import { $, DEFAULT_THRESHOLD, DEFAULT_WEIGHTS, fetchJSON } from "./js/utils.js";

let resolveTimer = null;

function debouncedResolve() {
  clearTimeout(resolveTimer);
  resolveTimer = setTimeout(runResolve, 250);
}

function refreshDatasetViews() {
  renderMetrics();
  renderEntities();
  renderPairs();
  populateMapSelect();
  renderMap();
  renderObservationsTable();
  renderMapObservationsTable();
}

async function runResolve() {
  $("#statusBadge").textContent = "resolving…";
  const result = await fetchJSON("/api/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      threshold: state.threshold,
      weights: state.weights,
      use_persistent_tokens: state.usePersistentTokens,
    }),
  });
  state.result = result;
  buildPairMap();
  $("#statusBadge").textContent = `${state.observations.length} observations · ` +
    `${result.entities.length} resolved entities`;
  renderMetrics();
  renderEntities();
  renderPairs();
  populateMapSelect();
  renderMap();
}

function bindControls() {
  const thresholdInput = $("#threshold");
  thresholdInput.addEventListener("input", () => {
    state.threshold = parseFloat(thresholdInput.value);
    $("#thresholdVal").textContent = state.threshold.toFixed(3);
    debouncedResolve();
  });
  $("#thresholdVal").textContent = state.threshold.toFixed(3);

  document.querySelectorAll(".weight").forEach((input) => {
    const key = input.dataset.key;
    input.value = state.weights[key];
    const label = $(`#w_${key}_val`);
    if (label) {
      label.textContent = Number(input.value).toFixed(1);
    }
    input.addEventListener("input", () => {
      state.weights[key] = parseFloat(input.value);
      if (label) label.textContent = input.value;
      debouncedResolve();
    });
  });

  $("#resetBtn").addEventListener("click", () => {
    state.weights = { ...DEFAULT_WEIGHTS };
    state.threshold = DEFAULT_THRESHOLD;
    thresholdInput.value = state.threshold;
    $("#thresholdVal").textContent = state.threshold.toFixed(3);
    state.usePersistentTokens = true;
    const tokenToggle = $("#tokenToggle");
    if (tokenToggle) tokenToggle.checked = true;
    document.querySelectorAll(".weight").forEach((input) => {
      input.value = state.weights[input.dataset.key];
      const label = $(`#w_${input.dataset.key}_val`);
      if (label) label.textContent = input.value;
    });
    runResolve();
  });

  const tokenToggle = $("#tokenToggle");
  if (tokenToggle) {
    tokenToggle.addEventListener("change", (e) => {
      state.usePersistentTokens = e.target.checked;
      debouncedResolve();
    });
  }

  $("#truthToggle").addEventListener("change", (e) => {
    state.showTruth = e.target.checked;
    renderEntities();
    renderObservationsTable();
    renderMapObservationsTable();
  });

  $("#pairMinScore").addEventListener("input", renderPairs);
  $("#pairOnlyLinked").addEventListener("change", renderPairs);
  $("#pairOnlyBlocked").addEventListener("change", renderPairs);
  const pairOnlyToken = $("#pairOnlyToken");
  if (pairOnlyToken) {
    pairOnlyToken.addEventListener("change", (e) => {
      state.pairOnlyToken = e.target.checked;
      renderPairs();
    });
  }
  $("#mapEntitySelect").addEventListener("change", renderMap);

  const mapObsFilter = $("#mapObsFilterEntity");
  if (mapObsFilter) {
    mapObsFilter.addEventListener("change", () => {
      renderMapObservationsTable();
    });
  }
}

function bindTabs() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      document.querySelectorAll(".tab-panel").forEach((p) => (p.hidden = true));
      $(`#tab-${tab.dataset.tab}`).hidden = false;
      if (tab.dataset.tab === "map" && state.map) {
        setTimeout(() => {
          state.map.invalidateSize();
          fitCurrentTrajectory();
        }, 150);
      }
    });
  });
}

async function init() {
  initTheme();
  bindControls();
  bindTabs();
  initTimelineControls();
  bindGeneratorControls(refreshDatasetViews);

  const health = await fetchJSON("/api/health");
  $("#statusBadge").textContent = `${health.n_observations} observations loaded`;

  const ds = await fetchJSON("/api/dataset");
  state.observations = ds.observations;
  state.observations.forEach((o) => state.obsById.set(o.observation_id, o));
  renderObservationsTable();

  await runResolve();

  window.addEventListener("resize", () => {
    if (state.map) {
      state.map.invalidateSize();
    }
  });
}

document.addEventListener("DOMContentLoaded", init);
