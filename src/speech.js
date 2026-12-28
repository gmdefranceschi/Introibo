// Says Latin: the recording where there is one (audio.js), otherwise the device's own Italian voice.
import { h } from "./dom.js";
import { stripRubrics } from "./data.js";
import { italian } from "./phonetics.js";
import { play, prepare, stop } from "./audio.js";

const synth = window.speechSynthesis;
export const canSpeak = !!synth && "SpeechSynthesisUtterance" in window;
let voices = [], current = null;
const refresh = () => { voices = synth.getVoices(); };
if (canSpeak) { refresh(); synth.addEventListener?.("voiceschanged", refresh); }

const NORMAL = 0.8; // the usual rate for the device voice, and the pace at which the recordings are made
const HELP = "No Italian voice answered. Check that the sound is on, and that an Italian voice is installed in your device’s speech settings.";

/** Rewrite each Latin word in Italian spelling and keep the punctuation, which gives the pauses. */
export const spoken = (text) => stripRubrics(text).replace(/\bN\./g, "").replace(/(?<=\p{L})✠(?=\p{L})/gu, "").replace(/✠/g, "")
  .replace(/\p{L}+/gu, italian).replace(/\s+/g, " ").trim();

export function speak(text, rate, onfail) {
  hush();
  if (!play(text, rate < NORMAL ? 0.7 : 1, () => device(text, rate, onfail))) device(text, rate, onfail);
}
function device(text, rate, onfail) {
  if (!canSpeak) { onfail("This browser cannot speak, and there is no recording of these words."); return; }
  refresh();
  const it = voices.filter((v) => /^it/i.test(v.lang));
  const voice = it.find((v) => v.localService) || it[0];
  if (voices.length && !voice) { onfail(HELP); return; }
  synth.cancel();
  const u = current = new SpeechSynthesisUtterance(spoken(text)); // held so that it is not collected while speaking
  u.lang = "it-IT"; u.rate = rate;
  if (voice) u.voice = voice;
  let started = false;
  u.onstart = () => { started = true; };
  u.onerror = (e) => { if (!["canceled", "interrupted"].includes(e.error)) onfail(HELP); };
  synth.speak(u);
  setTimeout(() => { if (!started && current === u && !synth.speaking) onfail(HELP); }, 3000);
}
export const hush = () => { stop(); if (canSpeak) { current = null; synth.cancel(); } };

/** Buttons that say a text. choices: [[label, text, rate]] */
export function listen(choices, cls = "") {
  for (const text of new Set(choices.map((c) => c[1]))) prepare(text);
  const note = h("span", { class: "gram", role: "status" });
  return h("span", { class: `listen ${cls}` }, choices.map(([label, text, rate = 0.8]) =>
    h("button", { type: "button", class: "hear", "aria-label": `${label}: ${text.slice(0, 60)}`, onclick: (e) => { e.stopPropagation(); note.textContent = ""; speak(text, rate, (m) => { note.textContent = m; }); } }, label)), note);
}
