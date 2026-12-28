// Everything the learner has done, kept in this browser. sync.js can also share it with their other devices.
import { dayNumber } from "./srs.js";

export const KEY = "introibo:v1";
const blank = () => ({
  v: 1,
  settings: { english: true, rubrics: true, size: 1, preface: "trinitate", deck: "all", dir: "la" },
  cards: {},     // card key -> SRS state
  fresh: {},     // day number -> how many new cards were started
  days: {},      // day number -> answers given (cards and quiz)
  quiz: {},      // quiz mode -> { right, total }
  byHeart: {},   // prayer id -> day number
  mine: {},      // card key -> a card the learner made (see mycards.js)
});

let ok = true, saved = () => {};
export const onSave = (fn) => { saved = fn; };
function read() {
  try { return merge(JSON.parse(localStorage.getItem(KEY))); } catch { return blank(); }
}
function merge(x) {
  const b = blank();
  if (!x || x.v !== 1) return b;
  for (const k of ["cards", "fresh", "days", "quiz", "byHeart", "mine"]) if (x[k] && typeof x[k] === "object") b[k] = x[k];
  if (x.mass) b.mass = x.mass;
  Object.assign(b.settings, x.settings);
  return b;
}

export let state = read();
export function save() { store(); saved(); }
function store() { try { localStorage.setItem(KEY, JSON.stringify(state)); ok = true; } catch { ok = false; } }
export const canSave = () => { store(); return ok; };
/** Take what is saved: another tab may have written it. */
export function reload() { try { if (ok && localStorage.getItem(KEY)) state = read(); } catch { /* keep what we have */ } }
/** Put progress from another device in place. Settings stay as they are here. */
export function replace(parts) { state = { ...state, ...parts }; store(); }
export function set(name, value) { state.settings[name] = value; save(); }
export function countAnswer() { const d = dayNumber(); state.days[d] = (state.days[d] || 0) + 1; save(); }

export const exportText = () => JSON.stringify(state);
export function importText(text) {
  const x = JSON.parse(text);
  if (!x || x.v !== 1 || typeof x.cards !== "object") throw new Error("not a backup");
  for (const s of Object.values(x.cards)) if (![s.i, s.e, s.d, s.n].every(Number.isFinite)) throw new Error("damaged backup");
  for (const m of Object.values(x.mine || {})) if (!m || ["la", "en", "from", "route"].some((k) => m[k] != null && typeof m[k] !== "string")) throw new Error("damaged backup");
  state = merge(x); save();
}
export function reset() { const { settings, mine } = state; state = { ...blank(), settings, mine }; save(); }
