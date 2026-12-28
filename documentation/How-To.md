# How-To Guide: Using Trajectories

This guide walks through how to launch **Trajectories** and use its two core workflows:
1. **Part 1 — Synthetic Dataset Creation**: Generating realistic, noisy, or massive-scale populations with configurable mobility tiers, confounders, and missingness.
2. **Part 2 — Individual Entity Deduplication & Resolution**: Tuning the matching pipeline, inspecting reconstructed individual trajectories on the interactive map, and auditing pairwise evidence.

---

## Launching the Application

1. Start the local zero-dependency server from the repository root:
   ```bash
   python backend/server.py
   ```
   *(Optional: pass a custom port, e.g. `python backend/server.py 8080`, or set `HOST=0.0.0.0` if you intentionally want LAN access.)*

2. Open **[http://127.0.0.1:8000/](http://127.0.0.1:8000/)** in your browser.
   - Use the **Display mode** toggle in the top-right header (`💻 System`, `☀️ Light`, `🌙 Dark`) to switch themes and adapt the map tiles at any time.

---

## Part 1: Synthetic Dataset Creation (`Data Generator` Tab)

Use the **Data Generator** tab (`Synthetic Data Generator & Population Controls`) whenever you want to create a new test population instead of using the preloaded 306-observation benchmark.

![Data Generator Controls and Presets](assets/howto-data-generator.png)

### Step 1: Choose Mode, Preset, Population Size & Seed
1. **Generator Mode**:
   - `⚡ Live Interactive ≤ 1,000 Entities (In-Memory)`: Generates the dataset in memory and immediately reloads all resolution views in the browser.
   - `💾 Massive Batch Export Up to 100M+ Rows (Direct Disk Stream)`: Streams large JSONL/CSV datasets directly to `backend/data/` with $O(1)$ worker memory.
2. **Quick presets** (one-click starting configurations):
   - `🎯 Standard Benchmark` (default 30 entities / ~306 observations)
   - `✨ Clean / Zero Noise` (100% exact DOBs, 0% name/field drops)
   - `⚡ Challenging Noise` (elevated typos, partial/shifted DOBs, and dropped attributes)
   - `🚀 High Mobility` (more intra-state and cross-US relocations)
   - `🏭 Massive 100k Entities` (switches to streaming batch export)
   - `🔬 Small Test Set` (fast 15-entity debug dataset)
3. **Target Population, Seed & Gender**:
   - Set **Target Population (Individuals N):** using the input or quick buttons (`30`, `100`, `1k`, `10k`, `100k`, `1M`, `10M`).
   - Set **Random Seed:** or click `🎲 Randomize` for a reproducible new population.
   - Choose **Gender:** (`Both (Mixed 50/50)`, `Female only`, or `Male only`).

### Step 2: Configure Distributions, Mobility, Confounders & Noise
1. **Observation Distribution per Individual**: Select the **Statistical Distribution Model:** (e.g., Truncated Gaussian, Negative Binomial, Log-Normal, Uniform) and tune `Mean observations per individual (μ)`, `Dispersion / Std Dev (σ)`, `Min Obs (k min):`, and `Max Obs (k max):`.
2. **Relocation Behavior (4 Tiers)**: Adjust proportions across `Tier 0: Non-Movers / Stayers`, `Tier 1: Intra-County Movers (< 30 km)`, `Tier 2: Intra-State Movers (diff cities)`, and `Tier 3: Cross-US Migrators (diff states)` (or click `↺ US Census Baseline`), along with each mover tier's `Moves count: μ=` and `± σ=`.
3. **Confounder Scaling & Adversarial Tests**: Configure `Household pairs (% sharing phone/addr)`, `Name-collision pairs (% in diff states)`, `Include recycled phone number confounders (Marcus Vance & Clara Oswald)`, `Persistent hardware / ad token rate`, and `Employer ID & work email assignment`.
4. **Realism Noise & Missingness**:
   - Toggle `Enable Date of Birth Realism Noise` and tune `Year-Only format ("YYYY") rate`, `Year-Month format ("YYYY-MM") rate`, `±1 Day Shift ("YYYY-MM-DD" ±1d) rate`, and `Missing DOB (unrecorded) rate`.
   - Toggle `Enable Name Corruption & Missingness` and tune `First name corruption (nicknames / typos)`, `Last name typo rate`, `Missing address & GPS coordinates rate`, `Missing phone number rate`, and `Missing email address rate`.

### Step 3: Generate, Inspect Summary & Export
- Click **`⚡ Generate & Reload Dataset`** at the bottom to synthesize the dataset, recompute candidate pair features, and update the **Dataset Generation Summary** dashboard.
- Use **`💾 Save Dataset As…`** (or **`💾 Save As…`** in the summary card) to download the generated observations as JSON, or jump directly to **`View Resolved Clusters →`** or **`View Trajectory Map →`**.
- Click **`↺ Reset Generator Defaults`** at any time to restore default generator settings.

![Dataset Generation Summary Dashboard](assets/howto-generator-summary.png)

---

## Part 2: Individual Entity Deduplication & Resolution

Once a dataset is loaded, the **Pipeline controls** bar, **Metrics** KPI strip, and four inspection tabs (`Resolved entities`, `Trajectory map`, `Candidate pairs`, `Raw observations`) let you run, tune, and audit entity deduplication.

![Resolved Entities and Pipeline Controls](assets/howto-resolved-entities.png)

### Step 1: Tune Pipeline Controls & Evaluate Metrics
- **Match threshold** (`0.650` by default): Adjust the minimum probability required to merge two observations into the same individual cluster.
- **Dimension Weight Sliders**: Tune `Name similarity`, `DOB match`, `Email match`, `Phone match (temporal decay)`, `Spatial locality affinity`, `Relocation plausibility`, `Co-occurrence (household/employer/token)`, and `DOB-conflict penalty`. Click **`Reset to defaults`** to restore baseline weights.
- **Context & Evaluation Toggles**:
  - `Use persistent hardware / ad tokens (digital fingerprint)`: Toggle hardware/ad token matching on or off to see how heavily clustering relies on digital fingerprints vs. biographical/spatial signals.
  - `Show hidden ground truth (demo/evaluation only — a real system would not have this)`: Reveal or hide ground-truth entity labels and evaluation metrics (`PAIRWISE PRECISION`, `PAIRWISE RECALL`, `PAIRWISE F1`).
- Every slider or checkbox change re-evaluates the precomputed candidate pairs in milliseconds and updates the **Metrics** KPI strip (`OBSERVATIONS`, `TRUE ENTITIES (HIDDEN)`, `PREDICTED CLUSTERS`, `PAIRWISE PRECISION`, `PAIRWISE RECALL`, `PAIRWISE F1`).

### Step 2: Inspect Resolved Entities (`Resolved entities` Tab)
- Browse the list of predicted entity clusters (`C000`, `C001`, …) with their observation counts, names seen, cities visited, date spans, and purity indicators.
- Click any cluster card to open its trajectory directly on the **Trajectory map** tab.

### Step 3: Replay & Explain an Individual's Trajectory (`Trajectory map` Tab)

![Trajectory Map and Timeline Player](assets/howto-trajectory-map.png)

1. Pick an individual from the **`Select entity:`** dropdown (or click **`Fit route`** to re-center the map on all waypoints).
2. Use the timeline player (`▶ Play`, `⏮`, `⏭`, `↺ Replay`, **`Timeline scrubber`**, and **`Speed:`** `0.5×` / `1.0×` / `2.0×`) to step through sightings chronologically.
3. Read the **Link Explanation** overlay card to see the exact $P(\text{Match})$ score and plain-language rationale for why consecutive sightings were linked (e.g., matching DOB, shared email/phone, or plausible relocation timeline).
4. Inspect the observations table below the map (toggle **`Show selected entity only`** as needed) and click any row to jump directly to that waypoint.

### Step 4: Audit Pairwise Decisions (`Candidate pairs` Tab)

![Candidate Pairs Audit Table](assets/howto-candidate-pairs.png)

- Filter candidate pairs using **`Min score`** or the checkboxes **`Linked only`**, **`Hard-blocked only`**, and **`Token-anchored only`**.
- Review the exact sub-scores (`First`, `Last`, `DOB`, `Email`, `Phone`, `Locality`, `Co-occ.`, `Reloc. Plaus.`) and final `Status` (`linked`, `candidate`, `hard-blocked`, or `dob-conflict`) for every pair emitted by blocking.

### Step 5: Inspect Raw Input Records (`Raw observations` Tab)

![Raw Observations Feed](assets/howto-raw-observations.png)

- View the unlinked input stream (`ID`, `Timestamp`, `First`, `Last`, `DOB`, `City`, `Emails`, `Phones`, `Household`, `Employer`, `Token`, `Truth`) to verify the exact noisy attributes fed into the resolution engine.
