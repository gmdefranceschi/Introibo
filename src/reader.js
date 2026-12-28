// Draws parallel verses, and the sheet that opens when a Latin word is tapped.
import { h, button, la } from "./dom.js";
import { db, lookup, wordsOf, stripRubrics } from "./data.js";
import { respell, plain } from "./phonetics.js";
import { state } from "./store.js";
import { listen, hush } from "./speech.js";
import { mass, proper as properOf, NAMES } from "./propers.js";
import { add, remove, has, existing, keyFor, find } from "./mycards.js";
import { enqueue, dequeue } from "./views/cards.js";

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
    const row = h("div", { "data-la": l.la, "data-en": l.en, class: `verse ${l.who === "R" || l.who === "A" ? "resp" : ""} ${l.solemn ? "solemn" : ""}` },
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

/* ---- the sheet for a word or a phrase, where cards are made ---- */
let sheet;          // the open panel
let pick = null;    // { row, from, to }: words chosen in one verse, by position
let picking = false; // true while the reader is choosing a phrase

const inRow = (row) => [...row.querySelectorAll(":scope > .la .w")];
const paint = () => {
  document.querySelectorAll(".w.on").forEach((w) => w.classList.remove("on"));
  if (pick) inRow(pick.row).slice(pick.from, pick.to + 1).forEach((w) => w.classList.add("on"));
};
export function closeSheet() { hush(); pick = null; picking = false; paint(); sheet?.remove(); sheet = null; }

/** The "Make a card" button: ask for the words. */
export function startCard() { closeSheet(); picking = true; show(); }

export function initSheet() {
  document.addEventListener("click", (e) => {
    const w = e.target.closest?.(".verse .w");
    if (w) return tap(w);
    if (sheet && !e.composedPath().includes(sheet) && !e.target.closest?.(".make") && !selected()) closeSheet();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
  // Highlighting text in a verse chooses those words.
  let wait;
  document.addEventListener("selectionchange", () => { clearTimeout(wait); wait = setTimeout(() => {
    const s = selected();
    if (!s || (pick && pick.row === s.row && pick.from === s.from && pick.to === s.to)) return;
    pick = s; picking = false; show();
  }, 350); });
}
function selected() {
  const s = getSelection();
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const range = s.getRangeAt(0), at = range.startContainer;
  const row = (at.nodeType === 1 ? at : at.parentElement)?.closest(".verse");
  if (!row) return null;
  // A selection that only touches the edge of a word does not take the word.
  const hit = inRow(row).map((w, i) => {
    if (!range.intersectsNode(w)) return -1;
    const part = document.createRange(); part.selectNodeContents(w);
    if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) part.setStart(range.startContainer, range.startOffset);
    if (range.compareBoundaryPoints(Range.END_TO_END, part) < 0) part.setEnd(range.endContainer, range.endOffset);
    return part.toString() ? i : -1;
  }).filter((i) => i >= 0);
  return hit.length ? { row, from: hit[0], to: hit.at(-1) } : null;
}
function tap(w) {
  const row = w.closest(".verse"), i = inRow(row).indexOf(w);
  if (picking && pick && pick.row === row) pick = { row, from: Math.min(pick.start ?? pick.from, i), to: Math.max(pick.start ?? pick.from, i), start: pick.start ?? pick.from };
  else pick = { row, from: i, to: i, start: i };
  show();
}
/** The chosen words with their punctuation, without rubrics and crosses. */
function chosen() {
  const w = inRow(pick.row), r = document.createRange();
  r.setStartBefore(w[pick.from]); r.setEndAfter(w[pick.to]);
  const box = h("div"); box.append(r.cloneContents());
  box.querySelectorAll(".inline, .cross").forEach((x) => x.remove());
  return box.textContent.replace(/\s+/g, " ").replace(/ ([,;:.!?])/g, "$1").trim();
}
/** Where the verse stands, so that a card can link back to it. */
function place(row) {
  const f = mass().form, part = row.closest(".one-proper")?.querySelector("h2 .en")?.textContent;
  const title = row.closest("article")?.querySelector("header .sub")?.textContent;
  const own = part || row.closest(".filled");
  return { verse: row.dataset.la, english: row.dataset.en, from: own ? `${f.en}, ${part || title}` : title, route: own ? `propers-${f.id}` : location.hash.slice(1) || "mass" };
}

function show() {
  hush(); paint();
  if (!sheet) { sheet = h("aside", { class: "sheet", role: "dialog" }); document.body.append(sheet); }
  const close = button("Close", closeSheet, "quiet");
  if (!pick) {
    sheet.setAttribute("aria-label", "Make a card");
    sheet.replaceChildren(h("div", { class: "sheet-head" }, h("b", { class: "ask" }, "Make a card"), close),
      h("p", {}, "Tap a Latin word. For a phrase, tap its first word and then its last."));
    return;
  }
  const text = chosen(), many = pick.to > pick.from, count = inRow(pick.row).length, where = place(pick.row);
  const whole = pick.from === 0 && pick.to === count - 1 && count > 1;
  sheet.setAttribute("aria-label", `About ${text}`);
  const mode = (label, on, fn) => button(label, () => { fn(); show(); }, "tog", { "aria-pressed": String(on) });
  const span = count > 1 && h("div", { class: "seg", role: "group", "aria-label": "How much to choose" },
    mode("Word", !many && !picking, () => { const i = pick.start ?? pick.from; pick = { ...pick, from: i, to: i, start: i }; picking = false; }),
    mode("Phrase", !whole && (many || picking), () => { const i = pick.start ?? pick.from; if (whole) pick = { ...pick, from: i, to: i, start: i }; picking = true; }),
    mode("Whole verse", whole, () => { pick = { ...pick, start: pick.start ?? pick.from, from: 0, to: count - 1 }; picking = false; }));
  sheet.replaceChildren(...[
    h("div", { class: "sheet-head" }, la(text, "b", many ? "la long" : "la"), !many && h("span", { class: "say" }, respell(text)), close),
    listen([["Listen", whole ? pick.row.dataset.la : text], ["Slowly", whole ? pick.row.dataset.la : text, 0.5], ...(whole ? [] : [["Hear the verse", pick.row.dataset.la]])]),
    span, picking && !whole && h("p", { class: "gram hint" }, many ? "To change the phrase, tap a different last word." : "Now tap the last word of the phrase."),
    ...(many ? phrase(text, where, whole) : word(text, where)),
  ].filter(Boolean));
  // Keep the chosen words in sight above the panel.
  const words = inRow(pick.row), low = words[pick.to].getBoundingClientRect().bottom, top = sheet.getBoundingClientRect().top;
  if (low > top - 12) scrollBy({ top: low - top + 40 });
}

function saved(key) {
  return h("p", { class: "added", role: "status" }, h("b", {}, "In your cards. "), h("a", { href: "#cards" }, "Open cards"), " ",
    button("Remove", () => { dequeue(key); remove(key); show(); }, "quiet"));
}
const keep = (card) => { enqueue(add(card)); picking = false; show(); };

function word(text, where) {
  const hits = lookup(text);
  if (!hits.length) return maker(text, where, "");
  return [...hits.map((v) => h("div", { class: "hit" }, h("p", {}, plain(v.la) !== plain(text) && ["from ", la(v.la, "i"), " "], h("strong", {}, v.en), h("span", { class: "gram" }, v.gram)),
    has(`v:${v.id}`) ? saved(`v:${v.id}`) : button("Make a card", () => keep({ key: `v:${v.id}`, la: text, where }), "btn", { "aria-label": `Make a card of ${v.la}, ${v.en}` }))),
    h("a", { href: "#sounds" }, "Pronunciation guide")];
}
function phrase(text, where, whole) {
  const c = existing(text);
  if (!c) return maker(text, where, whole ? stripRubrics(where.english || "") : "");
  return [h("p", {}, h("strong", {}, c.en)), has(c.key) ? saved(c.key) : button("Make a card", () => keep({ key: c.key, la: c.la, where }), "btn main")];
}
/** The learner gives the meaning, by tapping it in the verse's English or by typing. */
function maker(text, where, start) {
  const key = keyFor(text);
  if (has(key)) return [h("p", {}, h("strong", {}, find(key).en)), saved(key)];
  const box = h("textarea", { rows: 2, id: "meaning", placeholder: "Tap the English below, or type it" }); box.value = start;
  const warn = h("p", { class: "gram", role: "status" });
  const make = button("Make a card", () => {
    const en = box.value.trim();
    if (!en) { warn.textContent = "Add the meaning first."; return; }
    keep({ key, la: text, en, where });
  }, "btn main");
  const english = stripRubrics(where.english || "").replace(/✠/g, "").split(/\s+/).filter(Boolean);
  let a = null, b = null;
  const chips = english.map((t, i) => h("button", { type: "button", class: "ew", onclick: () => {
    if (a === null || b !== a) a = b = i; else { b = Math.max(a, i); a = Math.min(a, i); }
    chips.forEach((c, k) => c.setAttribute("aria-pressed", String(k >= a && k <= b)));
    box.value = english.slice(a, b + 1).join(" ").replace(/^[“"(]+|[,;:”")]+$/g, ""); warn.textContent = "";
  }, "aria-pressed": "false" }, t));
  return [h("label", { for: "meaning" }, "Meaning"), box, make, warn,
    !start && chips.length > 0 && h("div", { class: "pickable" }, h("p", { class: "gram" }, "In the verse’s English, tap the first and last words that match:"), h("div", { class: "ews" }, chips))];
}
