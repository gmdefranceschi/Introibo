import { h, button, la } from "../dom.js";
import { db } from "../data.js";
import { state, save } from "../store.js";
import { dayNumber } from "../srs.js";
import { verses, keyWords } from "../reader.js";
import { toolbar } from "./mass.js";

export function prayers() {
  const groups = [...new Set(db.prayers.items.map((p) => p.group))];
  return h("article", { class: "wide" }, h("header", {}, la("Preces", "h1"), h("p", { class: "sub" }, "Prayers to learn by heart")),
    h("div", { class: "groups" }, groups.map((g) => h("section", {}, h("h2", {}, g), h("ul", { class: "index" }, db.prayers.items.filter((p) => p.group === g).map((p) =>
      h("li", {}, h("a", { href: `#prayer-${p.id}` }, la(p.title), h("span", { class: "en" }, p.en), state.byHeart[p.id] && h("span", { class: "heart" }, "by heart")))))))));
}

export function prayer(id, redraw) {
  const p = db.prayers.items.find((x) => x.id === id);
  if (!p) return prayers();
  const known = !!state.byHeart[p.id];
  const mark = button(known ? "Known by heart" : "Mark as known by heart", () => {
    if (known) delete state.byHeart[p.id]; else state.byHeart[p.id] = dayNumber();
    save(); redraw();
  }, "btn", { "aria-pressed": String(known) });
  return h("article", {}, h("a", { href: "#prayers", class: "back" }, "All prayers"),
    h("header", {}, la(p.title, "h1"), h("p", { class: "sub" }, p.en)), p.note && h("p", { class: "note" }, p.note),
    toolbar(redraw, false), verses(p.lines, redraw), keyWords(p.lines), h("p", { class: "after" }, mark));
}
