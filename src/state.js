
export const UI = {
  groupFilters: {},
  techFilters: {},
  team: {
    EXPRESS: { filterKey: "total", sortBy: "asr_per_ro", filtersOpen: false },
    KIA: { filterKey: "total", sortBy: "asr_per_ro", filtersOpen: false },
  },
};

export const GOALS_STORAGE_KEY = "techDashGoals_v1";
const key = (cat, metric) => `${String(cat||"").trim()}||${String(metric||"")}`;

export function loadGoals() {
  try {
    const raw = localStorage.getItem(GOALS_STORAGE_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    return obj && typeof obj === "object" ? obj : {};
  } catch { return {}; }
}
export function saveGoals(obj) {
  try { localStorage.setItem(GOALS_STORAGE_KEY, JSON.stringify(obj || {})); } catch {}
}
export function getGoalRaw(cat, metric) {
  const g = loadGoals();
  const v = g[key(cat, metric)];
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
export function setGoalRaw(cat, metric, rawVal) {
  const g = loadGoals();
  const k = key(cat, metric);
  const n = Number(rawVal);
  if (rawVal === null || rawVal === undefined || rawVal === "" || !Number.isFinite(n)) delete g[k];
  else g[k] = n;
  saveGoals(g);
}
export function parseGoalInput(str) {
  const s = String(str || "").trim();
  if (!s) return null;
  const cleaned = s.replace(/[%\s]/g, "");
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  if (n > 1) return n / 100;
  if (n >= 0) return n;
  return null;
}
export function inputToGoal(str) { return parseGoalInput(str); }
export function goalToInput(v) {
  if (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) return "";
  return (Number(v) * 100).toFixed(1).replace(/\.0$/, "");
}
