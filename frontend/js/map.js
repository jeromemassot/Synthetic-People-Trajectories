import { getPairBetween, state } from "./state.js";
import { updateMapTiles } from "./theme.js";
import { $, escapeHtml, haversineKm } from "./utils.js";

const RELOCATION_THRESHOLD_KM = 80;

let currentEntityLatLngs = [];

const timelineState = {
  obsList: [],
  step: 0,
  isPlaying: false,
  timer: null,
  speedMs: 1200,
  markers: [],
  segments: [],
};

function generateConnectionExplanation(o1, o2, pair) {
  const f = (pair && pair.features) || {};
  const scoreVal = pair ? pair.score.toFixed(3) : "–";
  const scorePct = pair ? (pair.score * 100).toFixed(1) + "%" : "–";
  const isHigh = pair && pair.score >= state.threshold;

  // 1. Name continuity
  let nameText = "";
  let namePill = "";
  if (o1.first_name === o2.first_name && o1.last_name === o2.last_name) {
    nameText = "identical full name";
    namePill = `${o1.first_name} ${o1.last_name} (100% Match)`;
  } else if (o1.first_name === o2.first_name && o1.last_name !== o2.last_name) {
    nameText = `same first name with surname transition (${escapeHtml(o1.last_name)} → ${escapeHtml(o2.last_name)})`;
    namePill = `First: ${o1.first_name} | ${o1.last_name} → ${o2.last_name}`;
  } else {
    const sim = ((f.name_sim || 0) * 100).toFixed(0);
    nameText = `high name similarity (${sim}%)`;
    namePill = `${o1.first_name} ${o1.last_name} ↔ ${o2.first_name} ${o2.last_name} (${sim}%)`;
  }

  // 2. Date of birth agreement
  let dobText = "";
  let dobPill = "";
  if (o1.dob && o2.dob && o1.dob === o2.dob) {
    dobText = `identical confirmed DOB (${escapeHtml(o1.dob)})`;
    dobPill = `Verified: ${o1.dob}`;
  } else if (!o1.dob || !o2.dob) {
    dobText = "uninformative neutral DOB (missing on one record)";
    dobPill = o1.dob || o2.dob ? `Known: ${o1.dob || o2.dob} (Partial)` : "Unknown";
  } else {
    dobText = `DOB mismatch (${escapeHtml(o1.dob)} vs ${escapeHtml(o2.dob)})`;
    dobPill = `Conflict: ${o1.dob} vs ${o2.dob}`;
  }

  // 3. Email anchor & evolution
  const sharedEmails = (o1.emails || []).filter((e) => (o2.emails || []).includes(e));
  let emailText = "";
  let emailPill = "";
  if (sharedEmails.length) {
    emailText = `shared email address (${escapeHtml(sharedEmails.join(", "))})`;
    emailPill = sharedEmails.join(", ");
  } else if (f.email_sim >= 0.85 && o1.emails?.length && o2.emails?.length) {
    const evolutionType = f.email_sim >= 0.88 ? "Personal/Work Pair" : "Provider Migration";
    emailText = `logical email evolution (${evolutionType}: ${escapeHtml(o1.emails[0])} ↔ ${escapeHtml(o2.emails[0])})`;
    emailPill = `${evolutionType} (${(f.email_sim * 100).toFixed(0)}%)`;
  } else if (o1.emails?.length && o2.emails?.length) {
    emailText = "different email addresses";
    emailPill = "Disjoint aliases";
  } else {
    emailPill = (o1.emails?.length || o2.emails?.length) ? "Partial email record" : "No email logged";
  }

  // 4. Phone active snapshot & reallocation
  const sharedPhones = (o1.phones || []).filter((p) => (o2.phones || []).includes(p));
  let phoneText = "";
  let phonePill = "";
  if (sharedPhones.length) {
    phoneText = `shared active phone number (${escapeHtml(sharedPhones.join(", "))})`;
    phonePill = `${sharedPhones.join(", ")} (sim: ${(f.phone_sim || 1).toFixed(2)})`;
  } else if (o1.phones?.length && o2.phones?.length) {
    phonePill = "Different active lines (churn)";
  } else {
    phonePill = (o1.phones?.length || o2.phones?.length) ? "Partial phone record" : "No phone logged";
  }

  // 5. Spatial locality & relocation transition
  const d1 = new Date(o1.timestamp);
  const d2 = new Date(o2.timestamp);
  const dtDays = Math.abs(Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  const distKm = haversineKm(o1.lat, o1.lon, o2.lat, o2.lon);
  let mobilityText = "";
  let mobilityPill = "";

  if (f.mobility_explanation) {
    mobilityText = escapeHtml(f.mobility_explanation);
    if (f.hard_block) {
      mobilityPill = "Simultaneous Conflict";
    } else if (distKm != null && distKm <= 50) {
      mobilityPill = `Local Area (${distKm.toFixed(1)} km · ${dtDays}d)`;
    } else if (distKm != null) {
      mobilityPill = `Relocation (${distKm.toFixed(0)} km · ${dtDays}d)`;
    } else {
      mobilityPill = "Location Missing";
    }
  } else if (distKm != null) {
    if (distKm <= 50) {
      mobilityText = `Local area: ${distKm.toFixed(1)} km apart over ${dtDays} days (habitual activity zone)`;
      mobilityPill = `Local Area (${distKm.toFixed(1)} km · ${dtDays}d)`;
    } else {
      mobilityText = `Inter-city distance: ${distKm.toFixed(0)} km apart across ${dtDays} days`;
      mobilityPill = `Relocation (${distKm.toFixed(0)} km · ${dtDays}d)`;
    }
  } else {
    mobilityText = `${dtDays} days elapsed (location coordinates missing)`;
    mobilityPill = `${dtDays} days elapsed`;
  }

  // 6. Context continuity
  const contextParts = [];
  if (o1.household_id && o1.household_id === o2.household_id) contextParts.push(`Household ${o1.household_id}`);
  if (o1.employer_id && o1.employer_id === o2.employer_id) contextParts.push(`Employer ${o1.employer_id}`);
  if (o1.persistent_token && o1.persistent_token === o2.persistent_token) contextParts.push("Shared Device Token");
  const contextPill = contextParts.length ? contextParts.join(", ") : "Independent context";

  // Synthesized narrative (dynamic parts already HTML-escaped)
  const highlights = [];
  if (nameText) highlights.push(nameText);
  if (dobText && !dobText.includes("neutral")) highlights.push(dobText);
  if (sharedEmails.length) highlights.push(emailText);
  if (sharedPhones.length) highlights.push(phoneText);
  if (contextParts.length) highlights.push(escapeHtml(contextParts.join(" and ")));
  highlights.push(mobilityText);

  const narrative = `The algorithm connects these observations with <b>${escapeHtml(scorePct)} resolution probability</b> based on ${highlights.join(", ")}.`;

  return {
    scorePct,
    scoreVal,
    isHigh,
    narrative,
    pills: [
      { label: "Name Match", val: namePill },
      { label: "Date of Birth", val: dobPill },
      { label: "Email Anchor", val: emailPill },
      { label: "Phone Line", val: phonePill },
      { label: "Mobility & Relocation", val: mobilityPill },
      { label: "Context Continuity", val: contextPill },
    ],
  };
}

function initLeafletMap() {
  if (!window.L || state.map) return;
  const mapEl = $("#mapContainer");
  if (!mapEl) return;

  state.map = L.map("mapContainer", {
    center: [39.8283, -98.5795], // US Geographic center
    zoom: 4,
    minZoom: 3,
    maxZoom: 18,
  });

  updateMapTiles();

  state.backgroundLayerGroup = L.layerGroup().addTo(state.map);
  state.trajectoryLayerGroup = L.layerGroup().addTo(state.map);

  const fitBtn = $("#mapFitBtn");
  if (fitBtn) {
    fitBtn.addEventListener("click", fitCurrentTrajectory);
  }
}

export function initTimelineControls() {
  const playBtn = $("#timelinePlayBtn");
  const prevBtn = $("#timelinePrevBtn");
  const nextBtn = $("#timelineNextBtn");
  const replayBtn = $("#timelineReplayBtn");
  const scrubber = $("#timelineScrubber");
  const speedSelect = $("#timelineSpeedSelect");
  const closeBtn = $("#explanationCloseBtn");

  if (playBtn) playBtn.addEventListener("click", togglePlayTimeline);
  if (prevBtn) prevBtn.addEventListener("click", () => stepTimeline(-1));
  if (nextBtn) nextBtn.addEventListener("click", () => stepTimeline(1));
  if (replayBtn) replayBtn.addEventListener("click", replayTimeline);

  if (scrubber) {
    scrubber.addEventListener("input", (e) => {
      seekTimeline(parseInt(e.target.value, 10));
    });
  }

  if (speedSelect) {
    speedSelect.addEventListener("change", (e) => {
      timelineState.speedMs = parseInt(e.target.value, 10);
      if (timelineState.isPlaying) {
        pauseTimeline();
        playTimeline();
      }
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      const card = $("#mapExplanationCard");
      if (card) card.hidden = true;
    });
  }
}

function togglePlayTimeline() {
  if (timelineState.isPlaying) {
    pauseTimeline();
  } else {
    if (timelineState.step >= timelineState.obsList.length - 1) {
      timelineState.step = 0;
      applyTimelineStep(0, true);
    }
    playTimeline();
  }
}

function playTimeline() {
  if (timelineState.obsList.length <= 1) return;
  timelineState.isPlaying = true;
  const playBtn = $("#timelinePlayBtn");
  if (playBtn) {
    playBtn.textContent = "⏸ Pause";
    playBtn.classList.add("playing");
  }
  clearInterval(timelineState.timer);
  timelineState.timer = setInterval(() => {
    if (timelineState.step < timelineState.obsList.length - 1) {
      timelineState.step++;
      applyTimelineStep(timelineState.step, true);
    } else {
      pauseTimeline();
    }
  }, timelineState.speedMs);
}

function pauseTimeline() {
  timelineState.isPlaying = false;
  clearInterval(timelineState.timer);
  timelineState.timer = null;
  const playBtn = $("#timelinePlayBtn");
  if (playBtn) {
    playBtn.textContent = "▶ Play";
    playBtn.classList.remove("playing");
  }
}

function replayTimeline() {
  pauseTimeline();
  timelineState.step = 0;
  applyTimelineStep(0, true);
  playTimeline();
}

function stepTimeline(delta) {
  pauseTimeline();
  const newStep = Math.max(0, Math.min(timelineState.obsList.length - 1, timelineState.step + delta));
  timelineState.step = newStep;
  applyTimelineStep(newStep, true);
}

function seekTimeline(newStep) {
  pauseTimeline();
  timelineState.step = Math.max(0, Math.min(timelineState.obsList.length - 1, newStep));
  applyTimelineStep(timelineState.step, true);
}

function applyTimelineStep(stepIdx, centerMap = false) {
  const obs = timelineState.obsList;
  if (!obs || obs.length === 0) return;

  // 1. Manage marker visibility and active emphasis
  timelineState.markers.forEach((m, idx) => {
    if (idx <= stepIdx) {
      if (!state.trajectoryLayerGroup.hasLayer(m)) {
        state.trajectoryLayerGroup.addLayer(m);
      }
      if (idx === stepIdx) {
        m.setRadius(9);
        m.setStyle({ weight: 3 });
      } else {
        m.setRadius(7);
        m.setStyle({ weight: 2 });
      }
    } else {
      if (state.trajectoryLayerGroup.hasLayer(m)) {
        state.trajectoryLayerGroup.removeLayer(m);
      }
    }
  });

  // 2. Manage segment visibility and styling
  timelineState.segments.forEach((seg, idx) => {
    if (idx < stepIdx) {
      if (!state.trajectoryLayerGroup.hasLayer(seg.line)) {
        state.trajectoryLayerGroup.addLayer(seg.line);
      }
      if (idx === stepIdx - 1) {
        seg.line.setStyle({
          color: "#ff6b6b",
          weight: 5.5,
          opacity: 1.0,
          dashArray: null,
        });
      } else {
        seg.line.setStyle({
          color: "#3b5bdb",
          weight: 3.5,
          opacity: 0.85,
          dashArray: "6, 6",
        });
      }
    } else {
      if (state.trajectoryLayerGroup.hasLayer(seg.line)) {
        state.trajectoryLayerGroup.removeLayer(seg.line);
      }
    }
  });

  // 3. Update scrubber and status badge
  const activeObs = obs[stepIdx];
  const scrubber = $("#timelineScrubber");
  if (scrubber) scrubber.value = stepIdx;
  const statusBadge = $("#timelineStatus");
  if (statusBadge && activeObs) {
    statusBadge.textContent = `Waypoint ${stepIdx + 1} of ${obs.length} · ${activeObs.timestamp} · ${activeObs.city}`;
  }

  // 5. Update and show Connection Explanation Card
  const card = $("#mapExplanationCard");
  const titleText = $("#explanationTitleText");
  const scoreBadge = $("#explanationScoreBadge");
  const bodyEl = $("#explanationBody");

  if (card && titleText && scoreBadge && bodyEl) {
    card.hidden = false;
    if (stepIdx > 0) {
      const prevObs = obs[stepIdx - 1];
      const pair = getPairBetween(prevObs.observation_id, activeObs.observation_id);
      const exp = generateConnectionExplanation(prevObs, activeObs, pair);

      titleText.textContent = `Link #${stepIdx} ➔ #${stepIdx + 1}: ${prevObs.city} → ${activeObs.city}`;
      scoreBadge.textContent = `P = ${exp.scoreVal} (${exp.scorePct})`;
      scoreBadge.className = "explanation-score-badge" + (exp.isHigh ? " high" : "");

      bodyEl.innerHTML = `
        <div class="explanation-narrative">${exp.narrative}</div>
        <div class="explanation-pill-grid">
          ${exp.pills.map((p) => `
            <div class="explanation-pill">
              <span class="explanation-pill-label">${escapeHtml(p.label)}</span>
              <span class="explanation-pill-val">${escapeHtml(p.val)}</span>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      titleText.textContent = `Initial Sighting: ${activeObs.city}`;
      scoreBadge.textContent = "Start Point";
      scoreBadge.className = "explanation-score-badge";
      bodyEl.innerHTML = `
        <div class="explanation-narrative">
          Reconstructed timeline starts here on <b>${escapeHtml(activeObs.timestamp)}</b> for <b>${escapeHtml(activeObs.first_name)} ${escapeHtml(activeObs.last_name)}</b>.
          Click <b>Play (▶)</b> or <b>Next (⏭)</b> to advance the trajectory and inspect why the algorithm connects each subsequent sighting.
        </div>
      `;
    }
  }

  // 6. Intelligent adaptive camera framing (re-evaluated at each time step)
  if (centerMap && state.map && activeObs) {
    updateMapCameraForStep(stepIdx);
  }

  // 7. Synchronize active observation row in observations table below map
  highlightActiveMapObsRow(stepIdx);
}

function updateMapCameraForStep(stepIdx) {
  if (!state.map) return;
  const obs = timelineState.obsList;
  if (!obs || obs.length === 0 || stepIdx < 0 || stepIdx >= obs.length) return;

  const activeObs = obs[stepIdx];
  if (activeObs.lat == null || activeObs.lon == null) return;

  // Step 0: Initial observation
  if (stepIdx === 0) {
    state.map.setView([activeObs.lat, activeObs.lon], 13, { animate: true, duration: 0.5 });
    return;
  }

  // Determine the current local cluster start index (most recent relocation > RELOCATION_THRESHOLD_KM)
  let clusterStartIdx = 0;
  for (let i = 1; i <= stepIdx; i++) {
    const prev = obs[i - 1];
    const curr = obs[i];
    if (prev.lat != null && prev.lon != null && curr.lat != null && curr.lon != null) {
      const d = haversineKm(prev.lat, prev.lon, curr.lat, curr.lon);
      if (d != null && d > RELOCATION_THRESHOLD_KM) {
        clusterStartIdx = i;
      }
    }
  }

  // Case 1: The current step is itself a large relocation from the previous observation
  if (stepIdx === clusterStartIdx) {
    const previousZoom = state.map.getZoom() || 13;
    state.map.setView([activeObs.lat, activeObs.lon], previousZoom, {
      animate: true,
      duration: 0.6,
    });
    return;
  }

  // Case 2: Local movement within the same area
  const localPastObs = obs.slice(clusterStartIdx, stepIdx + 1).filter((o) => o.lat != null && o.lon != null);
  if (localPastObs.length <= 1) {
    const previousZoom = state.map.getZoom() || 13;
    state.map.setView([activeObs.lat, activeObs.lon], previousZoom, {
      animate: true,
      duration: 0.5,
    });
  } else {
    const latLngs = localPastObs.map((o) => [o.lat, o.lon]);
    const bounds = L.latLngBounds(latLngs);
    state.map.fitBounds(bounds, {
      padding: [60, 60],
      maxZoom: 14,
      animate: true,
      duration: 0.5,
    });
  }
}

export function fitCurrentTrajectory() {
  if (!state.map || !currentEntityLatLngs.length) return;
  if (currentEntityLatLngs.length === 1) {
    state.map.setView(currentEntityLatLngs[0], 9);
  } else {
    state.map.fitBounds(L.latLngBounds(currentEntityLatLngs), {
      padding: [45, 45],
      maxZoom: 11,
    });
  }
}

export function renderMapObservationsTable() {
  const body = $("#mapObsBody");
  if (!body) return;
  body.innerHTML = "";

  const clusterId = $("#mapEntitySelect") ? $("#mapEntitySelect").value : null;
  const entity = state.result && state.result.entities
    ? state.result.entities.find((e) => e.cluster_id === clusterId)
    : null;

  const filterEntity = $("#mapObsFilterEntity") ? $("#mapObsFilterEntity").checked : true;
  const countBadge = $("#mapObsCountBadge");
  const titleEl = $("#mapObsTableTitle");

  const trajectoryObs = timelineState.obsList || [];
  const obsIdToWaypoint = new Map();
  trajectoryObs.forEach((o, idx) => {
    obsIdToWaypoint.set(o.observation_id, idx);
  });

  let displayList = [];
  if (filterEntity) {
    displayList = trajectoryObs;
    if (titleEl && entity) {
      titleEl.textContent = `${entity.cluster_id} — Observations Data`;
    }
    if (countBadge) {
      countBadge.textContent = `${displayList.length} observations`;
    }
  } else {
    displayList = state.observations
      .slice()
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    if (titleEl) {
      titleEl.textContent = "All Observations Feed (Filtered by Map Entity)";
    }
    if (countBadge) {
      countBadge.textContent = `${displayList.length} total (${trajectoryObs.length} in route)`;
    }
  }

  if (displayList.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 12;
    td.style.textAlign = "center";
    td.style.color = "var(--muted)";
    td.style.padding = "16px";
    td.textContent = "No observations to display for this selection.";
    tr.appendChild(td);
    body.appendChild(tr);
    return;
  }

  const frag = document.createDocumentFragment();
  displayList.forEach((o) => {
    const tr = document.createElement("tr");
    tr.dataset.obsId = o.observation_id;

    const wpIdx = obsIdToWaypoint.get(o.observation_id);
    const isEntityObs = wpIdx !== undefined;

    if (isEntityObs) {
      tr.dataset.stepIdx = wpIdx;
      tr.title = `Waypoint #${wpIdx + 1} — Click to focus on map`;
    } else {
      tr.style.opacity = "0.55";
      tr.title = `External observation (Entity: ${o.entity_id_truth || "other"})`;
    }

    const emailsStr = o.emails && o.emails.length ? o.emails.join(", ") : "–";
    const phonesStr = o.phones && o.phones.length ? o.phones.join(", ") : "–";
    const locationStr = o.address ? `${o.city} · ${o.address}` : (o.city || "–");

    const cells = [
      isEntityObs ? `#${wpIdx + 1}` : "–",
      o.observation_id,
      o.timestamp,
      locationStr,
      `${o.first_name} ${o.last_name}`,
      o.dob || "–",
      emailsStr,
      phonesStr,
      o.household_id || "–",
      o.employer_id || "–",
      o.persistent_token ? o.persistent_token.slice(0, 8) : "–",
      state.showTruth ? o.entity_id_truth : "hidden",
    ];

    cells.forEach((c) => {
      const td = document.createElement("td");
      td.textContent = c;
      tr.appendChild(td);
    });

    if (isEntityObs) {
      tr.addEventListener("click", () => {
        seekTimeline(wpIdx);
      });
    }

    frag.appendChild(tr);
  });

  body.appendChild(frag);
  highlightActiveMapObsRow(timelineState.step);
}

function highlightActiveMapObsRow(stepIdx) {
  const body = $("#mapObsBody");
  if (!body) return;

  const rows = body.querySelectorAll("tr");
  rows.forEach((r) => r.classList.remove("active-obs-row"));

  const activeObs = timelineState.obsList && timelineState.obsList[stepIdx];
  if (!activeObs) return;

  const targetRow = body.querySelector(`tr[data-obs-id="${CSS.escape(activeObs.observation_id)}"]`);
  if (targetRow) {
    targetRow.classList.add("active-obs-row");
    targetRow.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

export function populateMapSelect() {
  const select = $("#mapEntitySelect");
  const prev = select.value;
  select.innerHTML = "";
  state.result.entities.forEach((e) => {
    const opt = document.createElement("option");
    opt.value = e.cluster_id;
    opt.textContent = `${e.cluster_id} — ${e.names_seen[0]}${e.names_seen.length > 1 ? " (+variants)" : ""} — ${e.size} obs`;
    select.appendChild(opt);
  });
  if (prev && state.result.entities.some((e) => e.cluster_id === prev)) {
    select.value = prev;
  }
}

export function renderMap() {
  if (!window.L) return;
  if (!state.map) {
    initLeafletMap();
  }
  if (!state.map) return;

  pauseTimeline();
  state.backgroundLayerGroup.clearLayers();
  state.trajectoryLayerGroup.clearLayers();
  currentEntityLatLngs = [];
  timelineState.markers = [];
  timelineState.segments = [];

  // 1. Draw subtle background observation dots across the entire dataset
  state.observations.forEach((o) => {
    if (o.lat == null || o.lon == null) return;
    const marker = L.circleMarker([o.lat, o.lon], {
      radius: 3.5,
      fillColor: "#888888",
      fillOpacity: 0.25,
      stroke: false,
    });
    marker.bindTooltip(
      `<b>${escapeHtml(o.first_name)} ${escapeHtml(o.last_name)}</b><br>${escapeHtml(o.city)} · ${escapeHtml(o.timestamp)}`,
      { sticky: true }
    );
    state.backgroundLayerGroup.addLayer(marker);
  });

  const clusterId = $("#mapEntitySelect").value;
  const entity = state.result.entities.find((e) => e.cluster_id === clusterId);
  if (!entity) return;

  const obs = entity.observation_ids
    .map((id) => state.obsById.get(id))
    .filter((o) => o && o.lat != null && o.lon != null)
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const infoEl = $("#mapEntityInfo");
  if (infoEl) {
    infoEl.textContent = `${entity.cluster_id} · ${obs.length} mapped points · ${entity.cities_seen.join(" → ")}`;
  }

  if (obs.length === 0) {
    const timelineBar = $("#mapTimelineBar");
    if (timelineBar) {
      timelineBar.style.opacity = "0.5";
      timelineBar.style.pointerEvents = "none";
    }
    const card = $("#mapExplanationCard");
    if (card) card.hidden = true;
    timelineState.obsList = [];
    currentEntityLatLngs = [];
    renderMapObservationsTable();
    return;
  }

  const timelineBar = $("#mapTimelineBar");
  if (timelineBar) {
    timelineBar.style.opacity = "1";
    timelineBar.style.pointerEvents = "auto";
  }
  timelineState.obsList = obs;
  currentEntityLatLngs = obs.map((o) => [o.lat, o.lon]);
  renderMapObservationsTable();

  // 2. Build individual consecutive line segments with explainability tooltips
  for (let k = 0; k < obs.length - 1; k++) {
    const o1 = obs[k];
    const o2 = obs[k + 1];
    const pair = getPairBetween(o1.observation_id, o2.observation_id);
    const exp = generateConnectionExplanation(o1, o2, pair);

    const segLine = L.polyline(
      [[o1.lat, o1.lon], [o2.lat, o2.lon]],
      {
        color: "#3b5bdb",
        weight: 3.5,
        opacity: 0.85,
        dashArray: "6, 6",
        lineCap: "round",
      }
    );

    const tooltipContent = `
      <div style="font-weight:700;color:var(--accent);margin-bottom:3px;">
        Link #${k + 1} ➔ #${k + 2}: ${escapeHtml(o1.city)} → ${escapeHtml(o2.city)}
      </div>
      <div style="font-size:0.8rem;margin-bottom:4px;">
        <b>Resolution Confidence:</b> <span style="font-weight:700;color:${exp.isHigh ? "var(--good)" : "var(--warn)"};">${escapeHtml(exp.scorePct)}</span> (P = ${escapeHtml(exp.scoreVal)})
      </div>
      <div style="font-size:0.75rem;color:var(--muted);max-width:280px;line-height:1.4;">
        ${exp.narrative}
      </div>
    `;

    segLine.bindTooltip(tooltipContent, {
      sticky: true,
      className: "trajectory-segment-tooltip",
    });

    segLine.on("click", () => {
      seekTimeline(k + 1);
    });

    segLine.on("mouseover", () => {
      segLine.setStyle({ weight: 5.5, opacity: 1.0 });
    });

    segLine.on("mouseout", () => {
      if (timelineState.step - 1 !== k) {
        segLine.setStyle({ weight: 3.5, opacity: 0.85 });
      }
    });

    timelineState.segments.push({
      line: segLine,
      fromIdx: k,
      toIdx: k + 1,
      pair,
      explanation: exp,
    });
  }

  // 3. Build waypoint markers with rich popups
  obs.forEach((o, idx) => {
    const t = obs.length > 1 ? idx / (obs.length - 1) : 1;
    const r = Math.round(59 + t * 165);
    const g = Math.round(91 - t * 42);
    const b = Math.round(219 - t * 170);
    const color = `rgb(${r}, ${g}, ${b})`;

    const marker = L.circleMarker([o.lat, o.lon], {
      radius: 7,
      fillColor: color,
      fillOpacity: 0.95,
      color: "#ffffff",
      weight: 2,
    });

    const emailsStr = (o.emails && o.emails.length) ? o.emails.join(", ") : "None";
    const phonesStr = (o.phones && o.phones.length) ? o.phones.join(", ") : "None";

    const popupHtml = `
      <div class="map-popup-body">
        <div style="font-weight:700;font-size:0.95rem;margin-bottom:4px;color:var(--text);">${escapeHtml(o.first_name)} ${escapeHtml(o.last_name)}</div>
        <div style="font-size:0.8rem;color:var(--muted);margin-bottom:6px;">Waypoint ${idx + 1} of ${obs.length}</div>
        <div style="display:grid;gap:2px;font-size:0.8rem;">
          <div><b>Date:</b> ${escapeHtml(o.timestamp)}</div>
          <div><b>Location:</b> ${escapeHtml(o.city)}</div>
          ${o.address ? `<div><b>Address:</b> ${escapeHtml(o.address)}</div>` : ""}
          ${o.dob ? `<div><b>DOB:</b> ${escapeHtml(o.dob)}</div>` : ""}
          <div><b>Email:</b> ${escapeHtml(emailsStr)}</div>
          <div><b>Phone:</b> ${escapeHtml(phonesStr)}</div>
          ${o.household_id ? `<div><b>Household:</b> <code>${escapeHtml(o.household_id)}</code></div>` : ""}
          ${o.employer_id ? `<div><b>Employer:</b> <code>${escapeHtml(o.employer_id)}</code></div>` : ""}
          ${state.showTruth ? `<div style="margin-top:4px;border-top:1px dashed var(--border);padding-top:4px;color:var(--muted);"><b>Truth ID:</b> <code>${escapeHtml(o.entity_id_truth)}</code></div>` : ""}
        </div>
      </div>
    `;

    marker.bindPopup(popupHtml);
    marker.bindTooltip(`<b>#${idx + 1}</b> ${escapeHtml(o.timestamp)} — ${escapeHtml(o.city)}`, {
      direction: "top",
      offset: [0, -6],
    });

    marker.on("click", () => {
      seekTimeline(idx);
    });

    timelineState.markers.push(marker);
  });

  // 4. Initialize Scrubber
  const scrubber = $("#timelineScrubber");
  if (scrubber) {
    scrubber.min = 0;
    scrubber.max = obs.length - 1;
    scrubber.value = obs.length - 1;
  }

  // Default: show full trajectory at final step
  timelineState.step = obs.length - 1;
  applyTimelineStep(timelineState.step, false);
  fitCurrentTrajectory();
}
