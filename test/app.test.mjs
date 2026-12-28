import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { respell, plain, italian, ipa, phonetic, audioName } from "../src/phonetics.js";
import { review, isKnown } from "../src/srs.js";

const read = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), "utf8"));
const D = Object.fromEntries(["ordinary", "prefaces", "prayers", "vocabulary", "phrases", "pronunciation"].map((n) => [n, read(n)]));
const lines = [...D.ordinary.parts, ...D.prayers.items, ...D.prefaces.items].flatMap((p) => p.lines);
const texts = lines.filter((l) => l.kind === "text");
const words = new Set(texts.flatMap((l) => l.la.replace(/\([^)]*\)/g, " ").replace(/(?<=\p{L})✠(?=\p{L})/gu, "").match(/\p{L}+/gu)).map(plain));

test("ids are unique and every verse has both languages", () => {
  assert.equal(new Set(lines.map((l) => l.id)).size, lines.length);
  for (const k of ["vocabulary", "phrases", "prayers"]) assert.equal(new Set(D[k].items.map((x) => x.id)).size, D[k].items.length, k);
  for (const l of texts) assert.ok(l.la.trim() && l.en.trim(), l.id);
});
test("no source markup is left in the texts", () => {
  for (const l of lines) for (const s of [l.la, l.en]) if (s) {
    assert.doesNotMatch(s, /[&$#*_~{}<>]|wait\d|\/:|:\/| \+|  /, `${l.id}: ${s}`);
    assert.equal((s.match(/\(/g) || []).length, (s.match(/\)/g) || []).length, l.id);
  }
});
test("Saint Joseph is in the Canon, as in 1962", () => assert.ok(texts.some((l) => l.la.includes("sed et beáti Joseph, ejúsdem Vírginis Sponsi"))));
test("every phrase card is quoted from the texts", () => {
  for (const p of D.phrases.items) assert.ok(texts.some((l) => l.la.includes(p.la)), p.la);
});
test("every glossary form occurs in the texts", () => {
  const missing = D.vocabulary.items.flatMap((v) => v.forms.filter((f) => !words.has(f)).map((f) => `${v.id}:${f}`));
  assert.deepEqual(missing, []);
});
test("pronunciation follows the Roman rules", () => {
  const cases = { quia: "KWEE-ah", "réquiem": "REH-kwee-ehm", "cælórum": "cheh-LAW-room", "excélsis": "ehk-SHEHL-sees", Agnus: "AH-nyoos", mihi: "MEE-kee", "grátias": "GRAH-tsee-ahs", "descéndit": "deh-SHEHN-deet",
    ecce: "EHT-cheh", "Dómine": "DAW-mee-neh", "sánguinem": "SAHN-gwee-nehm", Deus: "DEH-oos", Angelus: "AHN-jeh-loos", "hóstiam": "AWS-tee-ahm", "laudámus": "lahw-DAH-moos", "bene✠díctam": "beh-neh-DEEK-tahm" };
  for (const [w, s] of Object.entries(cases)) assert.equal(respell(w), s, w);
});
test("every note belongs to a prayer and names a source", () => {
  for (const n of read("notes").items) { assert.ok(D.prayers.items.some((p) => p.id === n.prayer), n.prayer); assert.ok(n.text && n.sources.length && n.sources.every((s) => s.label && s.url.startsWith("https://"))); }
});
const P = read("propers"), CAL = read("calendar").dates;
const NEEDED = ["introit", "collect", "epistle", "gospel", "offertory", "secret", "preface", "communion", "postcommunion"];
test("every Mass has all its propers, in both languages", () => {
  assert.equal(new Set(P.forms.map((f) => f.id)).size, P.forms.length);
  for (const f of P.forms) {
    assert.ok(f.en && f.title && f.group, f.id);
    for (const s of NEEDED) assert.ok(f.parts.some(([x]) => x === s), `${f.id} lacks ${s}`);
    for (const [s, k] of f.parts) for (const r of P.texts[k]) {
      assert.ok(r.kind === "rubric" ? r.en : r.la && r.en, `${f.id} ${s}`);
      for (const t of [r.la, r.en, r.ref]) if (t) assert.doesNotMatch(t, /[⟦⟧<>&$#*_~{}]|  /, `${f.id} ${s}: ${t}`);
    }
  }
});
test("the readings and chants use the Douay-Rheims, not the earlier modern English", () => {
  for (const f of P.forms) for (const [s, k] of f.parts) if (["introit", "epistle", "gospel", "offertory", "communion"].includes(s))
    for (const r of P.texts[k]) assert.doesNotMatch(r.en, /(You|Your|Yours|Yourself)(?! )|O Lord, You|Your/, `${f.id} ${s}: ${r.en}`);
});
test("the calendar has every Sunday, and the right Mass on dates that can be checked by hand", () => {
  for (let d = Date.UTC(2026, 11, 27); d <= Date.UTC(2036, 11, 28); d += 7 * 864e5) assert.ok(CAL[new Date(d).toISOString().slice(0, 10)], new Date(d).toISOString());
  for (const ids of Object.values(CAL)) for (const id of ids) assert.ok(P.forms.some((f) => f.id === id), id);
  const en = (d) => CAL[d].map((id) => P.forms.find((f) => f.id === id).en);
  const cases = { "2027-02-10": "Ash Wednesday", "2027-03-28": "Easter Sunday", "2027-05-06": "Ascension", "2027-05-16": "Pentecost Sunday", "2027-05-27": "Corpus Christi", "2027-10-31": "Christ the King",
    "2027-11-21": "Last Sunday after Pentecost", "2027-11-28": "First Sunday of Advent", "2028-04-16": "Easter Sunday", "2029-04-01": "Easter Sunday", "2030-04-21": "Easter Sunday" };
  for (const [d, t] of Object.entries(cases)) assert.deepEqual(en(d), [t], d);
  assert.equal(CAL["2027-12-25"].length, 3); assert.equal(CAL["2027-11-02"].length, 3);
});
test("Italian spelling keeps the Roman sounds", () => {
  const cases = { "cælum": "cèlum", "Agnus": "àgnus", "grátias": "gràzias", "mihi": "mìchi", "ecce": "ècce", "descéndit": "descèndit", "jube": "iùbe", "qui": "qui", "Regína": "regìna", "peccáta": "peccàta", "laudámus": "laudàmus" };
  for (const [w, s] of Object.entries(cases)) assert.equal(italian(w), s, w);
});
test("intervals grow, and Again brings a card back", () => {
  let s = review(null, "good", 100); assert.equal(s.d, 101);
  s = review(s, "good", 101); assert.equal(s.i, 3);
  for (let i = 0; i < 4; i++) s = review(s, "good", s.d);
  assert.ok(isKnown(s)); assert.ok(s.i <= 365);
  s = review(s, "again", s.d); assert.equal(s.i, 0); assert.equal(s.l, 1);
  for (const g of ["hard", "good", "easy"]) assert.ok(review({ i: 10, e: 1.3, n: 3, l: 0, d: 0 }, g, 0).i > 10);
});
test("the service worker lists every file", () => {
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const root = new URL("..", import.meta.url);
  for (const d of ["src", "src/views", "data", "css", "icons"]) for (const f of readdirSync(new URL(d, root))) if (/\.\w+$/.test(f)) assert.ok(sw.includes(`"${d}/${f}"`), `${d}/${f}`);
  assert.ok(existsSync(new URL("index.html", root)));
});

test("old missal prayers: traditional English, no leftovers", async () => {
  const { readFile } = await import("node:fs/promises");
  const d = JSON.parse(await readFile(new URL("../data/propers.json", import.meta.url)));
  const keys = new Set(d.forms.flatMap((f) => f.parts.filter(([s]) => ["secret", "postcommunion", "preface"].includes(s)).map(([, k]) => k)));
  for (const k of keys) for (const r of d.texts[k]) {
    assert.equal("was" in r, false, k);
    if (r.la) { assert.ok(r.en, k); if (!/Humble your heads/.test(r.en)) assert.doesNotMatch(r.en, /\b(You|Your)\b/, k); }
  }
});

test("cards the learner makes: stored, listed first, and in the quiz only once learned", async () => {
  const { db } = await import("../src/data.js");
  const store = await import("../src/store.js");
  const my = await import("../src/mycards.js");
  db.cards = [{ key: "v:deus", deck: "words", la: "Deus", en: "God", gram: "Dei, m.", from: "x" }, { key: "p:a", deck: "phrases", la: "Et cum spíritu tuo.", en: "And with thy spirit." }];
  assert.equal(my.existing("et cum spíritu tuo").key, "p:a");
  const key = my.keyFor("Dóminus vobíscum,");
  my.add({ key, la: "Dóminus vobíscum", en: "The Lord be with you", where: { verse: "V. Dóminus vobíscum. Orémus.", english: "The Lord be with you. Let us pray.", from: "Collect", route: "mass-collect" } });
  my.add({ key: "v:deus", la: "Dei", where: { from: "Canon", route: "mass-canon" } });
  assert.equal(my.allCards().length, 3); // the app's own card is not duplicated
  assert.deepEqual(my.myCards().map((c) => c.key), ["v:deus", key]);
  assert.equal(my.find("v:deus").en, "God");
  const inQuiz = () => my.quizCards().some((c) => c.key === key);
  assert.equal(inQuiz(), false);
  store.state.cards[key] = review(null, "good", 100); assert.equal(inQuiz(), false);
  store.state.cards[key] = review(store.state.cards[key], "good", 101); assert.equal(inQuiz(), true);
  const backup = store.exportText();
  store.reset(); assert.ok(my.has(key)); assert.equal(inQuiz(), false); // erasing progress keeps the cards
  my.remove(key); assert.equal(my.has(key), false);
  store.importText(backup); assert.ok(my.has(key));
});

test("merging two devices: latest review wins, counts add up, removals carry over", async () => {
  const { merge, shared, same } = await import("../src/merge.js");
  const c = (day, i, n) => ({ i, e: 2.5, d: day + i, n, l: 0 });
  const base = shared({ cards: { a: c(10, 1, 1), b: c(10, 1, 1), gone: c(10, 1, 1) }, mine: { "m:x": { la: "x", en: "1" }, "m:y": { la: "y", en: "1" } }, days: { 10: 5 }, quiz: { la2en: { right: 3, total: 4 } } });
  const pad = shared(base), phone = shared(base);
  pad.cards.a = c(11, 3, 2); phone.cards.a = c(12, 1, 3); // both answered: phone later
  pad.cards.b = c(11, 3, 2); delete phone.cards.gone; delete phone.mine["m:y"];
  pad.mine["m:z"] = { la: "z", en: "3" }; pad.mine["m:x"].en = "2";
  pad.days[10] = 7; phone.days[10] = 6; phone.days[11] = 1;
  pad.quiz.la2en = { right: 4, total: 6 }; phone.quiz.la2en = { right: 5, total: 7 };
  const m = merge(pad, base, phone);
  assert.deepEqual(m.cards, { a: phone.cards.a, b: pad.cards.b });
  assert.deepEqual(m.mine, { "m:x": { la: "x", en: "2" }, "m:z": { la: "z", en: "3" } });
  assert.deepEqual(m.days, { 10: 8, 11: 1 });
  assert.deepEqual(m.quiz.la2en, { right: 6, total: 9 });
  assert.ok(same(merge(m, phone, phone), m)); // a repeat after a failed save changes nothing
  assert.deepEqual(merge(pad, null, pad).days, pad.days); // first sign-in with the same backup on both: not doubled
  assert.ok(same(merge(shared({}), null, m), m)); // a new device takes everything
});

test("the recording voice is given Roman sounds", () => {
  const cases = { "cælis": "ʧˈɛlis", "excélsis": "ekʃˈɛlsis", Agnus: "ˈaɲus", "quia": "kwˈia", "ecce": "ˈɛʧːe", "peccáta": "pekːˈata", "grátias": "ɡrˈaʦias", et: "et" };
  for (const [w, s] of Object.entries(cases)) assert.equal(ipa(w), s, w);
  assert.equal(phonetic("(Jungit manus) Ecce ✠ Agnus Dei."), "ˈɛʧːe ˈaɲus dˈɛi.");
});
test("every recording that is listed exists, and the core is complete", () => {
  const a = read("audio");
  for (const n of [...a.core, ...Object.values(a.masses).flat()]) assert.ok(existsSync(new URL(`../audio/${n}.mp3`, import.meta.url)), n);
  const { items } = D.phrases;
  for (const la of [...texts.map((l) => l.la), ...items.map((p) => p.la)]) if (/\p{L}/u.test(phonetic(la))) assert.ok(a.core.includes(audioName(la)), la);
});
