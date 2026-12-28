import { DEFAULT_THRESHOLD, DEFAULT_WEIGHTS } from "./utils.js";

export const state = {
  observations: [],
  obsById: new Map(),
  result: null,
  pairMap: new Map(),
  weights: { ...DEFAULT_WEIGHTS },
  threshold: DEFAULT_THRESHOLD,
  showTruth: true,
  usePersistentTokens: true,
  pairOnlyToken: false,
  map: null,
  tileLayer: null,
  currentTileTheme: null,
  trajectoryLayerGroup: null,
  backgroundLayerGroup: null,
};

export function buildPairMap() {
  state.pairMap = new Map();
  if (!state.result || !state.result.pairs) return;
  state.result.pairs.forEach((p) => {
    state.pairMap.set(`${p.observation_id_i}:${p.observation_id_j}`, p);
    state.pairMap.set(`${p.observation_id_j}:${p.observation_id_i}`, p);
  });
}

export function getPairBetween(id1, id2) {
  if (!state.pairMap) return null;
  return state.pairMap.get(`${id1}:${id2}`) || null;
}
