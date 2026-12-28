// The recordings (audio/*.mp3, made ahead of time by tools/audio) and keeping them on the device for use offline.
// data/audio.json lists them: "core" for the prayers, Ordinary and phrases, "masses" for the Propers of each Mass.
import { db } from "./data.js";
import { audioName } from "./phonetics.js";
import { mass, nextMasses } from "./propers.js";

const STORE = "introibo_audio"; // apart from the app's own cache, so that an update does not download it all again
const AHEAD = 4; // Masses kept ready, today's or the next one first
export const canKeep = "caches" in window && window.top === window.self && !window.__INTROIBO_DATA__ && /^https?:$/.test(location.protocol);
const url = (name) => new URL(`audio/${name}.mp3`, document.baseURI).href;

let known;
const list = () => db.audio || { core: [], masses: {} };
function has(name) {
  known ||= new Set([...list().core, ...Object.values(list().masses).flat()]);
  return !window.__INTROIBO_DATA__ && known.has(name);
}

async function fetchOne(name) {
  const hit = canKeep && await caches.match(url(name), { cacheName: STORE }).catch(() => null);
  if (hit) return hit;
  const res = await fetch(url(name));
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  if (canKeep) await caches.open(STORE).then((c) => c.put(url(name), res.clone())).catch(() => {});
  return res;
}

/* ---- playing ---- */
const ready = new Map(); // name -> address of the loaded sound, so that a tap can play it at once
async function load(name) {
  if (ready.has(name)) return ready.get(name);
  const blob = await (await fetchOne(name)).blob();
  if (ready.has(name)) return ready.get(name);
  const src = URL.createObjectURL(new Blob([blob], { type: "audio/mpeg" }));
  ready.set(name, src);
  if (ready.size > 12) { const [old, a] = ready.entries().next().value; ready.delete(old); if (a !== player.src) URL.revokeObjectURL(a); }
  return src;
}
export function prepare(text) { const n = audioName(text); if (has(n)) load(n).catch(() => {}); }

const player = new Audio();
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
let turn = 0;
export function stop() { turn++; player.pause(); }
/** Play the recording of a text. Returns false when there is none; onfail is called if it cannot be played. */
export function play(text, pace, onfail) {
  const name = audioName(text);
  if (!has(name)) return false;
  stop();
  const mine = turn;
  const go = (src) => {
    if (mine !== turn) return;
    player.src = src; player.defaultPlaybackRate = player.playbackRate = pace; player.preservesPitch = true;
    return player.play();
  };
  const failed = (e) => { if (mine === turn && e?.name !== "AbortError") onfail(); };
  if (ready.has(name)) go(ready.get(name)).catch(failed);
  else {
    player.src = SILENCE; player.play().catch(() => {}); // Safari lets a player start later only if a tap has started it once
    load(name).then(go).catch(failed);
  }
  return true;
}

/* ---- keeping ---- */
/** "none" when a Mass has no recordings, otherwise "saved" or "missing". */
export async function massAudio(id) {
  const names = list().masses[id];
  if (!names || !canKeep) return "none";
  const have = await kept();
  return names.every((n) => have.has(n)) ? "saved" : "missing";
}
const kept = async () => new Set((await (await caches.open(STORE)).keys()).map((r) => r.url.match(/([^/]+)\.mp3$/)?.[1]));

let busy = null, again = false;
/** Bring the device up to date: prayers and Ordinary, the coming Masses and the one chosen. Older Masses are let go. */
export function keep(onchange = () => {}) {
  if (!canKeep || !db.audio) return Promise.resolve();
  if (busy) { again = true; return busy; }
  return busy = (async () => {
    try {
      do {
        again = false;
        const l = list(), ids = [mass().form.id, ...nextMasses(AHEAD)];
        const want = [...new Set([...ids.slice(0, 2).flatMap((id) => l.masses[id] || []), ...l.core, ...ids.flatMap((id) => l.masses[id] || [])])];
        const have = await kept(), missing = want.filter((n) => !have.has(n));
        for (let i = 0; i < missing.length; i += 4) await Promise.all(missing.slice(i, i + 4).map(fetchOne));
        const c = await caches.open(STORE), wanted = new Set(want);
        for (const n of have) if (!wanted.has(n)) await c.delete(url(n));
        onchange();
      } while (again);
    } catch { onchange(); } // offline: it goes on the next time the app is opened or comes back online
    finally { busy = null; }
  })();
}
