import { h, button, la } from "../dom.js";
import { db } from "../data.js";
import * as store from "../store.js";
import { dayNumber, isKnown } from "../srs.js";
import { MODES } from "./quiz.js";

let asking = false, message = "";

export function progress(redraw) {
  const s = store.state, today = dayNumber();
  const row = (name, known, learning, total, text = `${known} known, ${learning} learning, ${total} in all`) => h("div", { class: "meter" }, h("div", { class: "meter-t" }, h("b", {}, name), h("span", {}, text)),
    h("div", { class: "track", role: "img", "aria-label": `${known} known and ${learning} learning of ${total}` }, h("i", { class: "k", style: `width:${100 * known / total}%` }), h("i", { class: "l", style: `width:${100 * learning / total}%` })));
  const decks = [["Responses and phrases", "phrases"], ["Words", "words"]].map(([t, d]) => {
    const c = db.cards.filter((x) => x.deck === d), seen = c.filter((x) => s.cards[x.key]), k = seen.filter((x) => isKnown(s.cards[x.key])).length;
    return row(t, k, seen.length - k, c.length);
  });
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
    h("h2", {}, "Keep your progress"),
    h("p", {}, store.canSave() ? "Progress is saved in this browser only. Copy a backup to move it to another device." : "This browser is not letting the app save. Your progress will be lost when you close it, so copy a backup first."),
    box,
    h("div", { class: "btns" }, button("Copy backup", async () => { const t = store.exportText(); try { await navigator.clipboard.writeText(t); say("Backup copied. Paste it somewhere safe."); } catch { box.value = t; box.select(); } }),
      button("Restore", () => { try { store.importText(box.value); say("Backup restored."); } catch { say("That text is not a complete backup. Paste all of it and try again."); } }),
      asking ? [button("Yes, erase my progress", () => { store.reset(); asking = false; say("Progress erased."); }, "btn danger"), button("Keep it", () => { asking = false; redraw(); })] : button("Erase progress", () => { asking = true; message = ""; redraw(); })),
    message && h("p", { class: "note", role: "status" }, message));
}
