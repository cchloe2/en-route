// Lecture du texte copié depuis la page d'un trajet BlaBlaCar (Ctrl+A, Ctrl+C), sur l'appareil, sans rien envoyer.
// BlaBlaCar n'offre pas d'accès officiel aux trajets d'un compte : on ne lit que ce que la personne colle elle-même.
// Si la page de BlaBlaCar change de forme, la lecture renvoie ce qu'elle a pu trouver, et la personne complète à la main.

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const TIME = /^(\d{1,2})[:h](\d{2})$/, DUR = /^\d+\s?h\s?\d*$|^\d+\s?min$/i, STOPS = /^\d+\s+arr[êe]ts?$/i;
const NOISE = /^(\*|\[|détails du trajet|voici votre trajet|seules les étapes|gérer votre trajet|profil|annule|passagers?$|places? |\d+ passagers?|aller au contenu|proposer un trajet|fr - €|ouvrir le menu)/i;

/** Renvoie { url, o, d, date, time, stops, pas, price, seats } ; les champs introuvables sont absents. */
export function readBlaBlaCar(text, today = new Date()) {
  const raw = String(text || "").replace(/\r/g, ""), L = raw.split("\n").map(l => l.trim()).filter(Boolean), out = { stops: [], pas: [] };
  const u = raw.match(/https:\/\/www\.blablacar\.[a-z.]+\/trip\?[^\s)#\]]+/); if (u) out.url = u[0];
  // « Trajet de Les Herbiers à Corbigny le Mercredi 23 décembre »
  const h = raw.match(/Trajet de (.+?) à (.+?) le (?:\p{L}+ )?(\d{1,2})(?:er)? (\p{L}+)(?: (\d{4}))?/u);
  if (h) {
    out.o = h[1].trim(); out.d = h[2].trim();
    const m = MOIS.indexOf(h[4].toLowerCase());
    if (m >= 0) {
      let y = h[5] ? +h[5] : today.getFullYear(); const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      if (!h[5] && new Date(y, m, +h[3]) < new Date(+t0 - 864e5)) y++; // pas d'année : la prochaine fois que cette date revient
      out.date = `${y}-${String(m + 1).padStart(2, "0")}-${String(+h[3]).padStart(2, "0")}`;
    }
  }
  // Parcours : une heure, la durée, les lieux, l'heure d'arrivée, puis l'arrivée. On garde le bloc qui nomme le plus de lieux.
  const T = L.map((l, i) => TIME.test(l) ? i : -1).filter(i => i >= 0); let best = null;
  for (let k = 0; k + 1 < T.length; k++) {
    const mid = L.slice(T[k] + 1, T[k + 1]);
    if (!mid.some(l => DUR.test(l))) continue;
    const P = mid.filter(l => !DUR.test(l) && !STOPS.test(l) && !NOISE.test(l)), dest = L[T[k + 1] + 1];
    if (P.length && dest && !TIME.test(dest) && (!best || P.length > best.P.length)) best = { P, dest, t: L[T[k]] };
  }
  if (best) {
    out.o = out.o || best.P[0]; out.d = out.d || best.dest; out.stops = best.P.slice(1).filter(n => n !== out.o && n !== out.d);
    const [, hh, mm] = best.t.match(TIME); out.time = `${hh.padStart(2, "0")}:${mm}`;
  } else if (T.length) { const [, hh, mm] = L[T[0]].match(TIME); out.time = `${hh.padStart(2, "0")}:${mm}` }
  // Passagers : « Eva, Tours → Corbigny » (avec ou sans lien autour)
  const seen = new Set(), sec = raw.split(/\n\s*Passagers\s*\n/i)[1] ?? raw;
  for (const m of sec.matchAll(/([\p{L}][\p{L}'’ .-]{0,29}), ([^\n\[\]→]+?) → ([^\n\[\]()]+)/gu)) {
    const n = m[1].replace(/^[*\s\[]+/, "").trim(); let b = m[3].trim(); const cut = b.indexOf(n); if (cut > 0) b = b.slice(0, cut).trim();
    const key = n + "|" + m[2] + "|" + b; if (!n || seen.has(key)) continue; seen.add(key);
    out.pas.push({ n, a: m[2].trim(), b });
  }
  for (const p of out.pas) for (const x of [p.a, p.b]) if (x !== out.o && x !== out.d && !out.stops.includes(x)) out.stops.push(x); // un arrêt réservé mais absent du parcours
  const pr = raw.match(/(\d+)\s+passagers?\s*([\d\s]+,\d{2})\s*€/); if (pr) { out.price = +pr[2].replace(/\s/g, "").replace(",", "."); out.booked = +pr[1] }
  return out;
}
