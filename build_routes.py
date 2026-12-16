"""Calcule les vrais itinéraires routiers entre les villes du projet, avec le service ouvert de l'IGN.

Source : Géoplateforme IGN, calcul d'itinéraire sur la BD TOPO (gratuit, sans clé, 1 requête par seconde).
Pour chaque couple de villes : distance, durée sans trafic, routes empruntées, portions à péage et tracé.
Résultat : itineraires.json, lu ensuite par build_webapp.py.

Le calcul complet est long (une à deux heures). Il reprend où il s'est arrêté : relance-le sans rien effacer.
Bibliothèque standard uniquement (Python 3.9+).
"""
import gzip
import http.client
import json
import math
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "itineraires.json"
API = "https://data.geopf.fr/navigation/itineraire"
ATTRS = "name|nature|cpx_numero|cpx_gestionnaire|cpx_toponyme_route_nommee|acces_vehicule_leger"
MAX_KM = 620      # à vol d'oiseau : au-delà, la route dépasse les 8 h de trajet que la page accepte
TOL_M = 25        # précision du tracé conservé, en mètres
ECART = .04       # écart accepté entre les deux moteurs de l'IGN, en distance et en durée
WORKERS = 6
GAP = 1.1         # secondes entre deux requêtes, pour respecter la limite du service

lock, gate, last = threading.Lock(), threading.Lock(), [0.0]


def km(a, b):
    la, lb = math.radians(a["lat"]), math.radians(b["lat"])
    h = math.sin((lb - la) / 2) ** 2 + math.cos(la) * math.cos(lb) * math.sin(math.radians(b["lon"] - a["lon"]) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def simplify(pts, tol):
    """Douglas-Peucker sur des points (lon, lat), tolérance en mètres."""
    if len(pts) < 3:
        return pts
    kx, ky = 111320 * math.cos(math.radians(pts[0][1])), 110540
    xy = [(x * kx, y * ky) for x, y in pts]
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        (x1, y1), (x2, y2) = xy[i], xy[j]
        dx, dy = x2 - x1, y2 - y1
        n2, best, at = dx * dx + dy * dy, tol * tol, None
        for k in range(i + 1, j):
            px, py = xy[k][0] - x1, xy[k][1] - y1
            t = max(0, min(1, (px * dx + py * dy) / n2)) if n2 else 0
            d = (px - t * dx) ** 2 + (py - t * dy) ** 2
            if d > best:
                best, at = d, k
        if at is not None:
            keep.add(at)
            stack += [(i, at), (at, j)]
    return [pts[k] for k in sorted(keep)]


def encode(pts, scale=1e5):
    """Tracé compact : format « encoded polyline » (latitude, longitude)."""
    out, py, px = [], 0, 0
    for x, y in pts:
        y, x = round(y * scale), round(x * scale)
        for v in (y - py, x - px):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 32:
                out.append(chr((32 | v & 31) + 63))
                v >>= 5
            out.append(chr(v + 63))
        py, px = y, x
    return "".join(out)


def decode(s, scale=1e5):
    pts, i, y, x = [], 0, 0, 0
    while i < len(s):
        d = []
        for _ in (0, 1):
            r = k = 0
            while True:
                c = ord(s[i]) - 63
                i += 1
                r |= (c & 31) << k
                k += 5
                if c < 32:
                    break
            d.append(~(r >> 1) if r & 1 else r >> 1)
        y, x = y + d[0], x + d[1]
        pts.append((x / scale, y / scale))
    return pts


def ask(**params):
    """Une requête au service, à son rythme. Renvoie None s'il ne trouve pas de chemin."""
    q = urllib.parse.urlencode({"profile": "car", "optimization": "fastest", "distanceUnit": "meter", "timeUnit": "second", **params})
    req = urllib.request.Request(f"{API}?{q}", headers={"User-Agent": "travel-page-builder/1.0", "Accept-Encoding": "gzip"})
    for essai in range(1, 7):
        with gate:
            wait = last[0] + GAP - time.time()
            if wait > 0:
                time.sleep(wait)
            last[0] = time.time()
        try:
            with urllib.request.urlopen(req, timeout=180) as r:
                raw = r.read()
                return json.loads(gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw)
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return None
            attente = int(e.headers.get("Retry-After") or 0)
        except (OSError, ValueError, http.client.HTTPException):
            attente = 0
        time.sleep(attente or 5 * essai)
    raise RuntimeError("service indisponible")


def ecart(r, ref):
    return max(abs(r["s"] / ref["duration"] - 1), abs(r["m"] / ref["distance"] - 1))


def fetch(a, b, connu=None):
    """Itinéraire de a à b.

    Le moteur « pgr » donne le détail (péages, exploitants) mais ne cherche que dans une zone autour des deux villes :
    il échoue, ou fait un détour, si la vraie route en sort. Le moteur « osrm » trouve toujours la bonne route, sans le détail.
    On demande donc la route au second, puis le détail au premier en le faisant passer par des points de cette route.
    """
    bouts = {"start": f"{a['lon']},{a['lat']}", "end": f"{b['lon']},{b['lat']}"}
    ref = ask(resource="bdtopo-osrm", getSteps="false", **bouts)
    if not ref:
        raise RuntimeError("aucun chemin trouvé")
    best = connu
    g = ref["geometry"]["coordinates"]
    for n in (1, 3, 7, 2):
        if best and ecart(best, ref) <= ECART:
            break
        via = "|".join(f"{x},{y}" for x, y in (g[len(g) * i // (n + 1)] for i in range(1, n + 1)))
        r = ask(resource="bdtopo-pgr", getSteps="true", waysAttributes=ATTRS, intermediates=via, **bouts)
        r = condense(r) if r else None
        if r and (not best or ecart(r, ref) < ecart(best, ref)):
            best = r
    if not best or ecart(best, ref) > .15:
        raise RuntimeError("détail introuvable pour cette route")
    best["ok"] = 1  # vérifié avec le second moteur
    return best


def condense(r):
    """Regroupe les tronçons consécutifs d'une même route : [n°, nom, exploitant, type, payant, mètres, secondes, tracé]."""
    segs = []
    for p in r["portions"]:
        for s in p["steps"]:
            t, pts = s["attributes"], s["geometry"]["coordinates"]
            key = (t.get("cpx_numero") or "", t.get("cpx_gestionnaire") or "",
                   "A" if t.get("nature") == "Type autoroutier" else "", int(t.get("acces_vehicule_leger") == "A péage"))
            if segs and segs[-1]["k"] == key:
                g = segs[-1]
                g["p"] += pts[1:] if g["p"][-1] == pts[0] else pts
            else:
                g = {"k": key, "n": {}, "m": 0, "s": 0, "p": list(pts)}
                segs.append(g)
            g["m"] += s["distance"]
            g["s"] += s["duration"]
            nom = t.get("cpx_toponyme_route_nommee") or ""
            g["n"][nom] = g["n"].get(nom, 0) + s["distance"]
    return {"m": round(r["distance"]), "s": round(r["duration"]), "seg": [
        [g["k"][0], max(g["n"], key=g["n"].get), g["k"][1], g["k"][2], g["k"][3], round(g["m"]), round(g["s"]),
         encode(simplify(g["p"], TOL_M))] for g in segs]}


def main():
    cities = json.loads((HERE / "villes.json").read_text(encoding="utf-8"))
    data = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"meta": {}, "routes": {}}
    routes = data["routes"]
    pairs = [(a, b) for i, a in enumerate(cities) for b in cities[i + 1:] if km(a, b) <= MAX_KM]
    todo = sorted((p for p in pairs if not (routes.get(f"{p[0]['nom']}|{p[1]['nom']}") or {}).get("ok")), key=lambda p: km(*p))
    print(f"{len(pairs)} itinéraires, {len(todo)} à calculer ou vérifier", flush=True)
    done, t0 = [0], time.time()

    def save():
        data["meta"] = {"source": "Géoplateforme IGN, BD TOPO", "date": time.strftime("%Y-%m-%d"), "sans_trafic": True}
        tmp = OUT.with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        tmp.replace(OUT)

    def job(p):
        name = f"{p[0]['nom']}|{p[1]['nom']}"
        try:
            res = fetch(*p, routes.get(name))
        except Exception as e:
            print(f"  échec {name} : {e}", flush=True)
            return
        with lock:
            routes[name] = res
            done[0] += 1
            if done[0] % 25 == 0 or done[0] == len(todo):
                save()
                print(f"  {done[0]}/{len(todo)} en {(time.time() - t0) / 60:.0f} min", flush=True)

    with ThreadPoolExecutor(WORKERS) as ex:
        list(ex.map(job, todo))
    save()
    ok = sum(1 for r in routes.values() if r and r.get("ok"))
    print(f"Écrit {OUT.name} : {ok} itinéraires sur {len(pairs)}" + (" ; relance le script pour compléter" if ok < len(pairs) else ""))


if __name__ == "__main__":
    sys.exit(main())
