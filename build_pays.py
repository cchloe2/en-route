"""Contours simplifiés de la France et des pays voisins, pour savoir dans quel pays passe une route et pour dessiner la carte.

Usage :
    python build_pays.py

Source : Natural Earth, échelle 1:10 000 000, domaine public. Écrit webapp/data/pays.json :
  {"o": {"BE": [[x0, y0, dx, dy, ...], ...]}}   degrés x 1000, longitude puis latitude, chaque point par différence avec le précédent.
À relancer seulement pour ajouter un pays. Précision : quelques centaines de mètres à la frontière. Les îles de moins de 5 km sont ignorées.
"""
import json
import urllib.request
from pathlib import Path

URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson"
PAYS = {"FRA": "FR", "BEL": "BE", "LUX": "LU", "NLD": "NL", "DEU": "DE", "CHE": "CH", "LIE": "LI", "ITA": "IT", "ESP": "ES",
        "AND": "AD", "MCO": "MC", "PRT": "PT", "AUT": "AT", "GBR": "GB"}
CADRE = (-11, 35.5, 19, 59)  # sans l'outre-mer, les Canaries ni les Açores
TOL = .004
OUT = Path(__file__).resolve().parent / "webapp" / "data" / "pays.json"


def simplifie(p):  # Douglas-Peucker sans récursion
    garde, pile = {0, len(p) - 1}, [(0, len(p) - 1)]
    while pile:
        a, b = pile.pop()
        (x1, y1), (x2, y2) = p[a], p[b]
        dx, dy = x2 - x1, y2 - y1
        n = (dx * dx + dy * dy) ** .5
        m, k = 0, None
        for i in range(a + 1, b):
            x, y = p[i]
            d = abs((x - x1) * dy - (y - y1) * dx) / n if n else ((x - x1) ** 2 + (y - y1) ** 2) ** .5
            if d > m:
                m, k = d, i
        if k is not None and m > TOL:
            garde.add(k)
            pile += [(a, k), (k, b)]
    return [p[i] for i in sorted(garde)]


def main():
    with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "travel-page-builder/1.0"}), timeout=90) as r:
        d = json.load(r)
    out = {}
    for f in d["features"]:
        cc = PAYS.get(f["properties"]["ADM0_A3"])
        if not cc:
            continue
        g = f["geometry"]
        for poly in (g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]):
            for anneau in poly:  # les trous (enclaves) comptent aussi : règle pair-impair
                xs, ys = [q[0] for q in anneau], [q[1] for q in anneau]
                if max(xs) < CADRE[0] or min(xs) > CADRE[2] or max(ys) < CADRE[1] or min(ys) > CADRE[3]:
                    continue
                if max(xs) - min(xs) < .06 and max(ys) - min(ys) < .06 and cc != "MC":
                    continue
                p = [(round(x * 1000), round(y * 1000)) for x, y in simplifie([tuple(q[:2]) for q in anneau])]
                if len(p) < 4:
                    p = [(round(q[0] * 1000), round(q[1] * 1000)) for q in anneau]
                plat = list(p[0])
                for (a, b), (c, e) in zip(p, p[1:]):
                    plat += [c - a, e - b]
                out.setdefault(cc, []).append(plat)
    manque = set(PAYS.values()) - set(out)
    if manque:
        raise SystemExit(f"Pays absents : {manque}")
    OUT.write_text(json.dumps({"o": out}, separators=(",", ":")), encoding="utf-8")
    print(f"{len(out)} pays, {sum(len(p) // 2 for v in out.values() for p in v)} points, {OUT.stat().st_size // 1024} Ko")


if __name__ == "__main__":
    main()
