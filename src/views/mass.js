import { h, button, la } from "../dom.js";
import { db } from "../data.js";
import { state, set } from "../store.js";
import { verses, keyWords } from "../reader.js";

export function toolbar(redraw, rubrics = true) {
  const s = state.settings;
  const toggle = (label, on, fn) => button(label, fn, "tog", { "aria-pressed": String(on) });
  return h("div", { class: "tools", role: "group", "aria-label": "Reading options" },
    toggle("English", s.english, () => { set("english", !s.english); redraw(); }),
    rubrics && toggle("Rubrics", s.rubrics, () => { set("rubrics", !s.rubrics); redraw(); }),
    button("A−", () => { set("size", Math.max(0.85, +(s.size - 0.1).toFixed(2))); redraw(); }, "tog size", { "aria-label": "Smaller text" }),
    button("A+", () => { set("size", Math.min(1.6, +(s.size + 0.1).toFixed(2))); redraw(); }, "tog size", { "aria-label": "Larger text" }));
}

export function mass(id, redraw) {
  const parts = db.ordinary.parts;
  const i = Math.max(0, parts.findIndex((p) => p.id === id)), p = parts[i];
  const link = (q, dir) => q ? h("a", { href: `#mass-${q.id}`, class: dir }, h("small", {}, dir === "next" ? "Next" : "Previous"), q.en) : h("span");
  const go = h("select", { id: "part", "aria-label": "Part of the Mass", onchange: (e) => { location.hash = `mass-${e.target.value}`; } },
    parts.map((q) => h("option", { value: q.id, selected: q === p }, q.en)));
  const list = h("nav", { class: "parts", "aria-label": "Parts of the Mass" }, parts.map((q) => h("a", { href: `#mass-${q.id}`, "aria-current": q === p ? "true" : null }, q.en)));
  const again = (slots) => { for (const [k, v] of Object.entries(slots || {})) set(k, v); redraw(); };
  return h("div", { class: "with-side" }, list, h("article", {},
    h("div", { class: "pick" }, go),
    h("header", {}, la(p.title, "h1"), h("p", { class: "sub" }, p.en)),
    toolbar(redraw), verses(p.lines, again), keyWords(p.lines),
    h("nav", { class: "pager", "aria-label": "Previous and next part" }, link(parts[i - 1], "prev"), link(parts[i + 1], "next"))));
}
