import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { respell, plain, italian } from "../src/phonetics.js";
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
  const cases = { "cælórum": "cheh-LAW-room", "excélsis": "ehk-SHEHL-sees", Agnus: "AH-nyoos", mihi: "MEE-kee", "grátias": "GRAH-tsee-ahs", "descéndit": "deh-SHEHN-deet",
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
