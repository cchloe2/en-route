// Application utilisable hors ligne : fichiers de l'app, photos, police et fonds de carte déjà vus.
const APP = "app-v20", LOOK = "images-v1", KEEP = [APP, LOOK, "donnees-v1"], TILES = 500;
const SHELL = ["./", "css/app.css", "js/app.js", "js/core.js", "js/live.js", "js/map.js", "js/trip.js", "js/tolls.js", "js/parking.js", "js/depart.js", "js/pays.js", "js/compte.js", "js/config.js", "js/blablacar.js", "data/pays.json", "data/carburants_pays.json", "data/peages.json", "data/parkings.json", "data/donnees.json", "data/routes.json", "sources.html", "manifest.webmanifest", "icons/icone.svg", "icons/logo-anime.svg"];
self.addEventListener("install", e => e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => !KEEP.includes(n)).map(n => caches.delete(n)))).then(() => self.clients.claim())));
async function keepFirst(req) { // image déjà vue : servie sans réseau
  const c = await caches.open(LOOK), hit = await c.match(req); if (hit) return hit;
  const r = await fetch(req);
  if (r.ok || r.type === "opaque") { await c.put(req, r.clone()); const k = await c.keys(); if (k.length > TILES) await Promise.all(k.slice(0, 60).map(x => c.delete(x))) }
  return r;
}
async function freshFirst(req) { // app et données : version à jour si possible, sinon la dernière connue
  const c = await caches.open(APP);
  try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r }
  catch (e) { const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" && await c.match("./")); if (hit) return hit; throw e }
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url); if (e.request.method !== "GET") return;
  if (u.origin === location.origin) e.respondWith(/\/(photos|icons)\//.test(u.pathname) ? keepFirst(e.request) : freshFirst(e.request));
  else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.host) || (u.host === "data.geopf.fr" && u.pathname === "/wmts") || /^(tile\.openstreetmap|(upload|thumb)\.wikimedia)\.org$/.test(u.host)) e.respondWith(keepFirst(e.request));
});
