// Pays voisins : dans quel pays se trouve un point, et ce qui change quand on passe la frontière.
const get = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
const [SHAPES, PRICES] = await Promise.all([get("data/pays.json"), get("data/carburants_pays.json")]);

/** Prix moyens des carburants par pays : { date, chf: valeur d'un franc suisse en euros, p: { BE: [gazole, sans-plomb 95, GPL] } }. */
export const NATIONAL = PRICES || { date: "", chf: 1.07, p: {} };

// nom, « en Belgique », « de Belgique », vitesse maximale sur autoroute, prix estimé des péages au km payant
export const PAYS = {
  FR: { n: "France", en: "en France", de: "de France", v: "130 km/h" },
  BE: { n: "Belgique", en: "en Belgique", de: "de Belgique", v: "120 km/h", t: "Autoroutes gratuites pour les voitures." },
  LU: { n: "Luxembourg", en: "au Luxembourg", de: "du Luxembourg", v: "130 km/h", t: "Autoroutes gratuites pour les voitures." },
  NL: { n: "Pays-Bas", en: "aux Pays-Bas", de: "des Pays-Bas", v: "100 km/h de 6 h à 19 h, jusqu'à 130 km/h la nuit", t: "Autoroutes gratuites, sauf quelques tunnels." },
  DE: { n: "Allemagne", en: "en Allemagne", de: "d'Allemagne", v: "130 km/h conseillés, limites locales fréquentes", t: "Autoroutes gratuites pour les voitures." },
  CH: { n: "Suisse", en: "en Suisse", de: "de Suisse", v: "120 km/h", t: "Le tunnel du Grand-Saint-Bernard se paie en plus (non compté ici).", vig: { n: "Vignette suisse", e: 40 * NATIONAL.chf, d: "40 francs, valable toute l'année, sans formule courte", s: "valable toute l'année", u: "https://www.e-vignette.ch/" } },
  LI: { n: "Liechtenstein", en: "au Liechtenstein", de: "du Liechtenstein", v: "pas d'autoroute" },
  IT: { n: "Italie", en: "en Italie", de: "d'Italie", v: "130 km/h", r: .14, t: "Autoroutes payantes, à la sortie. Dans les centres-villes, les zones ZTL sont réservées aux résidents : gare-toi avant." },
  ES: { n: "Espagne", en: "en Espagne", de: "d'Espagne", v: "120 km/h", r: .12, t: "La plupart des autoroutes sont devenues gratuites, il reste quelques tronçons payants." },
  AD: { n: "Andorre", en: "en Andorre", de: "d'Andorre", v: "pas d'autoroute", t: "Le tunnel d'Envalira est payant (non compté ici), la route du col est gratuite. En hiver, pneus neige ou chaînes peuvent être exigés sur la route du col." },
  MC: { n: "Monaco", en: "à Monaco", de: "de Monaco", v: "pas d'autoroute" },
  PT: { n: "Portugal", en: "au Portugal", de: "du Portugal", v: "120 km/h", r: .09, t: "Certaines autoroutes n'ont que des péages électroniques : renseigne-toi avant de partir." },
  AT: { n: "Autriche", en: "en Autriche", de: "d'Autriche", v: "130 km/h", vig: { n: "Vignette autrichienne", e: 13, d: "formule 10 jours, en version numérique", s: "valable 10 jours", u: "https://www.asfinag.at/" } },
  GB: { n: "Royaume-Uni", en: "au Royaume-Uni", de: "du Royaume-Uni", v: "112 km/h (70 mph)", t: "On roule à gauche. Passeport obligatoire." },
};
// zones à faibles émissions où une voiture française a une démarche à faire : [ville, lat, lon, texte, lien officiel]
export const ZONES = [
  ["Bruxelles", 50.847, 4.352, "enregistre ta voiture en ligne avant d'entrer dans la ville, c'est gratuit et obligatoire pour une plaque française", "https://lez.brussels/lez/fr/registration"],
  ["Gand", 51.054, 3.725, "enregistre ta voiture en ligne avant d'entrer dans le centre, c'est gratuit et obligatoire pour une plaque française", "https://lez.stad.gent/fr/flows/controleertoegang"],
  ["Anvers", 51.219, 4.402, "enregistre ta voiture en ligne avant d'entrer dans le centre, c'est gratuit et obligatoire pour une plaque française", "https://www.slimnaarantwerpen.be/fr/zone-de-basses-emissions"],
  ["Barcelone", 41.387, 2.17, "une voiture étrangère doit être enregistrée avant de rouler dans la zone à faibles émissions", "https://zberegistre.ambmobilitat.cat/"],
  ["Cologne", 50.938, 6.96, "il faut la pastille verte allemande (Umweltplakette), la vignette Crit'Air n'est pas reconnue", "https://www.cec-zev.eu/thematiques/vehicules/conduire/vignette-ecologique/"],
  ["Milan", 45.464, 9.19, "l'accès en voiture au centre (Area C) est payant en semaine", "https://www.comune.milano.it/aree-tematiche/mobilita/area-c"],
];

// --- contours ---
const RINGS = {};
for (const [cc, L] of Object.entries(SHAPES?.o || {})) RINGS[cc] = L.map(a => {
  let x = 0, y = 0; const p = [], b = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p.push([x / 1000, y / 1000]); b[0] = Math.min(b[0], x / 1000); b[1] = Math.min(b[1], y / 1000); b[2] = Math.max(b[2], x / 1000); b[3] = Math.max(b[3], y / 1000) }
  return { p, b };
});
function inside(cc, la, lo) { // règle pair-impair sur tous les contours du pays
  let n = false;
  for (const { p, b } of RINGS[cc] || []) {
    if (lo < b[0] || lo > b[2] || la < b[1] || la > b[3]) continue;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > la) !== (p[j][1] > la) && lo < (p[j][0] - p[i][0]) * (la - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) n = !n;
  }
  return n;
}
/** Pays d'un point. `last` : pays du point précédent, gardé dans le doute (littoral, tunnel sous la mer). */
export function ccOf(p, last) {
  if (!SHAPES) return last || "FR";
  if (last && inside(last, p.la, p.lo)) return last;
  for (const cc in RINGS) if (cc !== last && inside(cc, p.la, p.lo)) return cc;
  if (last) return last;
  let best = "FR", m = 1e9;
  for (const cc in RINGS) for (const r of RINGS[cc]) for (const q of r.p) { const d = (q[0] - p.lo) ** 2 * .45 + (q[1] - p.la) ** 2; if (d < m) { m = d; best = cc } }
  return best;
}
/** Contours des pays autour de la France, pour le fond de carte : [[lon, lat]…]. */
export const around = () => Object.entries(RINGS).filter(([cc]) => cc !== "FR").flatMap(([, L]) => L.map(r => r.p));
