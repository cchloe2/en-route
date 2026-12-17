/* Trajets en voiture vers les villes des pays voisins, calculés à l'avance sur OpenStreetMap.

Usage :
    node build_voisins.mjs                # complète itineraires_voisins.json (une requête toutes les 1,2 s, environ 1 h)
    node build_voisins.mjs --refaire      # recalcule tout (à faire après les nouveaux péages du 1er février)
    node build_voisins.mjs Nantes Lyon    # seulement au départ de ces villes

L'IGN s'arrête à la frontière : on interroge Valhalla (serveur public de FOSSGIS). Les calculs (péages, pays traversés) sont ceux de la
webapp, importés tels quels : rien à tenir à jour en double. Lancer `python build_webapp.py` avant (villes) et après (mise en ligne).
Seules les paires à moins de 8 h de route sont demandées : c'est le trajet maximum du formulaire. Node 18+, sans dépendance. */
import { readFile, writeFile } from "node:fs/promises";
const WEB = new URL("./webapp/", import.meta.url), OUT = new URL("./itineraires_voisins.json", import.meta.url), VOL = 700, PAUSE = 1200;
const net = fetch; globalThis.self = globalThis;
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.fetch = async (u, o) => /^https?:/.test(u) ? net(u, { ...o, headers: { "User-Agent": "travel-page-builder/1.0" } })
  : readFile(new URL(u, WEB), "utf8").then(t => ({ ok: true, json: async () => JSON.parse(t) }), () => ({ ok: false, json: async () => null }));
const { CITIES, BASE, ROUTES, hav, abroad, fromOsm } = await import("./webapp/js/core.js"), { osmRoutes } = await import("./webapp/js/live.js"), { loadTolls } = await import("./webapp/js/tolls.js");
await loadTolls();
const args = process.argv.slice(2), redo = args.includes("--refaire"), only = args.filter(a => !a.startsWith("--"));
const old = await readFile(OUT, "utf8").then(JSON.parse, () => ({ r: {} })), r = redo && !only.length ? {} : old.r, jobs = [];
for (let i = 0; i < BASE; i++) for (let j = i + 1; j < BASE; j++) {
  const a = CITIES[i], b = CITIES[j], k = a.n + "|" + b.n;
  if (abroad(a, b) && hav(a, b) < VOL && (redo || !r[k]) && (!only.length || only.includes(a.n) || only.includes(b.n))) jobs.push([a, b, k]);
}
const keep = () => writeFile(OUT, JSON.stringify({ date: new Date().toISOString().slice(0, 10), source: "OpenStreetMap (ODbL), moteur Valhalla, serveur FOSSGIS", r }).replace(/("[^"|]+\|[^"]+":)/g, "\n$1"));
console.log(`${jobs.length} trajets à calculer`);
let n = 0, bad = 0;
for (const [a, b, k] of jobs) {
  const t0 = Date.now();
  for (let e = 0; ; e++) try {
    const [T] = await osmRoutes(a, b, {}), x = fromOsm(T, .93, true);
    r[k] = [Math.round(x[0]), Math.round(x[1]), Object.fromEntries(x[2].map(([c, m]) => [ROUTES.soc[c], Math.round(m)])), x[5], { ...x[6], c: Object.fromEntries(Object.entries(x[6].c).map(([c, v]) => [c, v.map(Math.round)])) }];
    break;
  } catch (err) { if (e > 2) { bad++; console.log(`ÉCHEC ${k} : ${err.message}`); break } await new Promise(s => setTimeout(s, 5000 * (e + 1))) }
  if (++n % 50 === 0) { await keep(); console.log(`${n}/${jobs.length}`) }
  await new Promise(s => setTimeout(s, Math.max(0, PAUSE - (Date.now() - t0))));
}
await keep(); console.log(`${Object.keys(r).length} trajets enregistrés, ${bad} échec(s)`);
