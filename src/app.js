import { h } from "./dom.js";
import { load } from "./data.js";
import { state } from "./store.js";
import { initSheet, closeSheet } from "./reader.js";
import { mass } from "./views/mass.js";
import { choose } from "./propers.js";
import { prayers, prayer } from "./views/prayers.js";
import { cards } from "./views/cards.js";
import { quiz } from "./views/quiz.js";
import { progress } from "./views/progress.js";
import { propers } from "./views/propers.js";
import { sounds } from "./views/sounds.js";
import * as sync from "./sync.js";
import { keep } from "./audio.js";

// To add a page: write a view, add it here, and add a ribbon in index.html.
const ROUTES = [
  [/^mass(?:-(.+))?$/, "mass", (m, r) => mass(m[1], r)],
  [/^propers$/, "mass", (m, r) => propers(r)],
  [/^propers-(.+)$/, "mass", (m, r) => { choose(m[1], null); history.replaceState(null, "", "#propers"); return propers(r); }], // from a card
  [/^prayers$/, "prayers", () => prayers()],
  [/^prayer-(.+)$/, "prayers", (m, r) => prayer(m[1], r)],
  [/^cards$/, "cards", (m, r) => cards(r)],
  [/^quiz$/, "quiz", (m, r) => quiz(r)],
  [/^sounds$/, "sounds", () => sounds()],
  [/^progress$/, "progress", (m, r) => progress(r)],
];
const main = document.querySelector("main");

function draw() {
  closeSheet();
  const name = location.hash.slice(1) || "mass";
  let hit = ROUTES.map(([re, tab, view]) => ({ m: name.match(re), tab, view })).find((x) => x.m);
  if (!hit) hit = { m: ["mass"], tab: "mass", view: ROUTES[0][2] };
  document.documentElement.style.setProperty("--size", state.settings.size);
  main.replaceChildren(hit.view(hit.m, draw));
  for (const a of document.querySelectorAll(".ribbons a")) if (a.dataset.tab === hit.tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
}

async function start() {
  try { await load(); } catch (err) {
    main.replaceChildren(h("p", {}, "The texts did not load. Reload the page while you are online once, or open the app from a web server rather than as separate files."));
    console.error(err); return;
  }
  initSheet(); draw();
  addEventListener("hashchange", () => { draw(); scrollTo(0, 0); });
  // Show what another device did, but never under a finger: not while typing, nor while reading a text.
  sync.start((statusOnly) => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName), page = location.hash.slice(1);
    if (!typing && (page === "progress" || (!statusOnly && /^(cards|prayers)$/.test(page)))) draw();
  });
  // Offline: the service worker keeps every file. It needs https (or localhost) and its own tab.
  if ("serviceWorker" in navigator && window.top === window.self && !window.__INTROIBO_DATA__ && (location.protocol === "https:" || location.hostname === "localhost"))
    navigator.serviceWorker.register("sw.js").catch(console.error);
  // Recordings for the coming Masses are fetched whenever the app is opened, brought back to the front or back online.
  const refresh = () => { if (document.visibilityState === "visible" && navigator.onLine) keep(); };
  refresh();
  addEventListener("online", refresh); document.addEventListener("visibilitychange", refresh);
}
start();
