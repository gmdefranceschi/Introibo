// Keeps one learner's progress the same on several devices, through Firebase (Authentication and Firestore)
// over plain HTTPS, so there is no library to load. The app works fully without it.
// The key below only names the project; the database rules in the README decide who may read what.
import * as store from "./store.js";
import { merge, same, shared } from "./merge.js";

const PROJECT = "introibo-5f1e5", API_KEY = "AIzaSyAWMAgyMavmWLJ92s9Dg-Pxpo0lhtoYPD8";
const KEY = "introibo:sync"; // { uid, email, refresh, base, pending, last }: never part of a backup
const DB = `projects/${PROJECT}/databases/(default)/documents`, API = "https://firestore.googleapis.com/v1/";

/** Not possible inside another page (the copy in Claude) or from a file. */
export const available = () => window.top === window.self && /^https?:$/.test(location.protocol) && !window.__INTROIBO_DATA__;

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (x) => localStorage.setItem(KEY, JSON.stringify(x));
const patch = (x) => write({ ...read(), ...x });

let token = null;        // { id, until, uid }, in memory only
let busy = null, timer = null, changed = () => {};
export let status = "";  // "", "syncing", "offline" or a sentence about a problem
export const account = () => { const r = read(); return r.refresh ? { email: r.email, last: r.last } : null; };
export const waiting = () => { const r = read(); return !!r.uid && !same(shared(store.state), r.base || shared({})); };

class Problem extends Error {}
class Offline extends Error {}
async function call(url, options) {
  let res;
  try { res = await fetch(url, { ...options, cache: "no-store", signal: AbortSignal.timeout?.(20000) }); } catch { throw new Offline(); }
  const body = await res.json().catch(() => ({}));
  if (res.status >= 500 || res.status === 429) throw new Offline();
  return { ok: res.ok, code: res.status, body, error: body.error?.status || "", message: String(body.error?.message || "") };
}

export async function signIn(email, password) {
  const r = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, returnSecureToken: true }) })
    .catch(() => { throw new Problem("There is no connection. Try again when you are online."); });
  if (!r.ok) throw new Problem(/^(OPERATION_NOT_ALLOWED|PASSWORD_LOGIN_DISABLED|CONFIGURATION_NOT_FOUND)/.test(r.message) ? "Email and password sign-in is not turned on in Firebase yet."
    : /^TOO_MANY/.test(r.message) ? "Too many tries. Wait a few minutes, then try again."
    : /^USER_DISABLED/.test(r.message) ? "This account is turned off in Firebase."
    : /CREDENTIALS|EMAIL|PASSWORD/.test(r.message) ? "That email or password is not right." : `Firebase refused the sign-in (${r.message || r.code}).`);
  const was = read(), { localId: uid, refreshToken: refresh } = r.body;
  let keep = {};
  if (was.uid === uid) keep = { base: was.base, pending: was.pending, last: was.last };
  else if (was.uid) { // someone else used this device: never mix two people's progress
    if (waiting()) throw new Problem(`This device still holds progress of ${was.email} that is not online yet. Sign in as ${was.email} first.`);
    store.replace(shared({}));
  }
  token = { id: r.body.idToken, uid, until: Date.now() + (r.body.expiresIn - 120) * 1000 };
  write({ uid, email: r.body.email || email, refresh, ...keep });
  return sync();
}
export async function signOut() { clearTimeout(timer); if (busy) await busy; if (waiting()) await sync(); forget(); status = ""; }
function forget() { token = null; const { uid, email, base, pending } = read(); write({ uid, email, base, pending }); }

async function idToken() {
  const { refresh, uid } = read();
  if (token && token.uid === uid && token.until > Date.now()) return token.id;
  const r = await call(`https://securetoken.googleapis.com/v1/token?key=${API_KEY}`, { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }) });
  if (!r.ok) { if (r.code === 400) forget(); throw new Problem(r.code === 400 ? "Your sign-in has ended. Sign in again to keep syncing." : `Firebase refused the sign-in (${r.message || r.code}).`); }
  if (read().refresh === refresh) patch({ refresh: r.body.refresh_token });
  token = { id: r.body.id_token, uid, until: Date.now() + (r.body.expires_in - 120) * 1000 };
  return token.id;
}
const refused = (r) => new Problem(r.code === 403 ? "The database refused. Check that the rules were published in Firebase." : /database/i.test(r.message) && r.code === 404 ? "The Firestore database has not been created yet." : `The database answered with a problem (${r.error || r.code}).`);
const docName = (uid) => `${DB}/learners/${uid}/data/progress`;
const commit = (id, writes) => call(`${API}${DB}:commit`, { method: "POST", headers: { Authorization: `Bearer ${id}`, "Content-Type": "application/json" }, body: JSON.stringify({ writes }) });

async function round() {
  const id = await idToken(), uid = read().uid;
  const got = await call(API + docName(uid), { headers: { Authorization: `Bearer ${id}` } });
  const none = got.code === 404 && !/database/i.test(got.message.replace(/"[^"]*"/g, ""));
  if (!got.ok && !none) throw refused(got);
  // From here to the commit nothing waits, so an answer given meanwhile cannot be lost.
  store.reload();
  const rec = read();
  if (rec.uid !== uid || !rec.refresh) return true;
  if (none && rec.base) { write({}); token = null; throw new Problem("The online copy was deleted. Your progress is still on this device. Sign in to start a new online copy."); }
  const remote = none ? shared({}) : shared(JSON.parse(got.body.fields.json.stringValue));
  // Our last save may have arrived although its answer did not.
  const arrived = rec.pending && !none && got.body.fields.save?.stringValue === rec.pending.id;
  const local = shared(store.state), next = merge(local, arrived ? rec.pending.data : rec.base || null, remote);
  if (!same(next, local)) { store.replace(next); changed(); }
  const save = crypto.randomUUID?.() || String(Math.random());
  const clean = !none && same(next, remote);
  patch({ base: none ? null : remote, pending: clean ? null : { id: save, data: next }, ...(clean && { last: Date.now() }) });
  if (clean) return true;
  const put = await commit(id, [{ update: { name: docName(uid), fields: { json: { stringValue: JSON.stringify(next) }, save: { stringValue: save }, at: { timestampValue: new Date().toISOString() } } },
    currentDocument: none ? { exists: false } : { updateTime: got.body.updateTime } }]);
  if (put.ok) { if (read().uid === uid) patch({ base: next, pending: null, last: Date.now() }); return true; }
  if (put.error === "FAILED_PRECONDITION" || put.error === "ALREADY_EXISTS" || put.error === "ABORTED") return false; // the other device saved first
  throw refused(put);
}
export function sync() {
  if (!account()) return Promise.resolve();
  return busy ||= (async () => {
    status = "syncing"; changed(true);
    try {
      for (let i = 0; i < 4; i++) if (await round()) { status = ""; return; }
      status = "offline";
    } catch (e) {
      if (!(e instanceof Problem || e instanceof Offline)) console.error(e);
      status = e instanceof Problem ? e.message : e instanceof Offline ? "offline" : "Syncing did not work. Your progress is still on this device.";
    } finally { busy = null; changed(true); }
  })();
}
export async function deleteOnline() {
  if (busy) await busy;
  try {
    const id = await idToken(), r = await commit(id, [{ delete: docName(read().uid) }]);
    if (!r.ok) throw refused(r);
    token = null; write({}); status = "";
  } catch (e) { throw e instanceof Problem ? e : new Problem("There is no connection. Try again when you are online."); }
}

/** onChange(statusOnly) runs when progress arrives from another device, or the status changes. */
export function start(onChange) {
  if (!available()) return;
  changed = onChange;
  store.onSave(() => { if (account()) { clearTimeout(timer); timer = setTimeout(sync, 4000); } });
  addEventListener("online", sync);
  addEventListener("storage", (e) => { if (e.key === store.KEY) { store.reload(); changed(); } }); // another tab saved
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { store.reload(); sync(); }
    else if (waiting()) { clearTimeout(timer); sync(); }
  });
  sync();
}
