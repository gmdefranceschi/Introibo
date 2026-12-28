import { h, la } from "../dom.js";
import { db } from "../data.js";
import { respell } from "../phonetics.js";
import { listen, canSpeak } from "../speech.js";

export function sounds() {
  const g = db.pronunciation;
  return h("article", {}, h("header", {}, la("Pronuntiátio", "h1"), h("p", { class: "sub" }, "Latin as the Church says it, after the Roman manner")),
    h("p", { class: "note" }, canSpeak ? "Listen uses your device’s Italian voice for single words, a close guide to Roman Latin but not a recording. Trust the written rules if the two differ." : "This browser cannot speak. Open the app in Safari or Chrome to hear the words."),
    g.groups.map((x) => h("section", {}, h("h2", {}, x.title), h("dl", { class: "rules" }, x.rules.map((r) => [h("dt", {}, r.sign), h("dd", {}, r.sound,
      r.examples.map((w) => { const full = accent(w); return h("span", { class: "ex" }, la(full), " ", h("span", { class: "say" }, respell(full)), " ", listen([["Listen", full]])); }))])))),
    h("p", { class: "gram" }, "In the respellings, capitals mark the stressed syllable, and “aw” stands for a pure open o. ", g.source, " Customs differ a little from place to place: follow your own schola."));
}
// Examples are stored plain; the accented form comes from the texts themselves.
function accent(word) {
  const key = word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  for (const v of db.verses) if (v.set.has(key)) for (const m of v.la.matchAll(/\p{L}+/gu)) if (m[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() === key) return m[0];
  return word;
}
