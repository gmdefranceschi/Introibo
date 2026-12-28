// Everything the learner has done, kept in this browser only.
import { dayNumber } from "./srs.js";

const KEY = "introibo:v1";
const blank = () => ({
  v: 1,
  settings: { english: true, rubrics: true, size: 1, preface: "trinitate", deck: "all", dir: "la" },
  cards: {},     // card key -> SRS state
  fresh: {},     // day number -> how many new cards were started
  days: {},      // day number -> answers given (cards and quiz)
  quiz: {},      // quiz mode -> { right, total }
  byHeart: {},   // prayer id -> day number
});

let ok = true;
function read() {
  try { return merge(JSON.parse(localStorage.getItem(KEY))); } catch { return blank(); }
}
function merge(x) {
  const b = blank();
  if (!x || x.v !== 1) return b;
  for (const k of ["cards", "fresh", "days", "quiz", "byHeart"]) if (x[k] && typeof x[k] === "object") b[k] = x[k];
  if (x.mass) b.mass = x.mass;
  Object.assign(b.settings, x.settings);
  return b;
}

export let state = read();
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); ok = true; } catch { ok = false; }
}
export const canSave = () => { save(); return ok; };
export function set(name, value) { state.settings[name] = value; save(); }
export function countAnswer() { const d = dayNumber(); state.days[d] = (state.days[d] || 0) + 1; save(); }

export const exportText = () => JSON.stringify(state);
export function importText(text) {
  const x = JSON.parse(text);
  if (!x || x.v !== 1 || typeof x.cards !== "object") throw new Error("not a backup");
  for (const s of Object.values(x.cards)) if (![s.i, s.e, s.d, s.n].every(Number.isFinite)) throw new Error("damaged backup");
  state = merge(x); save();
}
export function reset() { const s = state.settings; state = blank(); state.settings = s; save(); }
