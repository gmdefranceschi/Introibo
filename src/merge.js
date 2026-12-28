// Three-way merge of a learner's progress. Pure functions, no storage, so it is easy to test.
// base = what this device and the online copy last agreed on (null the first time).
const KEYED = ["cards", "byHeart", "mine"], COUNTS = ["fresh", "days"];
const sorted = (x) => x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x;
export const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

/** The part of the saved state that is shared between devices. Settings stay on each device. */
export const shared = (s) => JSON.parse(JSON.stringify(Object.fromEntries([...KEYED, ...COUNTS, "quiz"].map((k) => [k, s?.[k] || {}]))));

const reviewed = (c) => c.d - c.i; // the day a card was last answered
function laterCard(a, b) {
  if (!a || !b) return a || b; // answered on one device, removed on the other: keep the answer
  return reviewed(a) !== reviewed(b) ? (reviewed(a) > reviewed(b) ? a : b) : a.n !== b.n ? (a.n > b.n ? a : b) : a.i <= b.i ? a : b;
}
const count = (local, base, remote) => base === null ? Math.max(local || 0, remote || 0) : Math.max(0, (remote || 0) + (local || 0) - (base || 0));

export function merge(local, base, remote) {
  const out = {};
  for (const part of KEYED) {
    const l = local[part], r = remote[part], b = base?.[part] || {};
    out[part] = {};
    for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) {
      const v = same(l[k], b[k]) ? r[k] : same(r[k], b[k]) ? l[k] : part === "cards" ? laterCard(l[k], r[k]) : l[k] ?? r[k];
      if (v !== undefined) out[part][k] = v;
    }
  }
  for (const part of COUNTS) {
    out[part] = {};
    for (const k of new Set([...Object.keys(remote[part]), ...Object.keys(local[part])])) {
      const n = count(local[part][k], base && (base[part][k] || 0), remote[part][k]);
      if (n) out[part][k] = n;
    }
  }
  out.quiz = {};
  for (const k of new Set([...Object.keys(remote.quiz), ...Object.keys(local.quiz)])) {
    const f = (x) => count(local.quiz[k]?.[x], base && (base.quiz[k]?.[x] || 0), remote.quiz[k]?.[x]);
    if (f("total")) out.quiz[k] = { right: f("right"), total: f("total") };
  }
  return out;
}
