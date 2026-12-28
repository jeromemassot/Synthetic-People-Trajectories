import { buildPairMap, state } from "./state.js";
import { $, escapeHtml, fetchJSON, formatBytes, formatCount } from "./utils.js";

const generatorState = {
  mode: "live", // "live" or "batch"
  batchPollTimer: null,
};

const GENERATOR_PRESETS = {
  benchmark: {
    seed: 42,
    n_individuals: 30,
    gender: "both",
    obs_dist: "gaussian",
    mean_obs: 10.2,
    std_obs: 3.5,
    min_obs: 2,
    max_obs: 80,
    pct_never: 50,
    pct_county: 30,
    pct_state: 15,
    pct_cross_us: 5,
    mean_county_moves: 1.8,
    std_county_moves: 0.8,
    mean_state_moves: 2.2,
    std_state_moves: 0.9,
    mean_cross_moves: 3.1,
    std_cross_moves: 1.2,
    pct_household: 5.0,
    pct_collision: 2.0,
    include_phone_reallocation: true,
    enable_dob_noise: true,
    rate_dob_year_only: 0.10,
    rate_dob_year_month: 0.10,
    rate_dob_shift: 0.12,
    drop_dob_rate: 0.12,
    enable_name_noise: true,
    rate_first_noise: 0.35,
    rate_last_noise: 0.15,
    drop_address_rate: 0.10,
    drop_phone_rate: 0.08,
    drop_email_rate: 0.08,
    token_rate: 0.60,
    employer_rate: 0.70,
  },
  clean: {
    seed: 42,
    n_individuals: 30,
    gender: "both",
    obs_dist: "gaussian",
    mean_obs: 10.2,
    std_obs: 3.5,
    min_obs: 2,
    max_obs: 80,
    pct_never: 50,
    pct_county: 30,
    pct_state: 15,
    pct_cross_us: 5,
    mean_county_moves: 1.8,
    std_county_moves: 0.8,
    mean_state_moves: 2.2,
    std_state_moves: 0.9,
    mean_cross_moves: 3.1,
    std_cross_moves: 1.2,
    pct_household: 5.0,
    pct_collision: 2.0,
    include_phone_reallocation: true,
    enable_dob_noise: false,
    rate_dob_year_only: 0.0,
    rate_dob_year_month: 0.0,
    rate_dob_shift: 0.0,
    drop_dob_rate: 0.0,
    enable_name_noise: false,
    rate_first_noise: 0.0,
    rate_last_noise: 0.0,
    drop_address_rate: 0.0,
    drop_phone_rate: 0.0,
    drop_email_rate: 0.0,
    token_rate: 0.80,
    employer_rate: 0.80,
  },
  challenging: {
    seed: 42,
    n_individuals: 30,
    gender: "both",
    obs_dist: "negbinom",
    mean_obs: 12.0,
    std_obs: 6.0,
    min_obs: 1,
    max_obs: 100,
    pct_never: 35,
    pct_county: 35,
    pct_state: 20,
    pct_cross_us: 10,
    mean_county_moves: 2.2,
    std_county_moves: 1.0,
    mean_state_moves: 2.8,
    std_state_moves: 1.2,
    mean_cross_moves: 4.0,
    std_cross_moves: 1.5,
    pct_household: 8.0,
    pct_collision: 4.0,
    include_phone_reallocation: true,
    enable_dob_noise: true,
    rate_dob_year_only: 0.20,
    rate_dob_year_month: 0.20,
    rate_dob_shift: 0.24,
    drop_dob_rate: 0.20,
    enable_name_noise: true,
    rate_first_noise: 0.50,
    rate_last_noise: 0.30,
    drop_address_rate: 0.20,
    drop_phone_rate: 0.18,
    drop_email_rate: 0.18,
    token_rate: 0.40,
    employer_rate: 0.50,
  },
  high_mobility: {
    seed: 42,
    n_individuals: 30,
    gender: "both",
    obs_dist: "gaussian",
    mean_obs: 12.0,
    std_obs: 4.0,
    min_obs: 3,
    max_obs: 80,
    pct_never: 15,
    pct_county: 35,
    pct_state: 30,
    pct_cross_us: 20,
    mean_county_moves: 2.0,
    std_county_moves: 0.9,
    mean_state_moves: 3.0,
    std_state_moves: 1.1,
    mean_cross_moves: 4.5,
    std_cross_moves: 1.5,
    pct_household: 5.0,
    pct_collision: 3.0,
    include_phone_reallocation: true,
    enable_dob_noise: true,
    rate_dob_year_only: 0.10,
    rate_dob_year_month: 0.10,
    rate_dob_shift: 0.12,
    drop_dob_rate: 0.12,
    enable_name_noise: true,
    rate_first_noise: 0.35,
    rate_last_noise: 0.15,
    drop_address_rate: 0.10,
    drop_phone_rate: 0.08,
    drop_email_rate: 0.08,
    token_rate: 0.60,
    employer_rate: 0.70,
  },
  massive_100k: {
    seed: 42,
    n_individuals: 100000,
    gender: "both",
    obs_dist: "gaussian",
    mean_obs: 10.0,
    std_obs: 3.5,
    min_obs: 2,
    max_obs: 80,
    pct_never: 50,
    pct_county: 30,
    pct_state: 15,
    pct_cross_us: 5,
    mean_county_moves: 1.8,
    std_county_moves: 0.8,
    mean_state_moves: 2.2,
    std_state_moves: 0.9,
    mean_cross_moves: 3.1,
    std_cross_moves: 1.2,
    pct_household: 5.0,
    pct_collision: 2.0,
    include_phone_reallocation: true,
    enable_dob_noise: true,
    rate_dob_year_only: 0.10,
    rate_dob_year_month: 0.10,
    rate_dob_shift: 0.12,
    drop_dob_rate: 0.12,
    enable_name_noise: true,
    rate_first_noise: 0.35,
    rate_last_noise: 0.15,
    drop_address_rate: 0.10,
    drop_phone_rate: 0.08,
    drop_email_rate: 0.08,
    token_rate: 0.60,
    employer_rate: 0.70,
  },
  small: {
    seed: 42,
    n_individuals: 15,
    gender: "both",
    obs_dist: "gaussian",
    mean_obs: 10.0,
    std_obs: 3.0,
    min_obs: 2,
    max_obs: 40,
    pct_never: 50,
    pct_county: 30,
    pct_state: 15,
    pct_cross_us: 5,
    mean_county_moves: 1.5,
    std_county_moves: 0.6,
    mean_state_moves: 2.0,
    std_state_moves: 0.8,
    mean_cross_moves: 2.5,
    std_cross_moves: 1.0,
    pct_household: 6.0,
    pct_collision: 3.0,
    include_phone_reallocation: true,
    enable_dob_noise: true,
    rate_dob_year_only: 0.10,
    rate_dob_year_month: 0.10,
    rate_dob_shift: 0.12,
    drop_dob_rate: 0.12,
    enable_name_noise: true,
    rate_first_noise: 0.35,
    rate_last_noise: 0.15,
    drop_address_rate: 0.10,
    drop_phone_rate: 0.08,
    drop_email_rate: 0.08,
    token_rate: 0.60,
    employer_rate: 0.70,
  },
};

function balanceRelocationTiers(changedKey) {
  const keys = ["pct_never", "pct_county", "pct_state", "pct_cross_us"];
  const sliderChanged = $(`#gen_${changedKey}`);
  if (!sliderChanged) return;

  let v = Math.max(0, Math.min(100, parseInt(sliderChanged.value, 10) || 0));
  sliderChanged.value = v;

  const otherKeys = keys.filter((k) => k !== changedKey);
  const rem = 100 - v;
  const otherSum = otherKeys.reduce((acc, k) => acc + (parseInt($(`#gen_${k}`)?.value, 10) || 0), 0);

  if (otherSum <= 0) {
    const each = Math.floor(rem / otherKeys.length);
    otherKeys.forEach((k, idx) => {
      const elem = $(`#gen_${k}`);
      if (elem) elem.value = idx === otherKeys.length - 1 ? rem - each * (otherKeys.length - 1) : each;
    });
  } else {
    let allocated = 0;
    otherKeys.forEach((k, idx) => {
      const elem = $(`#gen_${k}`);
      if (!elem) return;
      if (idx === otherKeys.length - 1) {
        elem.value = Math.max(0, rem - allocated);
      } else {
        const current = parseInt(elem.value, 10) || 0;
        const share = Math.round((current / otherSum) * rem);
        elem.value = Math.max(0, Math.min(rem, share));
        allocated += parseInt(elem.value, 10);
      }
    });
  }
  updateGeneratorLabels();
}

function logGamma(z) {
  if (z <= 0) return 0;
  const c = [
    57.1562356658629235,
    -59.5979603554754912,
    14.1360979747417471,
    -0.491913816097620199,
    0.339946499848118887e-4,
    0.465236289270485756e-4,
    -0.983744753048795646e-4,
    0.158088703224378388e-3,
    -0.210264441724104883e-3,
    0.217439618115212643e-3,
    -0.164318106536763890e-3,
    0.844182239838527433e-4,
    -0.261908384015814087e-4,
    0.368991826595316234e-5,
  ];
  let x = 0.99999999999999709182;
  for (let i = 0; i < c.length; i++) {
    x += c[i] / (z + i + 1);
  }
  const t = z + c.length - 0.5;
  return 0.91893853320467274178 + (z + 0.5) * Math.log(t) - t + Math.log(x) - Math.log(z);
}

function computeDistributionPMF(distType, mean, std, kMin, kMax) {
  let maxK = Math.max(25, Math.ceil(mean + 3.2 * Math.max(1, std)));
  if (kMax < 150) {
    maxK = Math.max(maxK, Math.min(100, kMax + 2));
  }
  maxK = Math.min(120, Math.max(maxK, kMin + 15));

  const pmf = [];
  let sum = 0;

  for (let k = 0; k <= maxK; k++) {
    let p = 0;
    if (k >= kMin && k <= kMax) {
      if (distType === "gaussian") {
        const s = Math.max(0.1, std);
        const z = (k - mean) / s;
        p = Math.exp(-0.5 * z * z);
      } else if (distType === "negbinom") {
        const variance = Math.max(mean * 1.05, std * std);
        const p_succ = mean / variance;
        const r = (mean * mean) / (variance - mean);
        p = Math.exp(logGamma(k + r) - logGamma(k + 1) - logGamma(r) + r * Math.log(p_succ) + k * Math.log(1 - p_succ));
      } else if (distType === "lognormal") {
        if (k > 0) {
          const v = std * std;
          const m = Math.max(0.1, mean);
          const sigmaL = Math.sqrt(Math.log(1 + v / (m * m)));
          const muL = Math.log(m) - 0.5 * sigmaL * sigmaL;
          const z = (Math.log(k) - muL) / sigmaL;
          p = (1 / (k * sigmaL)) * Math.exp(-0.5 * z * z);
        }
      } else if (distType === "uniform") {
        p = 1.0;
      } else if (distType === "fixed") {
        p = (k === Math.round(mean)) ? 1.0 : 0.0;
      }
    }
    if (isNaN(p) || !isFinite(p) || p < 0) p = 0;
    pmf.push({ k, p });
    sum += p;
  }

  if (sum > 0) {
    for (const d of pmf) d.p /= sum;
  }

  return { pmf, maxK };
}

function renderDistributionViewer() {
  const svg = $("#distViewerSvg");
  if (!svg) return;

  const distType = $("#gen_obs_dist")?.value || "gaussian";
  const mean = parseFloat($("#gen_mean_obs")?.value || 10.2);
  const std = parseFloat($("#gen_std_obs")?.value || 3.5);
  const kMin = parseInt($("#gen_min_obs")?.value || 2, 10);
  const kMax = parseInt($("#gen_max_obs")?.value || 80, 10);

  const { pmf, maxK } = computeDistributionPMF(distType, mean, std, kMin, kMax);

  let modeK = kMin;
  let maxP = 0;
  pmf.forEach((d) => {
    if (d.p > maxP) {
      maxP = d.p;
      modeK = d.k;
    }
  });

  let cum = 0;
  let ciLow = kMin;
  let ciHigh = maxK;
  let foundLow = false;
  for (const d of pmf) {
    cum += d.p;
    if (!foundLow && cum >= 0.025) {
      ciLow = d.k;
      foundLow = true;
    }
    if (cum >= 0.975) {
      ciHigh = d.k;
      break;
    }
  }

  const statsEl = $("#distViewerStats");
  if (statsEl) {
    if (distType === "fixed") {
      statsEl.textContent = `Fixed: k = ${Math.round(mean)} obs`;
    } else if (distType === "uniform") {
      statsEl.textContent = `Uniform: [${kMin}, ${kMax}] · E[K] = ${mean.toFixed(1)}`;
    } else {
      statsEl.textContent = `Mode: ${modeK} · 95% CI: [${ciLow}, ${ciHigh}]`;
    }
  }

  const vbW = 340;
  const vbH = 140;
  const padL = 28;
  const padR = 14;
  const padT = 20;
  const padB = 22;
  const plotW = vbW - padL - padR;
  const plotH = vbH - padT - padB;

  const yMax = Math.max(0.05, maxP * 1.25);
  const xCoord = (k) => padL + (k / maxK) * plotW;
  const yCoord = (p) => padT + plotH - (Math.min(yMax, p) / yMax) * plotH;

  let areaPath = `M ${xCoord(0)} ${padT + plotH}`;
  let strokePath = `M ${xCoord(0)} ${yCoord(pmf[0].p)}`;
  for (let i = 0; i < pmf.length; i++) {
    const x = xCoord(pmf[i].k);
    const y = yCoord(pmf[i].p);
    areaPath += ` L ${x} ${y}`;
    if (i > 0) strokePath += ` L ${x} ${y}`;
  }
  areaPath += ` L ${xCoord(pmf[pmf.length - 1].k)} ${padT + plotH} Z`;

  const barW = Math.max(2, Math.min(8, (plotW / (maxK + 1)) * 0.75));
  let barsHtml = "";
  pmf.forEach((d) => {
    if (d.p > 0.002) {
      const x = xCoord(d.k) - barW / 2;
      const y = yCoord(d.p);
      const h = padT + plotH - y;
      barsHtml += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="var(--accent)" opacity="0.32" />`;
    }
  });

  const meanX = xCoord(Math.min(maxK, Math.max(0, mean)));
  const meanMarkerHtml = `
    <line x1="${meanX.toFixed(1)}" y1="${padT}" x2="${meanX.toFixed(1)}" y2="${padT + plotH}" stroke="var(--warn)" stroke-width="1.6" stroke-dasharray="3,3" />
    <text x="${meanX.toFixed(1)}" y="${padT - 5}" fill="var(--warn)" font-size="9" font-weight="700" text-anchor="middle">&mu;=${mean.toFixed(1)}</text>
  `;

  let truncHtml = "";
  if (kMin > 0) {
    const minX = xCoord(kMin);
    truncHtml += `<line x1="${minX.toFixed(1)}" y1="${padT + 8}" x2="${minX.toFixed(1)}" y2="${padT + plotH}" stroke="var(--bad)" stroke-width="1.2" stroke-dasharray="2,2" opacity="0.85" />
    <text x="${minX.toFixed(1)}" y="${padT + 6}" fill="var(--bad)" font-size="8" font-weight="600" text-anchor="middle">k_min</text>`;
  }
  if (kMax < maxK) {
    const maxX = xCoord(kMax);
    truncHtml += `<line x1="${maxX.toFixed(1)}" y1="${padT + 8}" x2="${maxX.toFixed(1)}" y2="${padT + plotH}" stroke="var(--bad)" stroke-width="1.2" stroke-dasharray="2,2" opacity="0.85" />
    <text x="${maxX.toFixed(1)}" y="${padT + 6}" fill="var(--bad)" font-size="8" font-weight="600" text-anchor="middle">k_max</text>`;
  }

  const tickStep = maxK <= 30 ? 5 : maxK <= 60 ? 10 : 20;
  let ticksHtml = "";
  for (let k = 0; k <= maxK; k += tickStep) {
    const x = xCoord(k);
    ticksHtml += `
      <line x1="${x.toFixed(1)}" y1="${padT + plotH}" x2="${x.toFixed(1)}" y2="${padT + plotH + 4}" stroke="var(--border)" stroke-width="1" />
      <text x="${x.toFixed(1)}" y="${padT + plotH + 14}" fill="var(--muted)" font-size="8" text-anchor="middle">${k}</text>
    `;
  }

  svg.innerHTML = `
    <defs>
      <linearGradient id="distGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.4" />
        <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.03" />
      </linearGradient>
    </defs>
    <line x1="${padL}" y1="${padT + plotH}" x2="${padL + plotW}" y2="${padT + plotH}" stroke="var(--border)" stroke-width="1.2" />
    ${ticksHtml}
    ${barsHtml}
    <path d="${areaPath}" fill="url(#distGrad)" />
    <path d="${strokePath}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
    ${truncHtml}
    ${meanMarkerHtml}
  `;

  svg.onmousemove = (e) => {
    const rect = svg.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * vbW;
    const k = Math.round(((relX - padL) / plotW) * maxK);
    const tt = $("#distViewerTooltip");
    if (tt && k >= 0 && k < pmf.length) {
      const item = pmf[k];
      const pct = item ? (item.p * 100).toFixed(1) : "0.0";
      tt.textContent = `k = ${k} obs: ${pct}%`;
      tt.hidden = false;
    }
  };
  svg.onmouseleave = () => {
    const tt = $("#distViewerTooltip");
    if (tt) tt.hidden = true;
  };
}

function updateGeneratorLabels() {
  const setVal = (id, val) => {
    const elem = $(`#${id}`);
    if (elem) elem.textContent = val;
  };
  const getNum = (id) => parseFloat($(`#${id}`)?.value || 0);

  const n = parseInt($("#gen_n_individuals")?.value || 30, 10);
  setVal("gen_n_individuals_val", n.toLocaleString());

  document.querySelectorAll(".gen-pill-btn").forEach((pill) => {
    pill.classList.toggle("active", parseInt(pill.dataset.n, 10) === n);
  });

  const meanObs = getNum("gen_mean_obs");
  setVal("gen_mean_obs_val", meanObs.toFixed(1));
  setVal("gen_std_obs_val", getNum("gen_std_obs").toFixed(1));

  const pNever = getNum("gen_pct_never");
  const pCounty = getNum("gen_pct_county");
  const pState = getNum("gen_pct_state");
  const pCross = getNum("gen_pct_cross_us");

  setVal("gen_pct_never_val", `${pNever}%`);
  setVal("gen_pct_county_val", `${pCounty}%`);
  setVal("gen_pct_state_val", `${pState}%`);
  setVal("gen_pct_cross_us_val", `${pCross}%`);

  const barNever = $("#relocBarNever");
  if (barNever) {
    barNever.style.width = `${pNever}%`;
    barNever.textContent = pNever > 5 ? `${pNever}%` : "";
    barNever.title = `Tier 0: Non-Movers (${pNever}%)`;
  }
  const barCounty = $("#relocBarCounty");
  if (barCounty) {
    barCounty.style.width = `${pCounty}%`;
    barCounty.textContent = pCounty > 5 ? `${pCounty}%` : "";
    barCounty.title = `Tier 1: Intra-County (${pCounty}%)`;
  }
  const barState = $("#relocBarState");
  if (barState) {
    barState.style.width = `${pState}%`;
    barState.textContent = pState > 5 ? `${pState}%` : "";
    barState.title = `Tier 2: Intra-State (${pState}%)`;
  }
  const barCross = $("#relocBarCross");
  if (barCross) {
    barCross.style.width = `${pCross}%`;
    barCross.textContent = pCross > 5 ? `${pCross}%` : "";
    barCross.title = `Tier 3: Cross-US (${pCross}%)`;
  }

  const pctHh = getNum("gen_pct_household");
  setVal("gen_pct_household_val", `${pctHh.toFixed(1)}%`);

  const pctColl = getNum("gen_pct_collision");
  setVal("gen_pct_collision_val", `${pctColl.toFixed(1)}%`);

  const pct = (id) => `${Math.round(getNum(id) * 100)}%`;
  setVal("gen_rate_dob_year_only_val", pct("gen_rate_dob_year_only"));
  setVal("gen_rate_dob_year_month_val", pct("gen_rate_dob_year_month"));
  setVal("gen_rate_dob_shift_val", pct("gen_rate_dob_shift"));
  setVal("gen_drop_dob_rate_val", pct("gen_drop_dob_rate"));

  setVal("gen_rate_first_noise_val", pct("gen_rate_first_noise"));
  setVal("gen_rate_last_noise_val", pct("gen_rate_last_noise"));
  setVal("gen_drop_address_rate_val", pct("gen_drop_address_rate"));
  setVal("gen_drop_phone_rate_val", pct("gen_drop_phone_rate"));
  setVal("gen_drop_email_rate_val", pct("gen_drop_email_rate"));

  setVal("gen_token_rate_val", pct("gen_token_rate"));
  setVal("gen_employer_rate_val", pct("gen_employer_rate"));

  const totalEstObs = Math.round(n * meanObs);
  const isCsv = $("#gen_batch_format")?.value === "csv";
  const bytesPerRow = isCsv ? 85 : 190;
  const estBytes = totalEstObs * bytesPerRow;
  const estTimeSec = totalEstObs / 700000;
  const estTimeStr = estTimeSec < 0.1 ? "< 0.1s" : estTimeSec < 60 ? `${estTimeSec.toFixed(1)}s` : `${Math.floor(estTimeSec / 60)}m ${Math.round(estTimeSec % 60)}s`;

  setVal("genEstObsCount", `~${formatCount(totalEstObs)} obs`);
  setVal("genEstFileSize", `· ~${formatBytes(estBytes)}`);

  setVal("batchEstEntities", n.toLocaleString());
  setVal("batchEstObs", `~${formatCount(totalEstObs)} obs`);
  setVal("batchEstSize", `~${formatBytes(estBytes)}`);
  setVal("batchEstTime", estTimeStr);

  const warnEl = $("#genLiveScaleWarning");
  if (warnEl) {
    warnEl.hidden = (n <= 500 || generatorState.mode === "batch");
  }

  renderDistributionViewer();
}

function switchGeneratorMode(mode) {
  generatorState.mode = mode;
  const liveBtn = $("#genModeLiveBtn");
  const batchBtn = $("#genModeBatchBtn");
  const livePanel = $("#genLivePanel");
  const batchPanel = $("#genBatchPanel");

  if (liveBtn) liveBtn.classList.toggle("active", mode === "live");
  if (batchBtn) batchBtn.classList.toggle("active", mode === "batch");
  if (livePanel) livePanel.hidden = mode !== "live";
  if (batchPanel) batchPanel.hidden = mode !== "batch";
  updateGeneratorLabels();
}

function applyGeneratorPreset(presetKey) {
  const p = GENERATOR_PRESETS[presetKey];
  if (!p) return;

  for (const [key, val] of Object.entries(p)) {
    const elem = $(`#gen_${key}`);
    if (!elem) continue;
    if (elem.type === "checkbox") {
      elem.checked = Boolean(val);
    } else {
      elem.value = val;
    }
  }

  document.querySelectorAll(".gen-preset-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === presetKey);
  });

  if (presetKey === "massive_100k") {
    switchGeneratorMode("batch");
  }

  updateGeneratorLabels();
}

function gatherGeneratorPayload() {
  const isBenchmark = document.querySelector('.gen-preset-btn.active[data-preset="benchmark"]') !== null;
  const n = parseInt($("#gen_n_individuals")?.value || 30, 10);
  const meanObs = parseFloat($("#gen_mean_obs")?.value || 10.2);

  return {
    seed: parseInt($("#gen_seed")?.value || 42, 10),
    n_individuals: n,
    target_obs: (isBenchmark && n === 30) ? 306 : Math.round(n * meanObs),
    obs_distribution: $("#gen_obs_dist")?.value || "gaussian",
    mean_obs_per_person: meanObs,
    std_obs_per_person: parseFloat($("#gen_std_obs")?.value || 3.5),
    min_obs_per_person: parseInt($("#gen_min_obs")?.value || 2, 10),
    max_obs_per_person: parseInt($("#gen_max_obs")?.value || 80, 10),
    pct_never_moved: parseFloat($("#gen_pct_never")?.value || 50),
    pct_county_moved: parseFloat($("#gen_pct_county")?.value || 30),
    pct_state_moved: parseFloat($("#gen_pct_state")?.value || 15),
    pct_cross_us_moved: parseFloat($("#gen_pct_cross_us")?.value || 5),
    mean_county_moves: parseFloat($("#gen_mean_county_moves")?.value || 1.8),
    std_county_moves: parseFloat($("#gen_std_county_moves")?.value || 0.8),
    mean_state_moves: parseFloat($("#gen_mean_state_moves")?.value || 2.2),
    std_state_moves: parseFloat($("#gen_std_state_moves")?.value || 0.9),
    mean_cross_moves: parseFloat($("#gen_mean_cross_moves")?.value || 3.1),
    std_cross_moves: parseFloat($("#gen_std_cross_moves")?.value || 1.2),
    pct_household: parseFloat($("#gen_pct_household")?.value || 5.0),
    pct_collision: parseFloat($("#gen_pct_collision")?.value || 2.0),
    include_phone_reallocation: $("#gen_include_phone_reallocation")?.checked ?? true,
    enable_dob_noise: $("#gen_enable_dob_noise")?.checked ?? true,
    rate_dob_year_only: parseFloat($("#gen_rate_dob_year_only")?.value || 0.10),
    rate_dob_year_month: parseFloat($("#gen_rate_dob_year_month")?.value || 0.10),
    rate_dob_shift: parseFloat($("#gen_rate_dob_shift")?.value || 0.12),
    drop_dob_rate: parseFloat($("#gen_drop_dob_rate")?.value || 0.12),
    enable_name_noise: $("#gen_enable_name_noise")?.checked ?? true,
    rate_first_noise: parseFloat($("#gen_rate_first_noise")?.value || 0.35),
    rate_last_noise: parseFloat($("#gen_rate_last_noise")?.value || 0.15),
    drop_address_rate: parseFloat($("#gen_drop_address_rate")?.value || 0.10),
    drop_phone_rate: parseFloat($("#gen_drop_phone_rate")?.value || 0.08),
    drop_email_rate: parseFloat($("#gen_drop_email_rate")?.value || 0.08),
    token_rate: parseFloat($("#gen_token_rate")?.value || 0.60),
    employer_rate: parseFloat($("#gen_employer_rate")?.value || 0.70),
    gender: $("#gen_gender")?.value || "both",
    threshold: state.threshold,
    weights: state.weights,
    use_persistent_tokens: state.usePersistentTokens,
  };
}

async function pollBatchStatus() {
  try {
    const status = await fetchJSON("/api/generate/batch/status");
    if (!status) return;

    const progressWrap = $("#genBatchProgressWrap");
    const progressBar = $("#genBatchProgressBar");
    const progressPct = $("#batchProgressPct");
    const badge = $("#genBatchStatusBadge");
    const cancelBtn = $("#genBatchCancelBtn");
    const startBtn = $("#genBatchStartBtn");

    if (progressWrap) progressWrap.hidden = false;
    const pct = Math.min(100, Math.round(status.pct_complete || 0));
    if (progressBar) progressBar.style.width = `${pct}%`;
    if (progressPct) progressPct.textContent = `${pct}%`;

    const setVal = (id, val) => {
      const elem = $(`#${id}`);
      if (elem) elem.textContent = val;
    };

    setVal("batchProgEntities", `${(status.generated_individuals || 0).toLocaleString()} / ${(status.total_individuals || 0).toLocaleString()}`);
    setVal("batchProgObs", (status.generated_observations || 0).toLocaleString());
    setVal("batchProgRate", `${Math.round(status.rows_per_second || 0).toLocaleString()} rows/s`);
    setVal("batchProgElapsed", `${(status.elapsed_seconds || 0).toFixed(1)}s`);
    setVal("batchProgEta", (status.eta_seconds !== null && status.eta_seconds !== undefined) ? `${status.eta_seconds.toFixed(1)}s` : "--");

    if (status.status === "running") {
      if (badge) {
        badge.className = "gen-status-badge loading";
        badge.innerHTML = '<span class="pulse-indicator"></span> Streaming records…';
      }
      if (cancelBtn) cancelBtn.hidden = false;
      if (startBtn) startBtn.disabled = true;
    } else if (status.status === "completed") {
      clearInterval(generatorState.batchPollTimer);
      generatorState.batchPollTimer = null;
      if (badge) {
        badge.className = "gen-status-badge success";
        badge.textContent = `✓ Done (${(status.generated_observations || 0).toLocaleString()} rows)`;
      }
      if (cancelBtn) cancelBtn.hidden = true;
      if (startBtn) startBtn.disabled = false;

      const alertEl = $("#batchCompleteAlert");
      if (alertEl) {
        alertEl.hidden = false;
        alertEl.innerHTML = `✓ <strong>Streaming complete!</strong> Exported ${(status.generated_observations || 0).toLocaleString()} rows (${escapeHtml(formatBytes(status.file_size_bytes || 0))}) to <code>${escapeHtml(status.output_file)}</code> in ${(status.elapsed_seconds || 0).toFixed(2)}s (${Math.round(status.rows_per_second || 0).toLocaleString()} rows/sec).`;
      }
    } else if (status.status === "cancelled" || status.status === "failed") {
      clearInterval(generatorState.batchPollTimer);
      generatorState.batchPollTimer = null;
      if (badge) {
        badge.className = "gen-status-badge error";
        badge.textContent = status.status === "cancelled" ? "Cancelled" : `Error: ${status.error}`;
      }
      if (cancelBtn) cancelBtn.hidden = true;
      if (startBtn) startBtn.disabled = false;
    }
  } catch (err) {
    console.warn("pollBatchStatus error:", err);
  }
}

function renderGenSummary(summary, payload) {
  const section = $("#genSummarySection");
  const container = $("#genSummaryContent");
  if (!section || !container || !summary) return;

  const totalObs = summary.total_observations || 0;
  const totalEnt = summary.total_entities || 0;
  const dob = summary.dob_stats || {};
  const cov = summary.coverage || {};
  const tiers = summary.relocation_tiers || {};

  const pct = (cnt) => totalObs > 0 ? `${Math.round((cnt / totalObs) * 100)}%` : "0%";

  const tierBreakdown = (tiers.never !== undefined)
    ? `Stayers: ${tiers.never} · County: ${tiers.county} · State: ${tiers.state} · Cross-US: ${tiers.cross_us}`
    : `Cat 1: ${payload?.n_neighborhood || 0} · Cat 2: ${payload?.n_intrastate || 0} · Cat 3: ${payload?.n_interstate || 0}`;

  const confounderText = payload?.pct_household !== undefined
    ? `HH: ${payload.pct_household}% · Coll: ${payload.pct_collision}% · Recycled Phone: ${payload.include_phone_reallocation ? "Yes" : "No"}`
    : `HH: ${payload?.n_household_pairs || 0}p · Name: ${payload?.n_name_collision_pairs || 0}p · Phone: ${payload?.include_phone_reallocation ? "Yes" : "No"}`;

  container.innerHTML = `
    <div class="gen-summary-grid">
      <div class="gen-stat-card">
        <span class="gen-stat-label">Total Observations</span>
        <span class="gen-stat-value">${escapeHtml(totalObs.toLocaleString())}</span>
        <span class="gen-stat-sub">Across ${escapeHtml(totalEnt.toLocaleString())} latent individuals</span>
      </div>
      <div class="gen-stat-card">
        <span class="gen-stat-label">Mobility Breakdown</span>
        <span class="gen-stat-value">${escapeHtml(totalEnt.toLocaleString())} Entities</span>
        <span class="gen-stat-sub">${escapeHtml(tierBreakdown)}</span>
      </div>
      <div class="gen-stat-card">
        <span class="gen-stat-label">Confounder Footprint</span>
        <span class="gen-stat-value">${payload?.include_phone_reallocation ? "Adversarial Stress Active" : "Clean Pairs"}</span>
        <span class="gen-stat-sub">${escapeHtml(confounderText)}</span>
      </div>
      <div class="gen-stat-card">
        <span class="gen-stat-label">DOB Quality Mix</span>
        <span class="gen-stat-value">${escapeHtml(pct(dob.full))} Full Dates</span>
        <span class="gen-stat-sub">${escapeHtml(pct(dob.year_only))} Y · ${escapeHtml(pct(dob.year_month))} YM · ${escapeHtml(pct(dob.missing))} None</span>
      </div>
      <div class="gen-stat-card">
        <span class="gen-stat-label">Token Footprints</span>
        <span class="gen-stat-value">${escapeHtml(pct(cov.persistent_token_obs))}</span>
        <span class="gen-stat-sub">${escapeHtml((cov.persistent_token_obs || 0).toLocaleString())} sightings with token</span>
      </div>
      <div class="gen-stat-card">
        <span class="gen-stat-label">Employer Anchors</span>
        <span class="gen-stat-value">${escapeHtml(pct(cov.employer_obs))}</span>
        <span class="gen-stat-sub">${escapeHtml((cov.employer_obs || 0).toLocaleString())} sightings with employer ID</span>
      </div>
    </div>
  `;
  section.hidden = false;
}

export function bindGeneratorControls(onDatasetUpdated) {
  const genPanel = $("#tab-generator");
  if (!genPanel) return;

  $("#genModeLiveBtn")?.addEventListener("click", () => switchGeneratorMode("live"));
  $("#genModeBatchBtn")?.addEventListener("click", () => switchGeneratorMode("batch"));

  genPanel.querySelectorAll("input[type=range], input[type=number], select").forEach((input) => {
    input.addEventListener("input", updateGeneratorLabels);
  });

  genPanel.querySelectorAll(".gen-pill-btn").forEach((pill) => {
    pill.addEventListener("click", () => {
      const n = parseInt(pill.dataset.n, 10);
      const input = $("#gen_n_individuals");
      if (input) input.value = n;
      if (n > 1000 && generatorState.mode === "live") {
        switchGeneratorMode("batch");
      } else {
        updateGeneratorLabels();
      }
    });
  });

  ["pct_never", "pct_county", "pct_state", "pct_cross_us"].forEach((key) => {
    const elem = $(`#gen_${key}`);
    if (elem) {
      elem.addEventListener("input", () => balanceRelocationTiers(key));
    }
  });

  $("#genResetRelocBtn")?.addEventListener("click", () => {
    const setV = (k, v) => {
      const elem = $(`#gen_${k}`);
      if (elem) elem.value = v;
    };
    setV("pct_never", 50);
    setV("pct_county", 30);
    setV("pct_state", 15);
    setV("pct_cross_us", 5);
    updateGeneratorLabels();
  });

  $("#gen_obs_dist")?.addEventListener("change", (e) => {
    const wrap = $("#gen_std_obs_wrap");
    if (wrap) {
      wrap.style.opacity = e.target.value === "fixed" ? "0.3" : "1.0";
      wrap.style.pointerEvents = e.target.value === "fixed" ? "none" : "auto";
    }
    updateGeneratorLabels();
  });

  genPanel.querySelectorAll(".gen-preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      applyGeneratorPreset(btn.dataset.preset);
    });
  });

  const randSeedBtn = $("#genRandomSeedBtn");
  if (randSeedBtn) {
    randSeedBtn.addEventListener("click", () => {
      const seedInput = $("#gen_seed");
      if (seedInput) {
        seedInput.value = Math.floor(Math.random() * 90000) + 10000;
      }
    });
  }

  const resetBtn = $("#genResetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      applyGeneratorPreset("benchmark");
    });
  }

  async function saveDatasetAsJSON() {
    const data = state.observations;
    if (!data || !data.length) {
      alert("No observations available to export.");
      return;
    }
    const seed = $("#gen_seed")?.value || 42;
    const count = data.length;
    const filename = `trajectories_dataset_seed${seed}_${count}obs.json`;
    const jsonStr = JSON.stringify(data, null, 2);

    if (typeof window.showSaveFilePicker === "function") {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: filename,
          types: [
            {
              description: "JSON Dataset (*.json)",
              accept: { "application/json": [".json"] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(jsonStr);
        await writable.close();
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          return;
        }
        console.warn("showSaveFilePicker failed, falling back to download link:", err);
      }
    }

    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  $("#genSaveJsonBtn")?.addEventListener("click", saveDatasetAsJSON);
  $("#genSummarySaveBtn")?.addEventListener("click", saveDatasetAsJSON);

  $("#genGoEntitiesBtn")?.addEventListener("click", () => {
    const tab = document.querySelector('.tab[data-tab="entities"]');
    if (tab) tab.click();
  });
  $("#genGoMapBtn")?.addEventListener("click", () => {
    const tab = document.querySelector('.tab[data-tab="map"]');
    if (tab) tab.click();
  });

  const genBtn = $("#genGenerateBtn");
  const statusBadge = $("#genStatusBadge");

  if (genBtn) {
    genBtn.addEventListener("click", async () => {
      const payload = gatherGeneratorPayload();

      genBtn.disabled = true;
      genBtn.textContent = "Generating dataset…";
      if (statusBadge) {
        statusBadge.className = "gen-status-badge loading";
        statusBadge.innerHTML = '<span class="pulse-indicator"></span> Generating dataset…';
      }

      try {
        const res = await fetchJSON("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (res.error) throw new Error(res.error);

        state.observations = res.observations;
        state.obsById.clear();
        state.observations.forEach((o) => state.obsById.set(o.observation_id, o));
        state.result = res.result;

        buildPairMap();
        $("#statusBadge").textContent = `${state.observations.length} observations · ` +
          `${res.result.entities.length} resolved entities`;
        if (onDatasetUpdated) onDatasetUpdated();

        if (statusBadge) {
          statusBadge.className = "gen-status-badge success";
          statusBadge.textContent = `✓ Generated ${res.observations.length} observations (${res.summary.total_entities} entities)`;
        }

        renderGenSummary(res.summary, payload);
      } catch (err) {
        if (statusBadge) {
          statusBadge.className = "gen-status-badge error";
          statusBadge.textContent = `Error: ${err.message}`;
        }
      } finally {
        genBtn.disabled = false;
        genBtn.textContent = "⚡ Generate & Reload Dataset";
      }
    });
  }

  const previewBtn = $("#genBatchPreviewBtn");
  if (previewBtn) {
    previewBtn.addEventListener("click", async () => {
      const payload = gatherGeneratorPayload();
      payload.target_preview_obs = 300;
      previewBtn.disabled = true;
      previewBtn.textContent = "Sampling preview…";
      const badge = $("#genBatchStatusBadge");
      if (badge) {
        badge.className = "gen-status-badge loading";
        badge.innerHTML = '<span class="pulse-indicator"></span> Sampling preview…';
      }

      try {
        const res = await fetchJSON("/api/generate/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.error) throw new Error(res.error);

        state.observations = res.observations;
        state.obsById.clear();
        state.observations.forEach((o) => state.obsById.set(o.observation_id, o));
        state.result = res.result;

        buildPairMap();
        $("#statusBadge").textContent = `${state.observations.length} observations (stratified preview) · ` +
          `${res.result.entities.length} resolved entities`;
        if (onDatasetUpdated) onDatasetUpdated();

        if (badge) {
          badge.className = "gen-status-badge success";
          badge.textContent = `✓ Sampled ${res.observations.length} obs & mapped`;
        }

        const mapTab = document.querySelector('.tab[data-tab="map"]');
        if (mapTab) mapTab.click();
      } catch (err) {
        if (badge) {
          badge.className = "gen-status-badge error";
          badge.textContent = `Error: ${err.message}`;
        }
      } finally {
        previewBtn.disabled = false;
        previewBtn.textContent = "👁 Sample & Preview in Map";
      }
    });
  }

  const batchStartBtn = $("#genBatchStartBtn");
  if (batchStartBtn) {
    batchStartBtn.addEventListener("click", async () => {
      const payload = gatherGeneratorPayload();
      payload.output_path = $("#gen_batch_path")?.value || "backend/data/massive_synthetic.jsonl";
      payload.format = $("#gen_batch_format")?.value || "jsonl";

      batchStartBtn.disabled = true;
      const cancelBtn = $("#genBatchCancelBtn");
      if (cancelBtn) cancelBtn.hidden = false;
      const alertEl = $("#batchCompleteAlert");
      if (alertEl) alertEl.hidden = true;

      const badge = $("#genBatchStatusBadge");
      if (badge) {
        badge.className = "gen-status-badge loading";
        badge.innerHTML = '<span class="pulse-indicator"></span> Starting streaming job…';
      }

      try {
        const res = await fetchJSON("/api/generate/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.error) throw new Error(res.error);

        if (generatorState.batchPollTimer) clearInterval(generatorState.batchPollTimer);
        generatorState.batchPollTimer = setInterval(pollBatchStatus, 350);
        pollBatchStatus();
      } catch (err) {
        if (badge) {
          badge.className = "gen-status-badge error";
          badge.textContent = `Error: ${err.message}`;
        }
        batchStartBtn.disabled = false;
        if (cancelBtn) cancelBtn.hidden = true;
      }
    });
  }

  const batchCancelBtn = $("#genBatchCancelBtn");
  if (batchCancelBtn) {
    batchCancelBtn.addEventListener("click", async () => {
      try {
        await fetchJSON("/api/generate/batch/cancel", { method: "POST", body: "{}" });
        if (generatorState.batchPollTimer) clearInterval(generatorState.batchPollTimer);
        generatorState.batchPollTimer = null;
        pollBatchStatus();
      } catch (err) {
        console.warn("Cancel failed:", err);
      }
    });
  }

  updateGeneratorLabels();
}
