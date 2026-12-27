// Spaced repetition: a small SM-2 variant. Pure functions, no storage, so it is easy to test.
// A card's state is { i: interval in days, e: ease, d: day number when due, n: reviews, l: lapses }.

/** Whole days since 1970 in the user's own time zone. */
export const dayNumber = (date = new Date()) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);

export const GRADES = ["again", "hard", "good", "easy"];

export function review(state, grade, today = dayNumber()) {
  const s = state ? { ...state } : { i: 0, e: 2.5, n: 0, l: 0 };
  const learning = s.i === 0;
  s.n += 1;
  if (grade === "again") {
    if (!learning) s.l += 1;
    s.e = Math.max(1.3, s.e - (learning ? 0 : 0.2));
    s.i = 0;
  } else if (learning) {
    s.i = { hard: 1, good: 1, easy: 4 }[grade];
  } else if (grade === "hard") {
    s.e = Math.max(1.3, s.e - 0.15);
    s.i = Math.max(s.i + 1, Math.round(s.i * 1.2));
  } else if (grade === "good") {
    s.i = s.i === 1 ? 3 : Math.max(s.i + 1, Math.round(s.i * s.e));
  } else {
    s.e = Math.min(3, s.e + 0.15);
    s.i = Math.max(s.i + 2, Math.round(s.i * s.e * 1.3));
  }
  s.i = Math.min(s.i, 365);
  s.d = today + s.i;
  return s;
}

export const isDue = (s, today = dayNumber()) => !!s && s.d <= today;
export const isKnown = (s) => !!s && s.i >= 21;

export function interval(days) {
  if (days === 0) return "soon";
  if (days < 30) return days === 1 ? "1 day" : `${days} days`;
  const m = Math.round(days / 30.4);
  return days >= 350 ? "1 year" : m === 1 ? "1 month" : `${m} months`;
}
