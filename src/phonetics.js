// Rule-based respelling for Roman (ecclesiastical) Latin, following the Liber Usualis.
// respell("cælórum") -> "cheh-LAW-room". Stress comes from the printed acute accent.

const SOFT = "eiyæœ";
const VOWEL = "aeiouyæœ";
const SOUND = { a: "ah", e: "eh", i: "ee", o: "aw", u: "oo", y: "ee", æ: "eh", œ: "eh", au: "ahw", eu: "ehw" };
const EU_DIPHTHONG = /^(euch|euge|heu$|seu$|ceu$|neu$)/;
const LIQUID_START = /[bcdfgkpt]/;

/** Lower case, without accents, crosses or diaeresis. Used as the lookup key for a word. */
export const plain = (w) => w.normalize("NFD").replace(/[\u0300-\u036f✠]/g, "").toLowerCase();

function letters(word) {
  const out = [];
  for (const ch of word.normalize("NFD").toLowerCase()) {
    if (ch === "\u0301") out[out.length - 1].stress = true;
    else if (ch === "\u0308") out[out.length - 1].split = true;
    else if (/[a-zæœ]/.test(ch)) out.push({ c: ch });
  }
  return out;
}

/** Turn letters into sound units: { v } for a vowel, { k } for a consonant sound. */
function units(word) {
  const L = letters(word), w = L.map((l) => l.c).join(""), out = [];
  const at = (i) => w[i] || "", isV = (i) => VOWEL.includes(at(i)) && at(i) !== "";
  const soft = (i) => at(i) !== "" && SOFT.includes(at(i));
  const cons = (...ks) => ks.forEach((k) => out.push({ k }));
  for (let i = 0; i < w.length; i++) {
    const c = w[i], n = at(i + 1);
    if (isV(i)) {
      const afterQu = at(i - 1) === "u" && (at(i - 2) === "q" || (at(i - 2) === "g" && at(i - 3) === "n")); // quia, réquiem: the u is no vowel
      if (c === "i" && !L[i].stress && isV(i + 1) && (i === 0 || (isV(i - 1) && !afterQu))) { cons("y"); continue; }
      const pair = c + n;
      const glide = pair === "au" || (pair === "eu" && EU_DIPHTHONG.test(w));
      if (glide && !L[i + 1].stress && !L[i + 1].split) { out.push({ v: pair, stress: L[i].stress }); i++; continue; }
      out.push({ v: c, stress: L[i].stress });
    } else if (c === "x") {
      if (n === "c" && soft(i + 2)) { cons("k", "sh"); i++; } else cons("ks");
    } else if (c === "s" && n === "c" && soft(i + 2)) { cons("sh"); i++; }
    else if (c === "c") {
      if (n === "h") { cons("k"); i++; }
      else if (n === "c" && soft(i + 2)) { cons("t", "ch"); i++; }
      else cons(soft(i + 1) ? "ch" : "k");
    } else if (c === "g") {
      if (n === "n") { cons("ny"); i++; }
      else if (n === "g" && soft(i + 2)) { cons("d", "j"); i++; }
      else cons(soft(i + 1) ? "j" : "g");
    } else if (c === "q") { cons("kw"); if (n === "u") i++; }
    else if (c === "n" && n === "g" && at(i + 2) === "u" && isV(i + 3)) { cons("n", "gw"); i += 2; }
    else if (c === "t") {
      if (n === "h") { cons("t"); i++; }
      else if (n === "i" && isV(i + 2) && i > 0 && !"stx".includes(at(i - 1)) && !L[i + 1].stress) cons("ts");
      else cons("t");
    } else if (c === "p" && n === "h") { cons("f"); i++; }
    else if (c === "h") { if (/^(mihi|nihil)/.test(w)) cons("k"); }
    else if (c === "j") cons("y");
    else if (c === "z") cons("dz");
    else cons(c);
  }
  return out;
}

/** Syllables as [{ text, stress }]. */
export function syllables(word) {
  const u = units(word), syl = [];
  let pending = [];
  for (const x of u) {
    if (x.k) { pending.push(x.k); continue; }
    let onset = pending;
    if (syl.length && pending.length > 1) {
      let keep = 1;
      const [a, b] = pending.slice(-2);
      if ((b === "r" || b === "l") && LIQUID_START.test(a) && a.length === 1) keep = 2;
      syl[syl.length - 1].text += pending.slice(0, -keep).join("");
      onset = pending.slice(-keep);
    }
    syl.push({ text: onset.join("") + SOUND[x.v], stress: !!x.stress });
    pending = [];
  }
  if (syl.length) syl[syl.length - 1].text += pending.join("");
  if (syl.length === 2 && !syl.some((s) => s.stress)) syl[0].stress = true;
  // Missals leave the accent off an initial capital: Angelus, Apostolus.
  if (syl.length > 2 && !syl.some((s) => s.stress) && /^[AEIOUÆŒ][^A-ZÆŒ]/.test(word)) syl[0].stress = true;
  return syl;
}

export function respell(text) {
  return (text.replace(/✠(?=[a-zæœáéíóúýǽ])/g, "").match(/[\p{L}\u0301\u0308]+/gu) || [])
    .map((w) => syllables(w).map((s) => (s.stress ? s.text.toUpperCase() : s.text)).join("-")).join(" ");
}

const GRAVE = { a: "à", e: "è", i: "ì", o: "ò", u: "ù" };
const FRONT = /^[eèiì]/;
/** The same sounds in Italian spelling, so that an Italian voice reads them the Roman way: cælum -> "cèlum". */
export function italian(word) {
  const u = units(word), marks = syllables(word);
  const vowels = u.filter((x) => x.v).length;
  let n = -1, out = "";
  const spelt = u.map((x) => {
    if (x.k) return x;
    n++;
    const v = x.v.replace(/[æœ]/g, "e").replace("y", "i");
    return { v: vowels > 1 && marks[n].stress ? GRAVE[v[0]] + v.slice(1) : v };
  });
  spelt.forEach((x, i) => {
    if (x.v) { out += x.v; return; }
    const next = spelt[i + 1] || {}, front = FRONT.test(next.v || "");
    if (x.k === "t" && next.k === "ch") out += "c";
    else if (x.k === "d" && next.k === "j") out += "g";
    else if (x.k === "k") out += front ? "ch" : "c";
    else if (x.k === "g") out += front ? "gh" : "g";
    else out += { ch: "c", sh: "sc", j: "g", ny: "gn", ts: "z", dz: "z", ks: "x", kw: "qu", gw: "gu", y: "i" }[x.k] || x.k;
  });
  return out;
}

const IPA_V = { a: "a", e: "e", i: "i", o: "o", u: "u", y: "i", æ: "e", œ: "e", au: "aw", eu: "ew" };
const IPA_STRESSED = { ...IPA_V, e: "ɛ", o: "ɔ", æ: "ɛ", œ: "ɛ" };
const IPA_C = { ch: "ʧ", sh: "ʃ", j: "ʤ", ny: "ɲ", ts: "ʦ", dz: "ʣ", kw: "kw", gw: "ɡw", y: "j", g: "ɡ" };
const UNSTRESSED = new Set("et in ad de ex a ab e ut ne si per cum aut nec ac at te me se tu qui quæ quod sub pro".split(" "));
/** One word in phonetic signs, for the voice that makes the recordings (tools/audio). */
export function ipa(word) {
  const u = units(word), marks = syllables(word);
  const sign = (x) => x?.k && (IPA_C[x.k] || x.k);
  let n = -1, out = "";
  u.forEach((x, i) => {
    if (x.v) {
      n++;
      const stress = marks.length > 1 ? marks[n].stress : !UNSTRESSED.has(word.toLowerCase());
      out += stress ? `ˈ${IPA_STRESSED[x.v]}` : IPA_V[x.v];
      return;
    }
    const a = sign(u[i - 1]), me = sign(x), b = sign(u[i + 1]);
    const pair = (p, q) => (p === q && p.length === 1) || (p === "t" && q === "ʧ") || (p === "d" && q === "ʤ"); // a doubled consonant is held
    if (b && pair(me, b)) return;
    out += me + (a && pair(a, me) ? "ː" : "");
  });
  return out;
}
/** A text in phonetic signs, without rubrics and crosses. Its recording is filed under audioName() of this. */
export const phonetic = (text) => text.replace(/\([^)]*\)/g, " ").replace(/\bN\. et N\./g, "").replace(/\bN\./g, "").replace(/-/g, " ").replace(/(?<=\p{L})✠(?=\p{L})/gu, "").replace(/✠/g, "")
  .replace(/[\p{L}\u0301\u0308]+/gu, ipa).replace(/\s+/g, " ").replace(/ ([,;:.!?])/g, "$1").trim();
export function audioName(text) {
  const s = phonetic(text);
  let a = 0xdeadbeef, b = 0x41c6ce57; // cyrb53, a small hash that gives the same name here and in the build
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
