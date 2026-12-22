// Données en direct : services publics ouverts, sans clé, appelés depuis le navigateur.
const GEO = "https://data.geopf.fr";
const pause = ms => new Promise(r => setTimeout(r, ms));

// --- mémoire locale : une réponse récente n'est pas redemandée, une ancienne sert si le réseau manque ---
const store = () => ("caches" in self ? caches.open("donnees-v1").catch(() => null) : Promise.resolve(null));
async function remember(key, maxAge, load) {
  const c = await store(), url = "https://cache.local/" + encodeURIComponent(key);
  const old = c && await c.match(url), at = old ? +old.headers.get("x-at") : 0;
  if (old && Date.now() - at < maxAge) return { v: await old.json(), at };
  try {
    const v = await load(), now = Date.now();
    if (c) c.put(url, new Response(JSON.stringify(v), { headers: { "x-at": now } })).catch(() => {});
    return { v, at: now };
  } catch (e) {
    if (old) return { v: await old.json(), at, old: true };
    throw e;
  }
}
async function json(url, o) {
  const r = await fetch(url, o);
  if (!r.ok) throw Object.assign(new Error("réponse " + r.status), { status: r.status });
  return r.json();
}

// --- IGN : le calcul d'itinéraire accepte une requête par seconde ---
let next = 0;
async function ign(params, signal) {
  const q = new URLSearchParams({ profile: "car", optimization: "fastest", distanceUnit: "meter", timeUnit: "second", ...params });
  for (let i = 0; ; i++) {
    const t = Date.now(), at = Math.max(t, next);
    next = at + 1100;
    if (at > t) await pause(at - t);
    if (signal?.aborted) throw new DOMException("annulé", "AbortError");
    try { return await json(`${GEO}/navigation/itineraire?${q}`, { signal }) }
    catch (e) {
      if (e.name === "AbortError" || i > 1 || (e.status && e.status !== 429 && e.status < 500)) throw e;
      await pause(2500);
    }
  }
}
const ends = (a, b) => ({ start: a.lo + "," + a.la, end: b.lo + "," + b.la });
/** Route rapide : tracé, distance et durée. */
export const quickRoute = (a, b, signal) => ign({ resource: "bdtopo-osrm", getSteps: "true", ...ends(a, b) }, signal);
/** Même route, avec péages et exploitants : on la fait passer par des points de la route rapide. */
export async function fullRoute(a, b, ref, signal) {
  const g = ref.geometry.coordinates;
  for (const n of [1, 3]) {
    const via = [...Array(n)].map((_, i) => g[Math.floor(g.length * (i + 1) / (n + 1))].join(",")).join("|");
    const r = await ign({ resource: "bdtopo-pgr", getSteps: "true", intermediates: via, ...ends(a, b),
      waysAttributes: "nature|cpx_numero|cpx_gestionnaire|cpx_toponyme_route_nommee|acces_vehicule_leger" }, signal).catch(e => { if (e.name === "AbortError") throw e; return null });
    if (r && Math.abs(r.duration / ref.duration - 1) < .06 && Math.abs(r.distance / ref.distance - 1) < .06) return r;
  }
  return null;
}

// --- recherche de lieux : l'IGN pour la France, Photon (OpenStreetMap) pour les pays voisins ---
const NEAR = { BE: 1, LU: 1, NL: 1, DE: 1, CH: 1, LI: 1, IT: 1, SM: "IT", VA: "IT", ES: 1, AD: 1, MC: 1, PT: 1, AT: 1, GB: 1 }, flat = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const PHOTON = "https://photon.komoot.io", nation = c => NEAR[c] === 1 ? c : NEAR[c];
async function placesAbroad(text, signal) {
  const q = new URLSearchParams({ q: text, lang: "fr", limit: 20, lat: 48.5, lon: 4.5, zoom: 5, location_bias_scale: .2, bbox: "-10,36,18,59" });
  return ((await json(`${PHOTON}/api/?${q}`, { signal })).features || []).map(({ properties: p, geometry: g }) => {
    const cc = nation(p.countrycode), town = p.osm_key === "place" && /^(city|town|village|hamlet|municipality)$/.test(p.osm_value) || p.osm_key === "boundary" && p.type === "city";
    const name = p.name || [p.street, p.housenumber].filter(Boolean).join(" ");
    if (!cc || !name || p.osm_key === "boundary" && !town) return null;
    return { n: town ? name : p.name ? name : p.city || name, lb: [...new Set([name, town ? "" : p.city, p.state, p.country])].filter(Boolean).join(", "), la: +g.coordinates[1].toFixed(5), lo: +g.coordinates[0].toFixed(5), town, cc, big: p.osm_value === "city" ? 1 : 0 };
  }).filter(Boolean);
}
/** Communes, adresses et lieux dont le nom ressemble au texte saisi, en France et chez ses voisins. */
export async function places(text, signal) {
  const [fr, ext] = await Promise.allSettled([placesFr(text, signal), placesAbroad(text, signal)]);
  if (fr.status === "rejected" && ext.status === "rejected") throw fr.reason;
  const want = flat(text), words = want.split(" ").filter(w => w.length > 2 || /\d/.test(w)), all = p => { const l = ` ${flat(p.lb)} `; return words.every(w => l.includes(" " + w)) ? 4 : 0 }; // tous les mots saisis se retrouvent dans le nom complet
  const A = (fr.value || []).map(p => ({ ...p, w: all(p) ? 4 + (p.town && flat(p.n) === want ? 4.6 : 0) : 0 })), seen = new Set(), clear = A.some(p => p.w);
  const B = (ext.value || []).map(p => ({ ...p, w: all(p) + (flat(p.n) === want ? p.town || !clear ? 2 : 0 : 0) + (p.town ? 1.5 : 0) + p.big * 1.5 }))
    .filter(p => { const k = p.n + p.la.toFixed(1) + p.lo.toFixed(1); return !seen.has(k) && seen.add(k) });
  return [...A, ...B].sort((a, b) => b.w - a.w).slice(0, 8); // à égalité, la France d'abord
}
async function placesFr(text, signal) {
  const q = new URLSearchParams({ text, type: "PositionOfInterest,StreetAddress", terr: "METROPOLE", maximumResponses: 15 });
  const r = (await json(`${GEO}/geocodage/completion/?${q}`, { signal })).results || [];
  const want = flat(text);
  const seen = new Set();
  return r.map(p => {
    const town = p.poiType?.includes("commune"), name = (p.names || [])[0] || p.street || p.city;
    return { n: town ? name : p.kind === "street" || p.kind === "housenumber" ? p.city : name[0].toUpperCase() + name.slice(1), lb: p.fulltext, la: +p.y.toFixed(5), lo: +p.x.toFixed(5), town, cc: "FR" };
  }).map(p => ({ ...p, lb: p.lb[0].toUpperCase() + p.lb.slice(1), // le nom exact d'abord, puis les communes, puis le reste
    w: (` ${flat(p.n)} `.includes(` ${want} `) ? 4 : 0) + (flat(p.n).replace(/^(le|la|les|l) /, "") === want ? 3 : 0) + (p.town ? 2 : 0) })).filter(p => p.n).sort((a, b) => b.w - a.w)
    .filter(p => { const k = p.lb.replace(/ \S[^,]*$/, "") + p.la.toFixed(1) + p.lo.toFixed(1); return !seen.has(k) && seen.add(k) }).slice(0, 7);
}
export async function whereAmI() {
  const p = await new Promise((ok, no) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(ok, no, { timeout: 12000, maximumAge: 3e5 }) : no(new Error("absent")));
  const la = +p.coords.latitude.toFixed(4), lo = +p.coords.longitude.toFixed(4);
  const r = await json(`${GEO}/geocodage/reverse?lon=${lo}&lat=${la}&limit=1`).catch(() => null), f = r?.features?.[0]?.properties;
  if (!f) { // hors de France
    const p = (await json(`${PHOTON}/reverse?lat=${la}&lon=${lo}&lang=fr`).catch(() => null))?.features?.[0]?.properties, cc = p && nation(p.countrycode);
    if (cc) { const n = p.city || p.name || "Ma position"; return { n, lb: `Ma position, ${n}`, la, lo, cc } }
  }
  const n = f?.city || f?.name || "Ma position";
  return { n, lb: `Ma position, ${n}`, la, lo };
}

// --- carburants : prix publiés par les stations (DGCCRF, Licence Ouverte) ---
const FUELS = ["gazole", "e10", "sp95", "sp98", "e85", "gplc"];
const DS = "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/exports/json";
const tidy = s => { s = (s || "").replace(/[\\\s]+/g, " ").trim(); return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : s };
export function compactStations(rows, aires) { // [lat, lon, adresse, ville, autoroute, [6 prix], [toilettes, restauration, bornes]]
  const now = Date.now(), sv = new Map(aires.map(r => [r.id, (r.services_service || []).join(" ")])), out = [];
  for (const r of rows) {
    const g = r.geom; if (!g || g.lat < 41 || g.lat > 51.5 || g.lon < -5.5 || g.lon > 10) continue;
    const p = FUELS.map(f => { const v = r[f + "_prix"], d = r[f + "_maj"]; return v > .4 && v < 3.5 && d && now - Date.parse(d) < 30 * 864e5 ? +v.toFixed(3) : 0 });
    if (!p.some(Boolean)) continue;
    const s = sv.get(r.id) || "";
    out.push([+g.lat.toFixed(5), +g.lon.toFixed(5), tidy(r.adresse), tidy(r.ville), r.pop === "A" ? 1 : 0, p, ["Toilettes publiques", "Restauration", "Bornes électriques"].map(x => s.includes(x) ? 1 : 0)]);
  }
  return out;
}
export async function stations() {
  try {
    const { v, at, old } = await remember("stations", 20 * 6e4, async () => {
      const cols = ["id", "geom", "pop", "adresse", "ville", ...FUELS.flatMap(f => [f + "_prix", f + "_maj"])].join(",");
      const [rows, aires] = await Promise.all([json(`${DS}?select=${cols}`), json(`${DS}?select=id,services_service&where=${encodeURIComponent('pop="A"')}`).catch(() => [])]);
      const s = compactStations(rows, aires);
      if (s.length < 3000) throw new Error("réponse incomplète");
      return s;
    });
    return { S: v, at, live: !old };
  } catch { // service injoignable au tout premier lancement : relevé livré avec l'application
    const s = await json("data/stations.json");
    return { S: s.stations, at: Date.parse(s.date), live: false };
  }
}

// --- météo : prévisions Open-Meteo à 16 jours ---
const OM = "https://api.open-meteo.com/v1/forecast?timezone=Europe%2FParis&";
const many = v => Array.isArray(v) ? v : [v];
export async function forecast(list) { // { nom: { "2026-12-19": [temp max, % de pluie, code du ciel] } }
  const { v } = await remember("meteo|" + list.map(c => c.la + "," + c.lo).join("|"), 36e5, () =>
    json(`${OM}forecast_days=16&daily=temperature_2m_max,precipitation_probability_max,weather_code&latitude=${list.map(c => c.la)}&longitude=${list.map(c => c.lo)}`));
  return many(v).map(r => Object.fromEntries(r.daily.time.map((d, i) => [d, [r.daily.temperature_2m_max[i], r.daily.precipitation_probability_max[i], r.daily.weather_code[i]]]).filter(x => x[1][0] !== null)));
}
export async function roadWeather(pts, from, to) { // prévision heure par heure pour chaque point
  const { v } = await remember(`route|${from}|${to}|${pts.map(p => p.la.toFixed(2) + "," + p.lo.toFixed(2)).join("|")}`, 36e5, () =>
    json(`${OM}start_date=${from}&end_date=${to}&hourly=temperature_2m,precipitation_probability,weather_code,wind_gusts_10m&latitude=${pts.map(p => p.la.toFixed(3))}&longitude=${pts.map(p => p.lo.toFixed(3))}`));
  return many(v).map(r => r.hourly);
}

// --- photo d'un lieu choisi librement : image principale de l'article Wikipédia du lieu, licence libre, auteur cité ---
const NOPIC = /\.svg$|blason|armoiries|carte|map|locator|logo|drapeau|flag|plan[_ ]|situation/i;
const strip = h => (h || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
export async function placePhoto(c) {
  const { v } = await remember(`photo|${c.la.toFixed(3)},${c.lo.toFixed(3)}|${c.n}`, 30 * 864e5, async () => {
    const q = new URLSearchParams({ action: "query", generator: "geosearch", ggscoord: `${c.la}|${c.lo}`, ggsradius: 10000, ggslimit: 30,
      prop: "pageimages|coordinates", piprop: "name", pilicense: "free", format: "json", formatversion: 2, origin: "*" });
    const P = ((await json("https://fr.wikipedia.org/w/api.php?" + q)).query?.pages || []).filter(p => p.pageimage && !NOPIC.test(p.pageimage));
    const n = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), want = n(c.n);
    // l'article du lieu lui-même d'abord (« Corbigny », « Corbigny (Nièvre) ») ; sinon le plus proche, qui sera nommé dans le crédit
    const p = P.find(p => n(p.title.replace(/\s*\(.*\)$/, "")) === want) || P.sort((a, b) => a.index - b.index)[0];
    if (!p) return null;
    const i = new URLSearchParams({ action: "query", titles: "File:" + p.pageimage, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: 1600, format: "json", formatversion: 2, origin: "*" });
    const f = (await json("https://commons.wikimedia.org/w/api.php?" + i)).query?.pages?.[0]?.imageinfo?.[0], m = f?.extmetadata || {};
    if (!f?.thumburl) return null;
    const own = n(p.title.replace(/\s*\(.*\)$/, "")) === want;
    return { f: f.thumburl, page: f.descriptionurl, by: strip(m.Artist?.value).slice(0, 80) || "auteur sur Wikimedia Commons", lic: strip(m.LicenseShortName?.value) || "licence libre",
      alt: strip(m.ImageDescription?.value).slice(0, 140) || p.title, what: own ? "" : p.title };
  });
  return v;
}

// --- à voir sur place : articles Wikipédia géolocalisés, les plus fournis d'abord ---
const SEE = ["Monument", "Château", "Musée", "Aire protégée", "Édifice religieux", "Parc de loisirs", "Plage", "Zoo", "Montagne", "Jardin", "Phare", "Site archéologique"].map(x => "Infobox " + x).join("|");
export async function sights(c) {
  const { v } = await remember(`voir2|${c.la},${c.lo}`, 7 * 864e5, async () => {
    const q = new URLSearchParams({ action: "query", generator: "search", gsrsearch: `nearcoord:12km,${c.la},${c.lo} hastemplate:"${SEE}"`, gsrsort: "incoming_links_desc", gsrlimit: 50,
      prop: "description|coordinates|info|pageimages", piprop: "thumbnail", pithumbsize: 480, pilimit: 50, colimit: 50, format: "json", formatversion: 2, origin: "*" });
    return ((await json("https://fr.wikipedia.org/w/api.php?" + q)).query?.pages || []).filter(p => p.coordinates && !/prison|préfecture|hôpital|hospitalier|lycée|séminaire|caserne/i.test(p.title + " " + (p.description || "")))
      .sort((a, b) => b.length - a.length).slice(0, 8).map(p => ({ t: p.title, d: p.description || "", la: p.coordinates[0].lat, lo: p.coordinates[0].lon, img: p.thumbnail && !/\.svg/i.test(p.thumbnail.source) ? p.thumbnail.source : "" }));
  });
  return v;
}


// --- hébergements autour d'un lieu : OpenStreetMap, via la recherche Photon (rapide, sans clé) ---
const BEDS = [["hotel", "motel", "hostel"], ["guest_house", "chalet", "apartment", "alpine_hut"], ["camp_site", "caravan_site"]];
export async function lodgings(c) {
  const { v } = await remember(`dormir|${c.la.toFixed(3)},${c.lo.toFixed(3)}`, 7 * 864e5, async () => {
    const get = (r, tags) => json(`${PHOTON}/reverse?` + new URLSearchParams([["lat", c.la], ["lon", c.lo], ["radius", r], ["limit", 40], ["lang", "fr"], ...tags.map(t => ["osm_tag", "tourism:" + t])]));
    let L = [];
    for (const r of [5, 20]) { // on élargit si le lieu est isolé
      L = (await Promise.all(BEDS.map(t => get(r, t)))).flatMap(x => x.features || []);
      if (L.length >= 8) break;
    }
    const seen = new Set();
    return L.map(f => { const p = f.properties, [lo, la] = f.geometry.coordinates;
      return { n: p.name, k: p.osm_value, la, lo, o: `https://www.openstreetmap.org/${{ N: "node", W: "way", R: "relation" }[p.osm_type]}/${p.osm_id}`,
        a: [[p.housenumber, p.street].filter(Boolean).join(" "), p.city && p.city !== p.name ? p.city : ""].filter(Boolean).join(", ") } })
      .filter(x => x.n && !seen.has(x.o) && seen.add(x.o));
  });
  return v;
}

// --- variantes d'itinéraire : moteur Valhalla sur OpenStreetMap, serveur public de FOSSGIS (une requête par seconde) ---
const OSM = "https://valhalla1.openstreetmap.de/route", inFr = p => !p.cc || p.cc === "FR";
let nextOsm = 0;
/** Renvoie un ou plusieurs trajets. `o` : { alternates, via: lieu à frôler, tolls: false, highways: false }. */
export async function osmRoutes(a, b, o = {}, signal) {
  const pt = c => ({ lat: +c.la.toFixed(5), lon: +c.lo.toFixed(5) });
  const body = { costing: "auto", language: "fr-FR", alternates: o.alternates || 0,
    locations: [pt(a), ...(o.via ? [{ ...pt(o.via), type: "through", radius: 100, rank_candidates: false, search_filter: { min_road_class: "trunk" } }] : []), pt(b)],
    costing_options: { auto: { ...(inFr(a) && inFr(b) ? { country_crossing_penalty: 36000 } : {}), ...(o.tolls === false ? { use_tolls: 0 } : {}), ...(o.highways === false ? { use_highways: 0 } : {}) } } };
  const text = JSON.stringify(body);
  const { v } = await remember("variante|" + text, 864e5, async () => {
    let r;
    for (let i = 0; !r; i++) { // serveur saturé : deux nouvelles tentatives
      const t = Date.now(), at = Math.max(t, nextOsm); nextOsm = at + 1100;
      if (at > t) await pause(at - t);
      if (signal?.aborted) throw new DOMException("annulé", "AbortError");
      try { r = await json(`${OSM}?json=${encodeURIComponent(text)}`, { signal }) }
      catch (e) { if (i > 1 || !(e.status === 429 || e.status >= 500)) throw e; await pause(2000 * (i + 1)) }
    }
    return [r.trip, ...(r.alternates || []).map(x => x.trip)].map(x => ({ km: x.summary.length, s: x.summary.time, f: x.summary.has_ferry ? 1 : 0,
      legs: x.legs.map(l => ({ p: l.shape, m: l.maneuvers.map(m => [[...(m.street_names || []), ...(m.begin_street_names || [])], m.length, m.time, m.toll ? 1 : 0, m.begin_shape_index, m.end_shape_index]) })) }));
  });
  return v;
}

// --- calendrier : vacances scolaires (Éducation nationale) et jours fériés ---
export async function holidays(from, to) { // { V: [{ n: nom, z: zone, a: premier jour, b: jour de reprise }], F: { date: nom } }
  const { v } = await remember(`calendrier|${from.slice(0, 7)}`, 7 * 864e5, async () => {
    const q = new URLSearchParams({ limit: 100, select: "description,start_date,end_date,zones", group_by: "description,start_date,end_date,zones",
      where: `end_date>="${from}" and start_date<="${to}" and zones in ("Zone A","Zone B","Zone C") and population!="Enseignants"` });
    const [r, F] = await Promise.all([json(`https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?${q}`), json("https://calendrier.api.gouv.fr/jours-feries/metropole.json")]);
    const d = s => new Date(s).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    return { V: r.results.filter(x => /^Vacances/.test(x.description)).map(x => ({ n: x.description, z: x.zones.slice(-1), a: d(x.start_date), b: d(x.end_date) })), F: Object.fromEntries(Object.entries(F).filter(([k]) => k >= from && k <= to)) };
  });
  return v;
}

/** Jours fériés nationaux d'un pays voisin : [dates]. Source : Nager.Date. */
export async function holidaysIn(cc, year) {
  const { v } = await remember(`feries|${cc}|${year}`, 30 * 864e5, async () => (await json(`https://date.nager.at/api/v3/PublicHolidays/${year}/${cc}`)).filter(x => x.global && x.types.includes("Public")).map(x => x.date));
  return v;
}

// --- places libres en ce moment dans les parkings, pour les villes qui les publient ---
const ODS = (host, set) => `https://${host}/api/explore/v2.1/catalog/datasets/${set}/exports/json`, recent = (t, h = 2) => Date.now() - new Date(t) < h * 36e5;
const CITY_LIVE = { // [adresse, ligne -> clé du parking, places libres] ; les clés viennent de build_parkings.py
  "Nantes Métropole": [ODS("data.nantesmetropole.fr", "244400404_parkings-publics-nantes-disponibilites"), x => recent(x.grp_horodatage) && x.grp_statut === 5 && [x.grp_identifiant, x.grp_disponible]],
  "Rennes (Citédia)": [ODS("data.rennesmetropole.fr", "export-api-parking-citedia"), x => x.status === "OUVERT" && [x.key, x.free]],
  "Bordeaux Métropole": [ODS("datahub.bordeaux-metropole.fr", "st_park_p") + "?select=ident,libres,etat,mdate", x => recent(x.mdate) && x.libres !== null && x.etat !== "FERME" && [x.ident, x.libres]],
  "Angers Loire Métropole": [ODS("data.angers.fr", "parking-angers"), x => [x.nom, x.disponible]],
  "Métropole Aix-Marseille-Provence": [ODS("data.ampmetropole.fr", "disponibilites-des-places-de-parkings") + "?select=nom,voitureplacesdisponibles,tempsreel", x => x.tempsreel === "True" && [x.nom, x.voitureplacesdisponibles]],
  "Strasbourg": [ODS("data.strasbourg.eu", "occupation-parkings-temps-reel"), x => recent(x.ts) && x.etat === 1 && [x.idsurfs, x.libre]],
};
export async function freePlaces(city) {
  const s = CITY_LIVE[city]; if (!s) return [];
  return (await json(s[0])).map(s[1]).filter(x => x && Number.isFinite(x[1]));
}

/** Bornes rapides, préparées par build_bornes.py : [lat, lon, réseau, adresse, kW, points de charge]. */
export const chargers = () => json("data/bornes.json");
