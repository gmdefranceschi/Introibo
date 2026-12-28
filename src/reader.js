// Draws parallel verses, and the sheet that opens when a Latin word is tapped.
import { h, button, la } from "./dom.js";
import { db, lookup, wordsOf } from "./data.js";
import { respell, plain } from "./phonetics.js";
import { state } from "./store.js";
import { listen, hush } from "./speech.js";
import { mass, proper as properOf, NAMES } from "./propers.js";

/** Latin text with each word tappable and rubrics in red. */
export function latin(text) {
  const box = h("div", { class: "la", lang: "la" });
  for (const chunk of text.split(/(\([^)]*\))/)) {
    if (chunk.startsWith("(")) { box.append(h("i", { class: "rub inline" }, chunk)); continue; }
    for (const m of chunk.matchAll(/\p{L}+(?:✠\p{L}+)?|✠|[^\p{L}✠]+/gu)) {
      const t = m[0];
      if (t === "✠") box.append(h("span", { class: "cross" }, "✠"));
      else if (/\p{L}/u.test(t)) box.append(h("span", { class: "w", "data-w": t }, t.includes("✠") ? [t.split("✠")[0], h("span", { class: "cross" }, "✠"), t.split("✠")[1]] : t));
      else box.append(t);
    }
  }
  return box;
}
function english(text) {
  const box = h("div", { class: "en" });
  for (const c of text.split(/(\([^)]*\)|✠)/)) box.append(c.startsWith("(") ? h("i", { class: "rub inline" }, c) : c === "✠" ? h("span", { class: "cross" }, c) : c);
  return box;
}

const SIGN = { P: ["V.", "Priest"], V: ["V.", "Verse"], R: ["R.", "Response"], A: ["All", "All"] };

export function verses(lines, redraw) {
  const texts = lines.filter((l) => l.kind === "text");
  return h("div", { class: "verses" }, lines.map((l) => {
    if (l.kind === "rubric") return state.settings.rubrics && h("p", { class: "rub" }, l.en);
    if (!l.la) return null;
    if (l.kind === "proper") return proper(l, redraw);
    const next = texts[texts.indexOf(l) + 1];
    const show = !l.cont && (l.who === "R" || l.who === "A" || l.who === "V" || (l.who === "P" && next && next.who === "R"));
    const [sign, name] = SIGN[l.who] || [];
    const row = h("div", { "data-la": l.la, class: `verse ${l.who === "R" || l.who === "A" ? "resp" : ""} ${l.solemn ? "solemn" : ""}` },
      h("div", { class: "sign", title: show ? name : null }, show ? sign : ""), latin(l.la));
    if (state.settings.english) row.append(english(l.en));
    else {
      const b = button("Show English", () => b.replaceWith(english(l.en)), "peek", { "aria-label": `Show the English of: ${l.la.slice(0, 40)}` });
      row.append(b);
    }
    const note = l.note && state.settings.english !== false && h("p", { class: "rub ref" }, l.note);
    return l.ref || note ? [l.ref && h("p", { class: "rub ref" }, l.ref), row, note] : row;
  }));
}

let chosenPreface = ""; // "" means the one appointed for the Mass
function proper(l, redraw) {
  const own = properOf(l.slot);
  const others = db.slots[l.slot] || [];
  const other = others.find((x) => x.id === chosenPreface);
  const pick = others.length > 0 && h("label", {}, "Preface ", h("select", { id: `slot-${l.slot}`, onchange: (e) => { chosenPreface = e.target.value; redraw(); } },
    h("option", { value: "" }, "As appointed for this Mass"), others.map((x) => h("option", { value: x.id, selected: x === other }, x.en))));
  const rows = other ? other.lines : own;
  if (!rows) return h("div", { class: "proper" }, la(l.la, "b"), h("span", {}, l.en));
  return h("div", { class: "filled" }, h("div", { class: "proper" }, la((NAMES[l.slot] || [l.la])[0], "b"), h("span", {}, other ? other.en : mass().form.en), pick), verses(rows, redraw));
}

/** The glossary words used in these lines, longest first in order of appearance. */
export function keyWords(lines, max = 12) {
  const seen = new Set(), out = [];
  for (const l of lines) if (l.kind === "text") for (const w of wordsOf(l.la)) for (const v of db.words.get(w) || [])
    if (v.la.length > 4 && !seen.has(v.id)) { seen.add(v.id); out.push(v); }
  if (!out.length) return null;
  return h("details", { class: "keywords" }, h("summary", {}, "Key words and how to say them"),
    h("dl", {}, out.slice(0, max).map((v) => [h("dt", {}, la(v.la), h("span", { class: "say" }, respell(v.la)), listen([["Listen", v.la]])), h("dd", {}, v.en)])));
}

/* ---- word sheet ---- */
let sheet, last;
export function closeSheet() { hush(); if (!sheet) return; sheet.remove(); sheet = null; last?.classList.remove("on"); }
export function initSheet() {
  document.addEventListener("click", (e) => {
    const w = e.target.closest?.(".w");
    if (w) openSheet(w); else if (sheet && !sheet.contains(e.target)) closeSheet();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
}
function openSheet(el) {
  closeSheet(); last = el; el.classList.add("on");
  const word = el.dataset.w.replace("✠", ""), hits = lookup(word), verse = el.closest(".verse")?.dataset.la;
  sheet = h("aside", { class: "sheet", role: "dialog", "aria-label": `About ${word}` },
    h("div", { class: "sheet-head" }, la(word, "b"), h("span", { class: "say" }, respell(word)), button("Close", closeSheet, "quiet")),
    listen([["Listen", word], ["Slowly", word, 0.5], ...(verse ? [["Whole verse", verse]] : [])]),
    hits.map((v) => h("p", {}, plain(v.la) !== plain(word) && ["from ", la(v.la, "i"), " "], h("strong", {}, v.en), h("span", { class: "gram" }, v.gram))),
    !hits.length && h("p", { class: "gram" }, "Not in the word list yet. The verse’s English gives the sense."),
    h("a", { href: "#sounds" }, "Pronunciation guide"));
  document.body.append(sheet);
}
