// Which Mass is being followed, and its proper texts.
// data/calendar.json maps each Sunday and major feast to one or more Masses; data/propers.json holds the Masses.
import { db } from "./data.js";
import { state, save } from "./store.js";
import { dayNumber } from "./srs.js";

export const NAMES = {
  introit: ["Intróitus", "Introit"], collect: ["Orátio", "Collect"], epistle: ["Léctio", "Epistle or Lesson"], gradual: ["Graduále", "Gradual and chants"],
  gospel: ["Evangélium", "Gospel"], offertory: ["Offertórium", "Offertory"], secret: ["Secréta", "Secret"], preface: ["Præfátio", "Preface"],
  communicantes: ["Communicántes", "Communicantes of the feast"], hancigitur: ["Hanc ígitur", "Hanc igitur of the feast"], quipridie: ["Qui prídie", "Qui pridie of Holy Thursday"],
  communion: ["Commúnio", "Communion verse"], postcommunion: ["Postcommúnio", "Postcommunion"],
};
const iso = (n) => new Date(n * 86400000).toISOString().slice(0, 10); // from a local day number
const dates = () => Object.keys(db.calendar.dates);
export const form = (id) => db.propers.forms.find((f) => f.id === id);

/** Today's Mass if today is in the calendar, otherwise the next Sunday or feast. */
function upcoming() {
  const today = iso(dayNumber()), all = dates();
  return all.find((d) => d >= today) || all[all.length - 1];
}
/** { date, form }. A choice lasts for the day it was made, then the calendar takes over again. */
export function mass() {
  const c = state.mass;
  if (c && c.set === dayNumber() && form(c.id)) return { date: c.date, form: form(c.id), chosen: true };
  const date = upcoming(), ids = db.calendar.dates[date];
  return { date, form: form(ids[ids.length - 1]), chosen: false };
}
export function choose(id, date = null) { state.mass = { id, date, set: dayNumber() }; save(); }
export function follow() { delete state.mass; save(); }

/** Masses of the coming dates, nearest first. */
export function nextMasses(count) {
  const all = dates(), i = all.indexOf(upcoming());
  return all.slice(i, i + count).flatMap((d) => db.calendar.dates[d]);
}
/** The dates before and after the one shown, for the arrows. */
export function neighbours(date) {
  const all = dates(), at = date || upcoming(), i = all.indexOf(at);
  return [all[i - 1], all[i + 1]].map((d) => d && { date: d, id: db.calendar.dates[d].slice(-1)[0] });
}
export const massesOn = (date) => (db.calendar.dates[date] || []).map(form);

/** The rows of one proper, or null when this Mass has none. */
export function proper(slot, f = mass().form) {
  const p = f.parts.find(([s]) => s === slot);
  return p ? db.propers.texts[p[1]].map((r) => ({ kind: "text", ...r })) : null;
}
export const longDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
