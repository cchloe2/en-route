// Compte facultatif : connexion Google ou lien par e-mail (Supabase), trajets enregistrés sur tous les appareils.
// Aucune bibliothèque : appels directs aux API d'authentification (GoTrue) et de données (PostgREST) de Supabase.
import { SUPABASE } from "./config.js";

const URL0 = SUPABASE.url.replace(/\/+$/, ""), KEY = SUPABASE.key, SK = "en-route-session", TABLE = "trajets_utilisateurs";
export const accountsOn = !!(URL0 && KEY);
let S = null; // session : { at: jeton, rt: jeton de renouvellement, exp: fin en ms, u: { id, mail, nom } }
const listeners = new Set();
export const onAccount = f => listeners.add(f);
const tell = () => listeners.forEach(f => f(S));
export const session = () => S;

const keep = () => { try { S ? localStorage.setItem(SK, JSON.stringify(S)) : localStorage.removeItem(SK) } catch {} };
try { S = JSON.parse(localStorage.getItem(SK) || "null") } catch {}
if (!accountsOn) S = null;

async function call(path, o = {}, auth = true) {
  const h = { apikey: KEY, "Content-Type": "application/json", ...(o.headers || {}) };
  if (auth && S) { await fresh(); if (S) h.Authorization = "Bearer " + S.at }
  const r = await fetch(URL0 + path, { ...o, headers: h });
  if (!r.ok) { let m = ""; try { const j = await r.json(); m = j.msg || j.message || j.error_description || j.error || "" } catch {} throw Object.assign(new Error(m || "réponse " + r.status), { status: r.status }) }
  return r.status === 204 ? null : r.text().then(t => t ? JSON.parse(t) : null);
}
const userOf = u => ({ id: u.id, mail: u.email || "", nom: u.user_metadata?.full_name || u.user_metadata?.name || "" });
async function fresh() { // renouvelle le jeton une minute avant sa fin
  if (!S || Date.now() < S.exp - 60e3) return;
  try {
    const j = await fetch(`${URL0}/auth/v1/token?grant_type=refresh_token`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: S.rt }) }).then(r => r.ok ? r.json() : Promise.reject(r));
    S = { at: j.access_token, rt: j.refresh_token, exp: Date.now() + j.expires_in * 1e3, u: userOf(j.user) };
  } catch (e) { if (e && e.status >= 400 && e.status < 500) S = null } // jeton refusé : on se déconnecte ; réseau absent : on garde la session
  keep();
}

/** Au chargement : récupère la session renvoyée par Google ou par le lien e-mail (dans l'adresse), puis l'efface de l'adresse. */
export const back = (() => {
  if (!accountsOn) return null;
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.has("error_description") || (q.has("error") && !q.has("de"))) { history.replaceState(null, "", location.pathname + location.search); return { err: q.get("error_description") || q.get("error") } }
  if (!q.has("access_token")) return null;
  S = { at: q.get("access_token"), rt: q.get("refresh_token"), exp: Date.now() + (+q.get("expires_in") || 3600) * 1e3, u: null };
  let to = ""; try { to = sessionStorage.getItem("en-route-retour") || ""; sessionStorage.removeItem("en-route-retour") } catch {}
  history.replaceState(null, "", location.pathname + location.search + to);
  keep();
  return { ok: true };
})();

export async function whoIsIt() { // complète le profil après une connexion
  if (!S) return null;
  try { const u = await call("/auth/v1/user"); S.u = userOf(u); keep() } catch (e) { if (e.status === 401 || e.status === 403) { S = null; keep() } }
  tell(); return S;
}
const here = () => location.origin + location.pathname;
const remember = () => { try { sessionStorage.setItem("en-route-retour", location.hash) } catch {} };
export function withGoogle() { remember(); location.href = `${URL0}/auth/v1/authorize?` + new URLSearchParams({ provider: "google", redirect_to: here() }) }
export async function byMail(mail) { remember(); await call(`/auth/v1/otp?` + new URLSearchParams({ redirect_to: here() }), { method: "POST", body: JSON.stringify({ email: mail, create_user: true }) }, false) }
export async function signOut() { try { await call("/auth/v1/logout", { method: "POST" }) } catch {} S = null; keep(); tell() }

// --- trajets enregistrés : une ligne par personne, protégée par les règles RLS de la table ---
export async function pull() {
  const r = await call(`/rest/v1/${TABLE}?select=trajets,modifie`);
  return r && r[0] ? { L: r[0].trajets || [], t: Date.parse(r[0].modifie) || 0 } : null;
}
let wait = null;
export function push(list) { // envoi groupé, une seconde après le dernier changement
  if (!S) return Promise.resolve();
  clearTimeout(wait);
  return new Promise((ok, ko) => { wait = setTimeout(() => call(`/rest/v1/${TABLE}`, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: S.u?.id, trajets: list, modifie: new Date().toISOString() }) }).then(ok, ko), 1000) });
}
export async function forget() { // supprime le compte et ses trajets (fonction SQL « supprimer_mon_compte »)
  await call("/rest/v1/rpc/supprimer_mon_compte", { method: "POST", body: "{}" });
  S = null; keep(); tell();
}
