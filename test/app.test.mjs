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
