import { h, button, la, shuffle } from "../dom.js";
import { db, stripRubrics, wordsOf } from "../data.js";
import { state, save, countAnswer } from "../store.js";
import { plain } from "../phonetics.js";

export const MODES = {
  la2en: ["Latin to English", "See the Latin, choose the meaning"],
  en2la: ["English to Latin", "See the meaning, choose the Latin"],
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
  const [q, a] = mode === "la2en" ? ["la", "en"] : ["en", "la"];
  // Compare like with like: phrases with phrases, and words with words of the same kind.
  const kind = (c) => c.deck === "phrases" ? "p" : /, [mfn]\./.test(c.gram) ? "n" : /^-|^omni|^omnipo/.test(c.gram) ? "a" : "v";
  return shuffle(db.cards).slice(0, LENGTH).map((c) => ({ ask: c[q], askLatin: q === "la", right: c[a], full: c.la, en: c.en, from: c.from,
    options: choices(c[a], db.cards.filter((x) => kind(x) === kind(c) && x[q] !== c[q] && x.en !== c.en).map((x) => x[a])), latinOptions: a === "la" }));
}

export function quiz(redraw) {
  if (run && run.at < run.items.length) return question(redraw);
  const go = (mode) => { run = { mode, items: build(mode), at: 0, right: 0, picked: null, missed: [] }; redraw(); };
  const last = run;
  return h("article", {}, h("header", {}, la("Probátio", "h1"), h("p", { class: "sub" }, last ? `${last.right} of ${last.items.length} right` : "Ten questions at a time")),
    last && last.missed.length > 0 && h("section", {}, h("h2", {}, "To look at again"), h("ul", { class: "missed" }, last.missed.map((m) => h("li", {}, la(m.full, "p"), h("p", { class: "en" }, m.en))))),
    h("div", { class: "modes" }, Object.entries(MODES).map(([k, [t, d]]) => h("button", { type: "button", class: "mode", onclick: () => go(k) }, h("b", {}, t), h("span", {}, d)))));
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
