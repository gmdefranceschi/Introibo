import { h, button, la, shuffle } from "../dom.js";
import { db, stripRubrics, wordsOf } from "../data.js";
import { state, save, countAnswer } from "../store.js";
import { plain } from "../phonetics.js";
import { quizCards, myCards, learned } from "../mycards.js";

export const MODES = {
  la2en: ["Latin to English", "See the Latin, choose the meaning"],
  en2la: ["English to Latin", "See the meaning, choose the Latin"],
  mine: ["My cards", "The cards you made, once you have learned them"],
  blank: ["Complete the response", "Supply the missing word of a response at Mass"],
};
const LENGTH = 10;
let run = null;

function choices(right, pool) {
  const out = [right];
  for (const x of shuffle(pool)) { if (out.length === 4) break; if (!out.includes(x)) out.push(x); }
  return shuffle(out);
}
export function build(mode) {
  if (mode === "blank") return shuffle(db.exchanges).slice(0, LENGTH).map(({ cue, line, from }) => {
    const text = stripRubrics(line.la);
    const words = [...text.matchAll(/\p{L}+/gu)].filter((m) => m[0].length > 2);
    const m = shuffle(words)[0], used = new Set(wordsOf(text));
    const others = [...new Set(db.exchanges.flatMap((e) => stripRubrics(e.line.la).match(/\p{L}+/gu)).map((w) => w.toLowerCase()))]
      .filter((w) => w.length > 2 && !used.has(plain(w)) && Math.abs(w.length - m[0].length) < 5);
    return { cue: stripRubrics(cue.la), before: text.slice(0, m.index), after: text.slice(m.index + m[0].length), full: text, en: line.en, from,
      right: m[0].toLowerCase(), shown: m[0], options: choices(m[0].toLowerCase(), others), latinOptions: true };
  });
  const deck = mode === "mine" ? myCards().filter(learned) : quizCards();
  return shuffle(deck).slice(0, LENGTH).map((c) => {
    const latinFirst = mode === "mine" ? Math.random() < 0.5 : mode === "la2en";
    const [q, a] = latinFirst ? ["la", "en"] : ["en", "la"];
    const right = c.own && c.deck === "phrases" ? bare(c[a]) : c[a];
    return { ask: c[q], askLatin: latinFirst, right, full: c.la, en: c.en, from: c.from, options: choices(right, rivals(c, q, a)), latinOptions: a === "la" };
  });
}
// Compare like with like: phrases with phrases of about the same length, and words with words of the same kind.
const kind = (c) => c.deck === "phrases" ? "p" : !c.gram ? "" : /, [mfn]\./.test(c.gram) ? "n" : /^-|^omni|^omnipo/.test(c.gram) ? "a" : "v";
const bare = (s) => s.replace(/[\s.,;:!?]+$/, ""); // so that end punctuation does not give the answer away
function rivals(c, q, a) {
  const norm = (s) => wordsOf(s).join(" ");
  const other = (x) => x[a] && x[q] !== c[q] && x.en !== c.en;
  const pool = quizCards().filter((x) => other(x) && (kind(x) === kind(c) || (kind(c) === "" && x.deck === "words")));
  if (!c.own || kind(c) !== "p") return pool.map((x) => x[a]);
  const me = norm(c.la), near = (x) => x[a].length > c[a].length * 0.5 && x[a].length < c[a].length * 1.8 && !norm(x.la).includes(me) && !me.includes(norm(x.la));
  const lines = db.verses.map((v) => ({ la: stripRubrics(v.la), en: stripRubrics(v.en) })).filter(other);
  const alike = [...pool, ...lines].filter(near);
  const near3 = [...new Set(alike.map((x) => bare(x[a])))].filter((x) => x !== bare(c[a]));
  return near3.length >= 3 ? near3 : pool.map((x) => bare(x[a]));
}

export function quiz(redraw) {
  if (run && run.at < run.items.length) return question(redraw);
  const go = (mode) => { run = { mode, items: build(mode), at: 0, right: 0, picked: null, missed: [] }; redraw(); };
  const last = run;
  return h("article", {}, h("header", {}, la("Probátio", "h1"), h("p", { class: "sub" }, last ? `${last.right} of ${last.items.length} right` : "Ten questions at a time")),
    last && last.missed.length > 0 && h("section", {}, h("h2", {}, "To look at again"), h("ul", { class: "missed" }, last.missed.map((m) => h("li", {}, la(m.full, "p"), h("p", { class: "en" }, m.en))))),
    h("div", { class: "modes" }, Object.entries(MODES).map(([k, [t, d]]) => {
      const made = k === "mine" && myCards(), ready = made && made.filter(learned).length;
      const text = !made ? d : !made.length ? "Make cards in the Mass or the prayers; they join the quiz once learned" : !ready ? `None learned yet, of ${made.length}. A card is learned when you remember it on two separate days` : `${ready} learned, of ${made.length} you made`;
      return h("button", { type: "button", class: "mode", disabled: made && !ready, onclick: () => go(k) }, h("b", {}, t), h("span", {}, text));
    })));
}

function question(redraw) {
  const q = run.items[run.at], done = run.picked != null;
  const pick = (o) => {
    if (run.picked != null) return;
    run.picked = o;
    const t = state.quiz[run.mode] ||= { right: 0, total: 0 };
    t.total++; if (o === q.right) { t.right++; run.right++; } else run.missed.push(q);
    save(); countAnswer(); redraw(); document.querySelector(".next-q")?.focus({ preventScroll: true });
  };
  const prompt = q.cue
    ? [h("p", { class: "cue" }, h("span", { class: "rub" }, "V. "), la(q.cue)), h("p", { class: "la big", lang: "la" }, h("span", { class: "rub" }, "R. "), q.before, h("span", { class: "gap" }, done ? q.shown : "\u2003\u2003\u2003"), q.after)]
    : h("p", { class: q.askLatin ? "la big" : "en big", lang: q.askLatin ? "la" : null }, q.ask);
  return h("article", { class: "study" },
    h("div", { class: "bar-top" }, h("span", {}, `Question ${run.at + 1} of ${run.items.length}`), button("Stop", () => { run = null; redraw(); }, "quiet")),
    h("section", { class: "card" }, prompt),
    h("div", { class: "options" }, q.options.map((o) => h("button", { type: "button", lang: q.latinOptions ? "la" : null, disabled: done,
      class: `opt ${q.latinOptions ? "la" : ""} ${done && o === q.right ? "yes" : done && o === run.picked ? "no" : ""}`, onclick: () => pick(o) }, o, done && o === q.right && h("small", {}, "right"), done && o === run.picked && o !== q.right && h("small", {}, "your answer")))),
    h("div", { class: "result", "aria-live": "polite" }, done && [h("p", {}, run.picked === q.right ? "Right." : "Not this one.", q.cue && ` ${q.en}`), q.from && h("p", { class: "gram" }, `Found in: ${q.from}`),
      button(run.at + 1 < run.items.length ? "Next question" : "See the result", () => { run.at++; run.picked = null; redraw(); }, "btn main next-q")]));
}
