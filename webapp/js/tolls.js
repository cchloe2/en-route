// Prix officiel des péages le long d'un tracé calculé en direct. Même calcul que peages.py (trajets préparés) : modifier les deux.
const KNOWN = new Set(["APRR", "AREA", "ASF", "COFIROUTE", "ESCOTA", "ARCOUR"]), EDGE = 25, GAP = 12;
let G = null, wait = null;

/** Charge les grilles une seule fois ; sans elles, les péages restent estimés au kilomètre. */
export const loadTolls = () => wait ||= fetch("data/peages.json").then(r => r.ok ? r.json() : null).then(j => {
  if (!j) return;
  const price = new Map(), free = new Set(), cells = new Map(), key = (a, b) => a * 1000 + b;
  for (const t of j.t) for (const [a, x] of Object.entries(t.p)) for (const [b, v] of Object.entries(x))
    for (const k of [key(+a, +b), key(+b, +a)]) { if (!price.has(k)) price.set(k, v); if (t.s === "ESCOTA") free.add(k); }
  j.g.forEach(([, la, lo], i) => { const c = Math.round(la / .05) * 1000 + Math.round(lo / .05); cells.has(c) ? cells.get(c).push(i) : cells.set(c, [i]); });
  G = { g: j.g, price, free, cells, key };
}).catch(() => { wait = null; });

const km = (a, b, c) => Math.hypot(b.la - a.la, (b.lo - a.lo) * c) * 111.2, cosLat = p => Math.cos(p.la * Math.PI / 180);

function gatesOn(pts, len) { // gares le long du tracé : [km, numéro, écart]
  const cum = [0], seen = new Map();
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + km(pts[i - 1], pts[i], cosLat(pts[i - 1])));
  const f = cum[cum.length - 1] ? len / cum[cum.length - 1] : 1;
  for (let k = 0; k < pts.length - 1; k++) {
    const a = pts[k], b = pts[k + 1], c = cosLat(a), n = Math.max(1, Math.floor(cum[k + 1] - cum[k]));
    for (let z = 0; z <= n; z++) {
      const p = { la: a.la + (b.la - a.la) * z / n, lo: a.lo + (b.lo - a.lo) * z / n }, y = Math.round(p.la / .05), x = Math.round(p.lo / .05);
      for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) for (const i of G.cells.get((y + u) * 1000 + x + v) || []) {
        const e = km(p, { la: G.g[i][1], lo: G.g[i][2] }, c);
        if (e < 1.6 && (!seen.has(i) || e < seen.get(i)[1])) seen.set(i, [(cum[k] + (cum[k + 1] - cum[k]) * z / n) * f, e]);
      }
    }
  }
  return [...seen].map(([i, [t, e]]) => [t, i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function chain(pts, len) { // meilleure suite de paiements : [km entrée, km sortie, centimes, « ENTRÉE > SORTIE »]
  const g = gatesOn(pts, len), start = g.map(x => [x[0], null]), got = [];
  let end = [len, null];
  for (let b = 0; b < g.length; b++) {
    for (let a = 0; a < b; a++) {
      const k = G.key(g[a][1], g[b][1]), v = G.price.get(k), d = g[b][0] - g[a][0], r = v / 100 / d;
      if (v === undefined || d < .5 || (d > 20 ? !(r > .035 && r < .33) : r > 1.2)) continue;
      const c = start[a][0] + (G.free.has(k) ? 1.5 : 5) + (g[a][2] + g[b][2]) / 2;
      if (!got[b] || c < got[b][0]) got[b] = [c, a];
    }
    if (!got[b]) continue;
    for (let k = b; k < g.length; k++) { const c = got[b][0] + g[k][0] - g[b][0]; if (c < start[k][0]) start[k] = [c, b]; }
    const c = got[b][0] + len - g[b][0]; if (c < end[0]) end = [c, b];
  }
  const out = [];
  for (let b = end[1]; b !== null;) { const a = got[b][1]; out.unshift([g[a][0], g[b][0], G.price.get(G.key(g[a][1], g[b][1])), `${G.g[g[a][1]][0]} > ${G.g[g[b][1]][0]}`]); b = start[a][1]; }
  return out;
}

/** parts : [{ m, pay: société ou null, p: points, n: route }]. loose : tracé sans péages sûrs (réponse rapide, OpenStreetMap), où une même autoroute
    peut sembler gratuite sur quelques kilomètres : on la suit alors sans la couper. Renvoie [[1 si officiel, centimes, mètres, gares ou société]…], undefined sans les grilles. */
export function tollParts(parts, rate, loose) {
  if (!G) return undefined;
  const P = []; let k = 0, gap = [], road = "";
  for (const s of parts) {
    const m = s.m / 1000;
    if (s.pay !== null) {
      const l = P[P.length - 1];
      if (l && (k - l.b < 2.5 || loose && road && s.n === road && k - l.b < 15)) { if (k - l.b >= 2.5) l.p.push(...gap); l.b = k + m } else P.push({ a: k, b: k + m, s: [], p: [] });
      const q = P[P.length - 1]; q.s.push([k, k + m, s.pay]); q.p.push(...s.p); gap = []; road = s.n || "";
    } else { gap.push(...s.p); if (s.n !== road && m > .6) road = "" }
    k += m;
  }
  const out = [], rest = {};
  for (const q of P) {
    const C = chain(q.p, q.b - q.a), L = q.b - q.a; let pos = 0;
    for (const [a, b, v, n] of [...C, [L, L, 0, null]]) {
      const gap = q.s.map(([x, y, c]) => [Math.min(a, y - q.a) - Math.max(pos, x - q.a), c]).filter(x => x[0] > 0);
      const keep = !C.length || gap.reduce((s, [m, c]) => s + (KNOWN.has(c) ? m : 0), 0) > (pos === 0 || n === null ? EDGE : GAP);
      for (const [m, c] of gap) if (!KNOWN.has(c) || keep) rest[c] = (rest[c] || 0) + m;
      if (n) out.push([1, v, Math.round((b - a) * 1000), n]);
      pos = b;
    }
  }
  return [...out, ...Object.entries(rest).filter(([c, m]) => m >= .3 && c && !c.startsWith("DIR ")).map(([c, m]) => [0, Math.round(m * rate(c) * 100), Math.round(m * 1000), c])];
}
