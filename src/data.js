// Loads the texts and builds the indexes that the views use.
// To add a text, edit or add a JSON file in data/ (see README) and list it in FILES.
import { plain } from "./phonetics.js";

const FILES = ["ordinary", "prefaces", "prayers", "vocabulary", "phrases", "pronunciation", "notes", "propers", "calendar", "audio"];
export const db = {};

export async function load() {
  const embedded = window.__INTROIBO_DATA__; // set only in the single-file build
  await Promise.all(FILES.map(async (name) => {
    if (embedded) { db[name] = embedded[name]; return; }
    const res = await fetch(`data/${name}.json`);
    if (!res.ok) throw new Error(`data/${name}.json: ${res.status}`);
    db[name] = await res.json();
  }));

  // Proper slots: an <slot name> in the Ordinary shows the texts registered here.
  db.slots = { [db.prefaces.slot]: db.prefaces.items };

  db.words = new Map(); // looked-up form -> vocabulary entries
  for (const v of db.vocabulary.items) for (const f of v.forms) db.words.set(f, [...(db.words.get(f) || []), v]);

  // Every verse with where it comes from, for examples and for the quiz.
  db.verses = [];
  for (const p of db.ordinary.parts) for (const l of p.lines) if (l.kind === "text") db.verses.push({ ...l, from: p.en, route: `mass-${p.id}` });
  for (const p of db.prayers.items) for (const l of p.lines) db.verses.push({ ...l, from: p.en, route: `prayer-${p.id}` });
  for (const v of db.verses) v.set = new Set(wordsOf(v.la));

  // Exchanges: a response said by the server or the people, with the line before it.
  db.exchanges = [];
  const seen = new Set();
  for (const p of db.ordinary.parts) {
    const t = p.lines.filter((l) => l.kind === "text");
    t.forEach((l, i) => {
      if (!(l.who === "R") || l.cont || i === 0 || t[i - 1].who === "R" || wordsOf(l.la).length < 2) return;
      if (l.la.length > 160 || seen.has(l.la)) return;
      seen.add(l.la); db.exchanges.push({ cue: t[i - 1], line: l, from: p.en });
    });
  }
  db.cards = [
    ...db.phrases.items.map((p) => ({ key: `p:${p.id}`, deck: "phrases", la: p.la, en: p.en, ...where(p.la) })),
    ...db.vocabulary.items.map((v) => ({ key: `v:${v.id}`, deck: "words", la: v.la, en: v.en, gram: v.gram, ...example(v) })),
  ];
}

/** Latin words of a verse, without the rubrics printed inside it. */
export const wordsOf = (s) => (stripRubrics(s).replace(/(?<=\p{L})✠(?=\p{L})/gu, "").match(/\p{L}+/gu) || []).map(plain);
export const stripRubrics = (s) => s.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
export const lookup = (word) => db.words.get(plain(word)) || [];

function where(la) {
  const v = db.verses.find((x) => x.la.includes(la));
  return v ? { from: v.from, route: v.route } : {};
}
/** The shortest verse that uses the word, so that a card shows it in use. */
function example(v) {
  const hits = db.verses.filter((x) => v.forms.some((f) => x.set.has(f)));
  hits.sort((a, b) => a.la.length - b.la.length);
  const x = hits.find((y) => y.set.size > 2) || hits[0];
  return x ? { example: { la: stripRubrics(x.la), en: stripRubrics(x.en) }, from: x.from, route: x.route } : {};
}
