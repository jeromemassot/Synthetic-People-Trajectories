# Trajectories — Current Codebase Analysis & Release Readiness

**Date:** 2026-12-28  
**Scope:** Full-repository technical assessment of the current codebase, topic quality scorecard (0–5), and public release readiness evaluation.

---

## 1. Executive Summary & Architecture

**Trajectories** is a zero-dependency temporal entity resolution engine and interactive web application built on the Python 3.8+ Standard Library and vanilla ES-module JavaScript. It reconstructs individual human trajectories from noisy, discontinuously timestamped observations while enforcing biological and physical constraints.

### Current Repository Layout

```text
Synthetic-People-Trajectories/
├── .github/workflows/ci.yml       # Automated unittest CI (Python 3.8 & 3.12)
├── backend/
│   ├── resolution.py              # 842 lines — Core 4-stage entity resolution engine
│   ├── server.py                  # 296 lines — ThreadingHTTPServer API & static server
│   ├── data_gen.py                # 1,391 lines — Parameterized synthetic population generator
│   ├── massive_gen.py             # 944 lines — O(1)-memory streaming JSONL/CSV batch generator
│   ├── data/
│   │   └── mock_observations.json # Pre-generated benchmark dataset (306 obs, 30 entities)
│   └── tests/
│       ├── test_resolution.py     # 480 lines — String, spatial, DOB, clustering & F1 tests
│       ├── test_data_gen.py       # 110 lines — Generator parameterization & summary tests
│       ├── test_distributions.py  # 463 lines — Mobility tiers, gender, address & batch tests
│       └── test_server.py         # 180 lines — Ephemeral HTTP API & security tests
├── frontend/
│   ├── index.html                 # 670 lines — Single-page shell (Leaflet 1.9.4 w/ SRI)
│   ├── styles.css                 # 1,655 lines — Responsive light/dark theme styling
│   ├── app.js                     # 173 lines — ES-module entrypoint & tab/control wiring
│   └── js/
│       ├── utils.js               # 73 lines — DOM helpers, escapeHtml, formatting
│       ├── state.js               # 32 lines — Shared UI & resolution state
│       ├── theme.js               # 65 lines — System/Light/Dark mode & map tile switching
│       ├── tables.js              # 162 lines — Entities, candidate pairs & observations tables
│       ├── map.js                 # 781 lines — Leaflet trajectory map & timeline player
│       └── generator.js           # 1,078 lines — Interactive generator & streaming batch UI
├── documentation/
│   ├── DataGeneration.md          # Mobility archetypes, confounders & noise modeling
│   ├── DateOfBirth.md             # DOB noise & boundary-tolerance design
│   ├── RelocationBehavior.md      # Dual-regime spatial locality & relocation plausibility
│   └── codebase-analysis.md       # This document
├── CONTRIBUTING.md                # Contributor setup, test & PR guidelines
├── LICENSE                        # Apache License 2.0
├── README.md                      # Project overview, methodology & quick start
└── SECURITY.md                    # Synthetic data scope & vulnerability reporting policy
```

---

## 2. Technical Assessment by Layer

### 2.1 Algorithmic Core ([`backend/resolution.py`](../backend/resolution.py))
- **Multi-Key Blocking**: Buckets records by phonetic name (`soundex(first), soundex(last)`), birth year + first-name Soundex, `household_id`, `persistent_token`, normalized `emails`, and `phones`.
- **Pairwise Evidence Scoring**: Combines Jaro-Winkler + Soundex + nickname equivalence, boundary-tolerant DOB scoring (exact, `YYYY-MM`, `YYYY`, $\pm 1\text{–}2$ day shifts, month/year boundaries), accumulative email matching, time-decayed phone matching ($\tau_{\text{phone}} = 730\text{ days}$), dual-regime spatial locality/relocation plausibility, and co-occurrence context through a logistic model.
- **Constrained Clustering**: Greedy Union-Find sorted by descending pair score with transitive cannot-link enforcement (`hard_blocks`) for both confirmed DOB conflicts and same-day distant-city kinematic violations ($d > 50\text{ km}, \Delta t = 0$).
- **Performance**: Precomputes invariant pairwise features (`extract_all_candidate_features`) so live threshold/weight adjustments run in $<15\text{ ms}$, uses an `accepted_set` (`(i, j)` tuple set) for $O(1)$ link-status lookup, and evaluates precision/recall/$F_1$ in $O(N)$ via contingency tables.

### 2.2 Synthetic Data Generation ([`backend/data_gen.py`](../backend/data_gen.py), [`backend/massive_gen.py`](../backend/massive_gen.py))
- Models neighborhood stayers, intra-state movers, and inter-state migrators alongside household pairs, name collisions, recycled phone numbers, marriage/divorce surname transitions, and realistic DOB/name/field-drop noise.
- `massive_gen.py` streams JSONL and CSV datasets to disk with $O(1)$ worker memory and supports statistical observation-count distributions (Truncated Gaussian, Negative Binomial, Log-Normal, Uniform).
- Uses portable `Path(__file__).resolve().parent` paths with zero hardcoded user directories.

### 2.3 HTTP Server & Security ([`backend/server.py`](../backend/server.py))
- Uses Python's `http.server.ThreadingHTTPServer` with zero external packages.
- Protects shared in-memory `OBSERVATIONS` and `CANDIDATE_FEATURES` with `DATA_LOCK` (`threading.Lock`).
- Binds to `127.0.0.1` by default (configurable via `HOST` environment variable).
- Enforces path containment on static file serving and restricts `POST /api/generate/batch` `output_path` targets to `backend/data/` (returning `403` on escape attempts).

### 2.4 Frontend Architecture ([`frontend/`](../frontend/index.html))
- Clean ES-module layout: `index.html` loads `app.js` with `type="module"`, delegating to `js/{utils,state,theme,tables,map,generator}.js`.
- External Leaflet `1.9.4` CSS/JS CDN links include Subresource Integrity (`integrity` + `crossorigin`) attributes.
- `escapeHtml` in `js/utils.js` escapes dynamic, observation, and status strings before interpolation into `innerHTML`, Leaflet `bindPopup`, and `bindTooltip` templates.
- Remaining structural note: `js/generator.js` (1,078 lines) and `js/map.js` (781 lines) are still fairly large modules and could be subdivided further if the UI grows.

### 2.5 Testing & Continuous Integration
- **60 automated tests** across 4 test modules (`test_resolution.py`, `test_data_gen.py`, `test_distributions.py`, `test_server.py`), executable via `python -m unittest discover -s backend/tests -v` or `pytest`.
- `.github/workflows/ci.yml` runs the full `unittest` suite on `push` and `pull_request` to `main` across Python `3.8` and `3.12`.

---

## 3. Codebase Quality Scorecard (0–5 per Topic)

| Topic | Score (0–5) | Rationale |
| :--- | :---: | :--- |
| **Algorithmic Core & Explainability** | **4.5 / 5** | Clean, zero-dependency 4-stage pipeline with per-pair feature breakdowns, transitive cannot-link constraints, $O(1)$ `accepted_set` lookup, $O(N)$ evaluation, and precomputed feature caching. |
| **Data Generation & Realism** | **4.5 / 5** | Rich mobility tiers, household/collision confounders, marriage/divorce surname dynamics, carrier phone reallocation, DOB noise, and $O(1)$-memory streaming batch export. `data_gen.py` (1,391 lines) and `massive_gen.py` (944 lines) are large and could be further modularized. |
| **Automated Testing & Verification** | **5.0 / 5** | 60 passing unit and integration tests covering core algorithms, distributions, data generation, and `server.py` HTTP endpoints/security, wired into GitHub Actions CI for Python 3.8 and 3.12. |
| **Documentation & Accuracy** | **4.5 / 5** | Portable, relative-linked documentation organized under `documentation/` with root `README.md`, `CONTRIBUTING.md`, and `SECURITY.md`. |
| **Frontend Architecture & UI** | **4.5 / 5** | Interactive Leaflet map, timeline player, and generator UI with SRI hashes, modular ES modules under `frontend/js/`, and `escapeHtml` XSS protection; `generator.js` and `map.js` remain moderately large. |
| **Security & Concurrency Hygiene** | **4.5 / 5** | Synthetic-only data (no secrets or real PII), `DATA_LOCK` thread safety, `backend/data/` batch path containment, static path traversal check, `127.0.0.1` default bind, `escapeHtml` escaping, and `SECURITY.md` disclosure policy. |
| **Public Open-Source Readiness** | **5.0 / 5** | Zero external runtime dependencies, Apache-2.0 `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md`, GitHub Actions CI, clean `.gitignore`, and portable paths. |

---

## 4. Public Release Readiness Evaluation

**Status: Ready for Public Release**

| Readiness Criterion | Status | Evidence |
| :--- | :---: | :--- |
| **License & Governance** | Pass | Root `LICENSE` (Apache-2.0), `CONTRIBUTING.md`, and `SECURITY.md` present. |
| **Zero-Setup Portability** | Pass | Pure Python 3.8+ Standard Library backend and vanilla ES-module frontend; no hardcoded local paths. |
| **Automated Tests & CI** | Pass | 60/60 tests pass via `python -m unittest discover -s backend/tests -v`; `.github/workflows/ci.yml` configured for Python 3.8 & 3.12. |
| **Security & Privacy** | Pass | 100% synthetic datasets, no secrets/PII, `127.0.0.1` default bind, path-containment checks, `DATA_LOCK`, and `escapeHtml` in frontend templates. |
| **Repository Hygiene** | Pass | `.gitignore` excludes caches, virtualenvs, and generated batch outputs; docs cleanly organized in `README.md` and `documentation/`. |
