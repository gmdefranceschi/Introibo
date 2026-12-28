import { h, button, la } from "../dom.js";
import { db } from "../data.js";
import * as store from "../store.js";
import { dayNumber, isKnown } from "../srs.js";
import { MODES } from "./quiz.js";
import { myCards } from "../mycards.js";
import * as sync from "../sync.js";

let asking = false, message = "";
let note = "", deleting = false, working = false;

function syncing(redraw) {
  if (!sync.available()) return [h("h2", {}, "Use it on several devices"), h("p", {}, "This copy cannot sync. The copy at ", h("a", { href: "https://gmdefranceschi.github.io/Introibo/#progress", target: "_blank", rel: "noopener" }, "gmdefranceschi.github.io/Introibo"), " can. To move your progress there, copy a backup here and restore it there.")];
  const me = sync.account(), run = async (fn) => { working = true; note = ""; redraw(); try { await fn(); } catch (e) { note = e.message; } working = false; redraw(); };
  if (!me) {
    const email = h("input", { type: "email", id: "sync-email", autocomplete: "username", required: true, autocapitalize: "off", spellcheck: "false" });
    const pass = h("input", { type: "password", id: "sync-pass", autocomplete: "current-password", required: true });
    return [h("h2", {}, "Sync between devices"),
      h("p", {}, "Sign in on each device to share your cards, reviews and quiz results. Without signing in, everything stays on this device."),
      h("form", { class: "signin", onsubmit: (e) => { e.preventDefault(); const p = pass.value; pass.blur(); run(() => sync.signIn(email.value.trim(), p)); } },
        h("label", { for: "sync-email" }, "Email"), email, h("label", { for: "sync-pass" }, "Password"), pass, h("button", { type: "submit", class: "btn main", disabled: working }, working ? "Signing in…" : "Sign in")),
      (note || sync.status) && h("p", { class: "note", role: "status" }, note || sync.status)];
  }
  const when = me.last ? new Date(me.last).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
  const text = sync.status === "syncing" ? "Syncing…" : sync.status === "offline" ? "No connection. Your progress is saved here and will sync when you are online." : sync.status || (sync.waiting() ? "Some progress is waiting to sync." : `Up to date${when && `, ${when}`}.`);
  return [h("h2", {}, "Sync between devices"), h("p", {}, "Signed in as ", h("b", {}, me.email), "."), h("p", { class: "note", role: "status" }, note || text),
    h("div", { class: "btns" }, button("Sync now", () => { note = ""; sync.sync(); }), button("Sign out", () => run(sync.signOut)),
      deleting ? [button("Yes, delete the online copy", () => { deleting = false; run(sync.deleteOnline); }, "btn danger"), button("Keep it", () => { deleting = false; redraw(); })] : button("Delete online copy", () => { deleting = true; redraw(); }))];
}

export function progress(redraw) {
  const s = store.state, today = dayNumber();
  const row = (name, known, learning, total, text = `${known} known, ${learning} learning, ${total} in all`) => h("div", { class: "meter" }, h("div", { class: "meter-t" }, h("b", {}, name), h("span", {}, text)),
    h("div", { class: "track", role: "img", "aria-label": `${known} known and ${learning} learning of ${total}` }, h("i", { class: "k", style: `width:${100 * known / total}%` }), h("i", { class: "l", style: `width:${100 * learning / total}%` })));
  const decks = [["Responses and phrases", "phrases"], ["Words", "words"]].map(([t, d]) => {
    const c = db.cards.filter((x) => x.deck === d), seen = c.filter((x) => s.cards[x.key]), k = seen.filter((x) => isKnown(s.cards[x.key])).length;
    return row(t, k, seen.length - k, c.length);
  });
  const made = myCards(), mineSeen = made.filter((x) => s.cards[x.key]), mineKnown = mineSeen.filter((x) => isKnown(s.cards[x.key])).length;
  if (made.length) decks.push(row("Cards you made", mineKnown, mineSeen.length - mineKnown, made.length));
  const hearts = db.prayers.items.filter((p) => s.byHeart[p.id]);
  const week = [...Array(14)].map((_, i) => today - 13 + i), max = Math.max(1, ...week.map((d) => s.days[d] || 0));
  const box = h("textarea", { id: "backup", rows: 3, placeholder: "Paste a backup here to restore it", "aria-label": "Backup text" });
  const say = (m) => { message = m; redraw(); };
  return h("article", {}, h("header", {}, la("Profectus", "h1"), h("p", { class: "sub" }, "A card counts as known once its next review is three weeks away")),
    decks, row("Prayers by heart", hearts.length, 0, db.prayers.items.length, `${hearts.length} of ${db.prayers.items.length}`),
    h("h2", {}, "Last 14 days"),
    h("div", { class: "days", role: "img", "aria-label": `Answers per day: ${week.map((d) => s.days[d] || 0).join(", ")}` }, week.map((d) => h("div", {}, h("span", {}, s.days[d] || ""), h("i", { style: `height:${(s.days[d] || 0) / max * 72}px` }), h("small", {}, new Date(d * 86400000).toLocaleDateString(undefined, { weekday: "narrow", timeZone: "UTC" }))))),
    h("h2", {}, "Quiz answers"),
    h("ul", { class: "plain" }, Object.entries(MODES).map(([k, [t]]) => { const q = s.quiz[k]; return h("li", {}, t, h("span", {}, q ? `${q.right} of ${q.total} right` : "not tried yet")); })),
    syncing(redraw),
    h("h2", {}, "Keep your progress"),
    h("p", {}, store.canSave() ? sync.account() ? "Progress is saved on this device and synced to your others. A backup is still a good idea now and then." : "Progress is saved in this browser only. Copy a backup to move it to another device." : "This browser is not letting the app save. Your progress will be lost when you close it, so copy a backup first."),
    box,
    h("div", { class: "btns" }, button("Copy backup", async () => { const t = store.exportText(); try { await navigator.clipboard.writeText(t); say("Backup copied. Paste it somewhere safe."); } catch { box.value = t; box.select(); } }),
      button("Restore", () => { try { store.importText(box.value); say("Backup restored."); } catch { say("That text is not a complete backup. Paste all of it and try again."); } }),
      asking ? [button(`Yes, erase my progress${sync.account() ? " on all my devices" : ""} (your own cards stay)`, () => { store.reset(); asking = false; say("Progress erased."); }, "btn danger"), button("Keep it", () => { asking = false; redraw(); })] : button("Erase progress", () => { asking = true; message = ""; redraw(); })),
    message && h("p", { class: "note", role: "status" }, message));
}
