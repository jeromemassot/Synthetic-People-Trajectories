import { state } from "./state.js";
import { $, el } from "./utils.js";

export function renderMetrics() {
  const m = state.result.metrics;
  $("#mObs").textContent = m.n_observations;
  $("#mTrue").textContent = m.n_true_entities;
  $("#mPred").textContent = m.n_predicted_clusters;
  $("#mPrec").textContent = m.pairwise_precision.toFixed(3);
  $("#mRec").textContent = m.pairwise_recall.toFixed(3);
  $("#mF1").textContent = m.pairwise_f1.toFixed(3);

  const tb = $("#tokenCountBadge");
  if (tb) {
    const cnt = m.token_anchored_pairs !== undefined ? m.token_anchored_pairs : 0;
    tb.textContent = state.usePersistentTokens
      ? `(${cnt} pairs anchored)`
      : `(${cnt} pairs present, disabled)`;
    tb.style.color = state.usePersistentTokens ? "var(--color-accent, #2563eb)" : "var(--color-muted, #888)";
  }
}

function addRow(dl, label, value) {
  const row = el("div");
  row.appendChild(el("dt", null, label));
  row.appendChild(el("dd", null, String(value)));
  dl.appendChild(row);
}

export function renderEntities() {
  const list = $("#entityList");
  list.innerHTML = "";
  const entities = state.result.entities;

  // detect under-merge: a true entity spread across >1 predicted cluster
  const truthToClusters = new Map();
  entities.forEach((e) => {
    e.ground_truth_entities.forEach((t) => {
      if (!truthToClusters.has(t)) truthToClusters.set(t, new Set());
      truthToClusters.get(t).add(e.cluster_id);
    });
  });
  const split = [...truthToClusters.entries()].filter(([, cs]) => cs.size > 1);
  const warn = $("#splitWarning");
  if (split.length) {
    warn.hidden = false;
    warn.textContent = `Under-merge detected: ${split.length} true entit${split.length === 1 ? "y is" : "ies are"} ` +
      `split across multiple clusters (${split.map(([t, cs]) => `${t}→${[...cs].join(",")}`).join("; ")}). Try lowering the threshold.`;
  } else {
    warn.hidden = true;
  }

  entities.forEach((e) => {
    const card = el("div", "entity-card" + (e.is_pure ? "" : " mixed"));
    const title = el("h3");
    title.textContent = e.cluster_id;
    const badge = el("span", "badge" + (e.is_pure ? "" : " bad"),
      e.is_pure ? "pure" : `mixed ×${e.ground_truth_entities.length}`);
    title.appendChild(badge);
    card.appendChild(title);

    const dl = el("dl");
    addRow(dl, "Observations", e.size);
    addRow(dl, "Names seen", e.names_seen.join(" / "));
    addRow(dl, "Cities", e.cities_seen.join(", "));
    if (e.emails_seen && e.emails_seen.length) addRow(dl, "Emails", e.emails_seen.join(", "));
    if (e.phones_seen && e.phones_seen.length) addRow(dl, "Phones", e.phones_seen.join(", "));
    addRow(dl, "Date span", `${e.date_span[0]} → ${e.date_span[1]}`);
    if (state.showTruth) addRow(dl, "Ground truth", e.ground_truth_entities.join(", "));
    card.appendChild(dl);

    list.appendChild(card);
  });
}

export function renderPairs() {
  const body = $("#pairsBody");
  body.innerHTML = "";
  const minScore = parseFloat($("#pairMinScore").value || 0);
  const onlyLinked = $("#pairOnlyLinked").checked;
  const onlyBlocked = $("#pairOnlyBlocked").checked;
  const onlyToken = state.pairOnlyToken;

  const rows = state.result.pairs.filter((p) => {
    if (p.score < minScore) return false;
    if (onlyLinked && !p.linked) return false;
    if (onlyBlocked && !p.hard_block) return false;
    if (onlyToken && !p.features.token_shared) return false;
    return true;
  }).sort((a, b) => b.score - a.score);

  $("#pairCount").textContent = `${rows.length} / ${state.result.pairs.length} pairs shown`;

  const frag = document.createDocumentFragment();
  rows.slice(0, 500).forEach((p) => {
    const tr = document.createElement("tr");
    const f = p.features;
    tr.className = p.hard_block ? "blocked" : (f.dob_conflict ? "blocked dob-conflict" : (p.linked ? "linked" : ""));
    let status = p.hard_block ? "hard-blocked" : (f.dob_conflict ? "dob-conflict" : (p.linked ? "linked" : "candidate"));
    if (p.linked && f.token_shared) {
      status = state.usePersistentTokens ? "linked (token)" : "linked";
    }

    if (f.token_shared) {
      tr.title = state.usePersistentTokens
        ? "Anchored by persistent hardware/ad digital token"
        : "Persistent digital token present on observations, but disabled by controls";
    }

    const coocText = f.token_shared
      ? (state.usePersistentTokens ? `${f.cooccurrence.toFixed(2)} 🔑` : `${f.cooccurrence.toFixed(2)} (no token)`)
      : f.cooccurrence.toFixed(2);

    const cells = [
      p.score.toFixed(3),
      p.observation_id_i, p.observation_id_j,
      f.first_name_sim.toFixed(2), f.last_name_sim.toFixed(2),
      f.dob_conflict ? "conflict" : f.dob_sim.toFixed(2),
      f.email_sim !== undefined ? f.email_sim.toFixed(2) : "–",
      f.phone_sim !== undefined ? f.phone_sim.toFixed(2) : "–",
      f.spatial_locality !== undefined ? f.spatial_locality.toFixed(2) : (f.spatiotemporal_kernel !== undefined ? f.spatiotemporal_kernel.toFixed(2) : "–"),
      coocText,
      f.relocation_plausibility !== undefined ? f.relocation_plausibility.toFixed(2) : "–",
      status,
    ];
    cells.forEach((c) => {
      const td = document.createElement("td");
      td.textContent = c;
      tr.appendChild(td);
    });
    frag.appendChild(tr);
  });
  body.appendChild(frag);
}

export function renderObservationsTable() {
  const body = $("#obsBody");
  body.innerHTML = "";
  const frag = document.createDocumentFragment();
  state.observations
    .slice()
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .forEach((o) => {
      const tr = document.createElement("tr");
      const emailsStr = (o.emails && o.emails.length) ? o.emails.join(", ") : "–";
      const phonesStr = (o.phones && o.phones.length) ? o.phones.join(", ") : "–";
      const cells = [
        o.observation_id, o.timestamp, o.first_name, o.last_name,
        o.dob || "–", o.city, emailsStr, phonesStr,
        o.household_id || "–", o.employer_id || "–",
        o.persistent_token ? o.persistent_token.slice(0, 8) : "–",
        state.showTruth ? o.entity_id_truth : "hidden",
      ];
      cells.forEach((c) => {
        const td = document.createElement("td");
        td.textContent = c;
        tr.appendChild(td);
      });
      frag.appendChild(tr);
    });
  body.appendChild(frag);
}
