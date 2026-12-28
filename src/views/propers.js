import { h, button, la } from "../dom.js";
import { db } from "../data.js";
import { mass, choose, follow, neighbours, massesOn, proper, NAMES, longDate } from "../propers.js";
import { verses, keyWords } from "../reader.js";
import { toolbar } from "./mass.js";
import { keep, massAudio } from "../audio.js";

/** One line that says whether this Mass can be heard offline. */
function sound(id) {
  const box = h("p", { class: "sub", role: "status" });
  const tell = async (done) => {
    const s = await massAudio(id);
    box.textContent = s === "saved" ? "Recordings for this Mass are saved on this device." : s === "none" ? "No recordings for this Mass yet: Listen uses the device’s Italian voice."
      : done ? "Recordings for this Mass are not saved yet. Open this page while online." : "Saving the recordings for this Mass…";
  };
  tell(false).then(() => keep()).then(() => tell(true)).catch(() => {});
  return box;
}

export function propers(redraw) {
  const m = mass(), f = m.form, [prev, next] = neighbours(m.date);
  const go = (x) => { choose(x.id, x.date); redraw(); scrollTo(0, 0); };
  const same = m.date ? massesOn(m.date) : [];
  const groups = [...new Set(db.propers.forms.map((x) => x.group))];
  const pick = h("select", { id: "which-mass", onchange: (e) => go({ id: e.target.value, date: same.some((x) => x.id === e.target.value) ? m.date : null }) },
    groups.map((g) => h("optgroup", { label: g }, db.propers.forms.filter((x) => x.group === g).map((x) =>
      h("option", { value: x.id, selected: x === f }, x.en + (x.with ? `, with ${x.with.join(" and ")}` : ""))))));
  const slots = f.parts.map(([s]) => s);
  return h("article", {},
    h("div", { class: "days-nav" }, prev ? button("Earlier", () => go(prev), "quiet") : h("span"), h("span", {}, m.date ? longDate(m.date) : "Chosen from the list"), next ? button("Later", () => go(next), "quiet") : h("span")),
    h("header", {}, la(f.title, "h1"), h("p", { class: "sub" }, f.en, f.with && `, with ${f.with.join(" and ")}`)),
    sound(f.id),
    same.length > 1 && h("div", { class: "seg", role: "group", "aria-label": "Masses of this day" }, same.map((x) => button(x.en, () => go({ id: x.id, date: m.date }), "tog", { "aria-pressed": String(x === f) }))),
    h("label", { class: "which" }, "Another Mass", pick),
    m.chosen && button("Back to the next Mass on the calendar", () => { follow(); redraw(); }, "quiet"),
    h("p", { class: "whole" }, h("a", { href: "#mass-foot", class: "btn main" }, "Follow the whole Mass with these texts")),
    h("nav", { class: "jump", "aria-label": "Propers" }, slots.map((s) => button(NAMES[s][1].replace(/ (or|and|of|verse).*/, ""), () => document.getElementById(`p-${s}`).scrollIntoView(), "tog"))),
    toolbar(redraw, false),
    slots.map((s) => { const rows = proper(s, f); return h("section", { class: "one-proper", id: `p-${s}` }, h("h2", {}, la(NAMES[s][0]), h("span", { class: "en" }, NAMES[s][1])),
      s === "gospel" && rows.some((r) => /\(C\.\)/.test(r.la || "")) && h("p", { class: "rub" }, "C. the narrator, S. the other speakers, J. Christ."), verses(rows, redraw)); }),
    h("p", { class: "sub" }, "English of the readings and chants: Douay-Rheims Bible, Challoner revision. English of the prayers: The Roman Missal adapted to the use of the laity, Burns and Oates. Red notes mark what was adapted, or translated for this app."),
    keyWords(slots.flatMap((s) => proper(s, f)), 24));
}
