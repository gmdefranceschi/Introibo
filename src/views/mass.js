import { h, button, la } from "../dom.js";
import { db } from "../data.js";
import { state, set } from "../store.js";
import { verses, keyWords, startCard } from "../reader.js";
import { mass as today, proper, longDate } from "../propers.js";

export function toolbar(redraw, rubrics = true) {
  const s = state.settings;
  const toggle = (label, on, fn) => button(label, fn, "tog", { "aria-pressed": String(on) });
  return h("div", { class: "tools", role: "group", "aria-label": "Reading options" },
    toggle("English", s.english, () => { set("english", !s.english); redraw(); }),
    rubrics && toggle("Rubrics", s.rubrics, () => { set("rubrics", !s.rubrics); redraw(); }),
    button("Make a card", startCard, "tog make"),
    button("A−", () => { set("size", Math.max(0.85, +(s.size - 0.1).toFixed(2))); redraw(); }, "tog size", { "aria-label": "Smaller text" }),
    button("A+", () => { set("size", Math.min(1.6, +(s.size + 0.1).toFixed(2))); redraw(); }, "tog size", { "aria-label": "Larger text" }));
}

/** Fit a part of the Ordinary to the Mass being followed. */
function linesFor(p, f) {
  const note = (en) => ({ kind: "rubric", en });
  if (p.id === "gloria" && f.noGloria) return [note("The Glória is omitted in this Mass.")];
  if (p.id === "credo" && f.noCredo) return [note("The Creed is omitted in this Mass.")];
  if (p.id === "gospel") return [...p.lines.slice(0, p.lines.findIndex((l) => l.la?.startsWith("Sequéntia"))), p.lines.find((l) => l.slot === "gospel")]; // the proper has the responses too
  if (p.id === "epistle") return p.lines.filter((l) => l.kind === "proper");
  if (p.id === "canon") return p.lines.map((l) => {
    const slot = l.la?.startsWith("Communicántes") ? "communicantes" : l.la?.startsWith("Hanc ígitur") ? "hancigitur" : l.la?.startsWith("Qui prídie") ? "quipridie" : null;
    const own = slot && proper(slot, f);
    return own ? [note(`Proper to this Mass: ${f.en}.`), { ...l, ...own[0], who: l.who }] : l;
  }).flat();
  if (p.id === "foot" && (f.requiem || f.noJudica)) return [note(f.requiem ? "In Masses for the Dead the psalm Júdica me is omitted: the priest goes from “Introíbo” to “Adjutórium nostrum.”" : "From Passion Sunday to Holy Thursday the psalm Júdica me is omitted: the priest goes from “Introíbo” to “Adjutórium nostrum.”"), ...p.lines];
  if (p.id === "communion" && f.requiem) return [note("In Masses for the Dead the Agnus Dei ends “dona eis réquiem,” said twice, and then “dona eis réquiem sempitérnam.” The kiss of peace and its prayer are omitted."), ...p.lines];
  if (p.id === "dismissal" && f.requiem) return [note("In Masses for the Dead the priest says “Requiéscant in pace,” we answer “Amen,” and there is no blessing."), ...p.lines];
  return p.lines;
}

export function mass(id, redraw) {
  const day = today();
  const parts = db.ordinary.parts;
  const i = Math.max(0, parts.findIndex((p) => p.id === id)), p = parts[i], lines = linesFor(p, day.form);
  const link = (q, dir) => q ? h("a", { href: `#mass-${q.id}`, class: dir }, h("small", {}, dir === "next" ? "Next" : "Previous"), q.en) : h("span");
  const go = h("select", { id: "part", "aria-label": "Part of the Mass", onchange: (e) => { location.hash = `mass-${e.target.value}`; } },
    parts.map((q) => h("option", { value: q.id, selected: q === p }, q.en)));
  const list = h("nav", { class: "parts", "aria-label": "Parts of the Mass" }, parts.map((q) => h("a", { href: `#mass-${q.id}`, "aria-current": q === p ? "true" : null }, q.en)));
  const again = (slots) => { for (const [k, v] of Object.entries(slots || {})) set(k, v); redraw(); };
  const own = lines.flatMap((l) => l.kind === "proper" ? proper(l.slot, day.form) || [] : [l]);
  return h("div", { class: "with-side" }, list, h("article", {},
    h("a", { href: "#propers", class: "day" }, h("small", {}, day.date ? longDate(day.date) : "Mass chosen from the list"), h("b", {}, day.form.en), h("span", {}, "See its Propers, or choose another Mass")),
    h("div", { class: "pick" }, go),
    h("header", {}, la(p.title, "h1"), h("p", { class: "sub" }, p.en)),
    toolbar(redraw), verses(lines, again), keyWords(own),
    h("nav", { class: "pager", "aria-label": "Previous and next part" }, link(parts[i - 1], "prev"), link(parts[i + 1], "next"))));
}
