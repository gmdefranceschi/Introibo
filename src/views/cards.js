import { h, button, la, shuffle } from "../dom.js";
import { db } from "../data.js";
import { state, set, save, countAnswer } from "../store.js";
import { review, isDue, interval, dayNumber } from "../srs.js";
import { respell } from "../phonetics.js";
import { listen } from "../speech.js";

const NEW_PER_DAY = 10;
const DECKS = [["all", "Everything"], ["phrases", "Responses and phrases"], ["words", "Words"]];
let queue = null, shown = false, done = 0, extra = 0, extraDay = 0;

const deck = () => db.cards.filter((c) => state.settings.deck === "all" || c.deck === state.settings.deck);
export function counts() {
  const today = dayNumber(), cards = deck();
  if (extraDay !== today) { extra = 0; extraDay = today; }
  const due = cards.filter((c) => isDue(state.cards[c.key], today));
  const fresh = cards.filter((c) => !state.cards[c.key]);
  const allowed = Math.max(0, NEW_PER_DAY + extra - (state.fresh[today] || 0));
  return { due, fresh: fresh.slice(0, allowed), left: fresh.length };
}

export function cards(redraw) {
  if (queue && queue.length) return study(redraw);
  const { due, fresh, left } = counts();
  const start = () => { queue = [...shuffle(due), ...fresh]; done = 0; shown = false; redraw(); };
  const choose = (name, opts) => h("div", { class: "seg", role: "group" }, opts.map(([v, t]) =>
    button(t, () => { set(name, v); redraw(); }, "tog", { "aria-pressed": String(state.settings[name] === v) })));
  const n = due.length + fresh.length;
  const finished = queue && done > 0;
  return h("article", {}, h("header", {}, la("Memoria", "h1"), h("p", { class: "sub" }, finished ? `Done. You answered ${done} ${done === 1 ? "card" : "cards"}.` : "Cards drawn from the Mass, shown again just before you forget them")),
    h("div", { class: "today" }, h("p", {}, h("b", {}, due.length), " to review"), h("p", {}, h("b", {}, fresh.length), " new")),
    n ? button("Start", start, "btn main") : h("p", {}, left ? "Nothing more is due today." : "You have started every card in this deck. Come back when reviews are due."),
    !n && left > 0 && button("Learn 10 more now", () => { extra += Math.max(0, (state.fresh[dayNumber()] || 0) - NEW_PER_DAY - extra) + 10; redraw(); }, "btn"),
    h("h2", {}, "Deck"), choose("deck", DECKS), h("h2", {}, "Show first"), choose("dir", [["la", "Latin"], ["en", "English"]]));
}

function study(redraw) {
  const c = queue[0], s = state.cards[c.key], latinFirst = state.settings.dir === "la";
  const answer = (g) => {
    const today = dayNumber();
    if (!s) state.fresh[today] = (state.fresh[today] || 0) + 1;
    state.cards[c.key] = review(s, g, today);
    queue.shift(); if (g === "again") queue.splice(Math.min(4, queue.length), 0, c); else done++;
    shown = false; save(); countAnswer(); redraw(); document.querySelector(".card button, .btn.main")?.focus({ preventScroll: true });
  };
  const L = [la(c.la, "p", "la big"), h("p", { class: "say" }, respell(c.la)), listen([["Listen", c.la], ["Slowly", c.la, 0.5]], "mid")], E = h("p", { class: "en big" }, c.en);
  const grades = [["again", "Again"], ["hard", "Hard"], ["good", "Good"], ["easy", "Easy"]];
  return h("article", { class: "study" },
    h("div", { class: "bar-top" }, h("span", {}, `${queue.length} left`), button("Stop", () => { queue = null; redraw(); }, "quiet")),
    h("section", { class: "card", "aria-live": "polite" }, latinFirst ? L : E,
      shown ? [h("hr"), latinFirst ? E : L, c.gram && h("p", { class: "gram" }, c.gram),
        c.example && h("blockquote", {}, la(c.example.la, "p"), h("p", { class: "en" }, c.example.en)), c.route && h("a", { href: `#${c.route}`, class: "from" }, `Found in: ${c.from}`)] : null),
    shown ? h("div", { class: "grades" }, grades.map(([g, t]) => button([t, h("small", {}, interval(review(s, g).i))], () => answer(g), `btn g-${g}`)))
      : button("Show answer", () => { shown = true; redraw(); document.querySelector(".g-good")?.focus({ preventScroll: true }); }, "btn main"));
}
