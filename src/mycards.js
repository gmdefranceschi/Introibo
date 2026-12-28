// Cards the learner makes from the texts. Stored in state.mine by card key:
// { la, en } is a card of their own; an entry without them points to a card the app already has.
import { db, stripRubrics } from "./data.js";
import { state, save } from "./store.js";
import { plain } from "./phonetics.js";

export const LEARNED = 3; // days until the next review: reached by remembering a card on two separate days
const words = (s) => (s.match(/\p{L}+/gu) || []).map(plain).join(" ");

/** The app's own card for this Latin, if it has one. */
export const existing = (latin) => db.cards.find((c) => c.deck === "phrases" && words(c.la) === words(latin));
export const keyFor = (latin) => `m:${words(latin)}`;
export const has = (key) => !!state.mine[key];

/** where: { verse, english, from, route } */
export function add({ key, la, en, where = {} }) {
  const at = { from: where.from, route: where.route };
  if (where.verse && words(where.verse) !== words(la)) at.example = { la: stripRubrics(where.verse), en: stripRubrics(where.english || "") };
  state.mine[key] = key.startsWith("m:") ? { la, en, ...at } : at;
  save();
  return find(key);
}
export function edit(key, en) { state.mine[key].en = en; save(); }
export function remove(key) {
  delete state.mine[key];
  if (key.startsWith("m:")) delete state.cards[key];
  save();
}

/** Every card: the app's, then the learner's own. Newest of the learner's first. */
export function allCards() {
  const own = [], base = new Map(db.cards.map((c) => [c.key, c]));
  for (const [key, m] of Object.entries(state.mine)) {
    const b = base.get(key);
    if (b) base.set(key, { ...b, ...clean(m), mine: true });
    else if (m.la && m.en) own.push({ key, ...m, own: true, mine: true, deck: words(m.la).includes(" ") ? "phrases" : "words" });
  }
  return [...base.values(), ...own];
}
const clean = (m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v));
export const find = (key) => allCards().find((c) => c.key === key);
export const myCards = () => { const order = Object.keys(state.mine); return allCards().filter((c) => c.mine).sort((a, b) => order.indexOf(b.key) - order.indexOf(a.key)); };
export const learned = (c) => (state.cards[c.key]?.i || 0) >= LEARNED;
/** What the quiz may ask: the app's cards, and the learner's own once learned. */
export const quizCards = () => allCards().filter((c) => !c.own || learned(c));
