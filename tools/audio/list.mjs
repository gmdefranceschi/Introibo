// Lists what needs a recording, and writes data/audio.json with the recordings that exist.
//   node tools/audio/list.mjs todo core|<mass id>...   prints [{ name, ipa, la }] still to be made
//   node tools/audio/list.mjs index                    writes data/audio.json
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { audioName, phonetic, plain, syllables } from "../../src/phonetics.js";
const root = fileURLToPath(new URL("../..", import.meta.url));
const read = (n) => JSON.parse(readFileSync(`${root}data/${n}.json`, "utf8"));
const P = read("propers");
const texts = (lines) => lines.filter((l) => l.la && l.kind !== "rubric" && l.kind !== "proper").map((l) => l.la);
const core = [...read("ordinary").parts, ...read("prayers").items, ...read("prefaces").items].flatMap((p) => texts(p.lines)).concat(read("phrases").items.map((p) => p.la));
const ofMass = (f) => f.parts.flatMap(([, id]) => texts(P.texts[id]));
const unique = (list) => { const m = new Map(); for (const la of list) if (/\p{L}/u.test(phonetic(la))) m.set(audioName(la), la); return m; };
// Some words are printed without their accent (as in the Consecration, or after a large initial). The voice needs the
// stress, so it is taken from the same word where the texts do print it, or from MORE. The texts are not changed.
const MORE = ["ætérni effundétur úterum pǽnitens perfectióne áccipe título turbátus nascerétur áliam intuére profértur eísdem adhǽsit Hebrǽi paradísum párvulos patérna Galilǽo prǽsidi prǽsidem prǽsidis pósui longǽvum eléctus reprobáre víduas loquéntur serpéntes ágitur animósa efféctos patéret círcuit récipit defénsor íllico agúntur áudio ádjuvat spelúncam ratióne speculatóres magnitúdinis hujuscémodi magnífica allátam prophéticum attendéntes elucéscat lúcifer amícta supérna tália inánis eléctis possédit ǽthera regiónis Cǽsare prǽside torquétur Matthǽo"];
const WORD = /[\p{L}\u0301\u0308]+/gu, bare = (w) => { const s = syllables(w); return s.length > 2 && !s.some((x) => x.stress); };
const accents = new Map(), missing = new Set();
for (const la of [...core, ...Object.values(P.texts).flatMap(texts), ...MORE]) for (const w of la.normalize("NFC").match(WORD) || []) if (/[áéíóúýǽ\u0301]/.test(w)) {
  const m = accents.get(plain(w)) || new Map(); accents.set(plain(w), m.set(w.toLowerCase(), (m.get(w.toLowerCase()) || 0) + 1));
}
const stressed = (la) => la.replace(/(?<=\p{L})✠(?=\p{L})/gu, "").normalize("NFC").replace(WORD, (w) => {
  if (!bare(w)) return w;
  const m = accents.get(plain(w)); if (!m) { missing.add(w); return w; }
  return [...m].sort((a, b) => b[1] - a[1])[0][0];
});
const have = (n) => existsSync(`${root}audio/${n}.mp3`);
const [cmd, ...given] = process.argv.slice(2);
// "all": every Mass, those that come soonest on the calendar first
const want = given[0] === "all" ? [...new Set([...Object.entries(read("calendar").dates).filter(([d]) => d >= new Date().toISOString().slice(0, 10)).flatMap(([, ids]) => ids), ...P.forms.map((f) => f.id)])] : given;
if (cmd === "todo") {
  const list = want.flatMap((w) => { if (w === "core") return core; const f = P.forms.find((x) => x.id === w); if (!f) throw new Error(`no Mass called ${w}`); return ofMass(f); });
  console.log(JSON.stringify([...unique(list)].filter(([n]) => !have(n)).map(([name, la]) => ({ name, la, ipa: phonetic(stressed(la.replace(/\([^)]*\)/g, " "))) }))));
  if (missing.size) console.error("no accent known for:", [...missing].join(" "));
} else if (cmd === "accents") { // every text, to see which words still lack an accent
  [...core, ...Object.values(P.texts).flatMap(texts)].forEach((la) => stressed(la.replace(/\([^)]*\)/g, " "))); console.log([...missing].join(" "));
  for (const [k, m] of accents) if (m.size > 1) console.log(k, [...m].map((x) => x.join("×")).join(" "));
} else if (cmd === "index") {
  const base = [...unique(core).keys()], inCore = new Set(base), used = new Set(base), masses = {};
  for (const f of P.forms) {
    const names = [...unique(ofMass(f)).keys()].filter((n) => !inCore.has(n));
    names.forEach((n) => used.add(n)); // a Mass that is only partly recorded keeps what it has
    if (names.every(have)) masses[f.id] = names;
  }
  for (const f of readdirSync(`${root}audio`)) if (f.endsWith(".mp3") && !used.has(f.slice(0, -4))) { unlinkSync(`${root}audio/${f}`); console.log("removed unused", f); }
  writeFileSync(`${root}data/audio.json`, JSON.stringify({ schema: 1, core: base.filter(have), masses }));
  console.log(base.filter(have).length, "of", base.length, "in core;", Object.keys(masses).length, "Masses complete");
}
