"""Prix des péages d'un trajet, d'après les grilles officielles de peages.json (voir build_peages.py).

On suit le tracé de chaque portion payante, on repère les gares de péage à moins de 1,6 km, puis on choisit
la suite « entrée > sortie » qui couvre le plus de route avec le moins de paiements. Ce qui reste (Sanef, SAPN,
ATMB, A79, A65…) est estimé au kilomètre. Même calcul en direct dans webapp/js/peages.js : modifier les deux.
"""
import collections
import json
import math

GRILLES = {"APRR", "AREA", "ASF", "COFIROUTE", "ESCOTA", "ARCOUR"}  # sociétés dont on a les tarifs
BORD, TROU = 25, 12  # km payants sans gare tolérés au bout d'une portion, et au milieu : ils sont compris dans le prix voisin


class Peages:
    def __init__(self, fichier, tarif_km):
        j = json.loads(fichier.read_text(encoding="utf-8"))
        self.gares, self.prix, self.libre, self.tarif = j["g"], {}, set(), tarif_km
        for t in j["t"]:
            for a, x in t["p"].items():
                for b, v in x.items():
                    for k in ((int(a), b := int(b)), (b, int(a))):
                        self.prix.setdefault(k, v)
                        if t["s"] == "ESCOTA":  # barrières qui se suivent : plusieurs paiements sont normaux
                            self.libre.add(k)
        self.cases = collections.defaultdict(list)
        for i, (_, la, lo) in enumerate(self.gares):
            self.cases[math.floor(la / .05 + .5), math.floor(lo / .05 + .5)].append(i)

    def sur_route(self, pts, longueur):
        """Gares le long du tracé : [(km depuis le début, numéro, écart en km)]."""
        def d(a, b, c):
            return math.hypot(b[0] - a[0], (b[1] - a[1]) * c) * 111.2
        cum = [0]
        for a, b in zip(pts, pts[1:]):
            cum.append(cum[-1] + d(a, b, math.cos(math.radians(a[0]))))
        f, vu = longueur / cum[-1] if cum[-1] else 1, {}
        for k in range(len(pts) - 1):
            a, b, c = pts[k], pts[k + 1], math.cos(math.radians(pts[k][0]))
            n = max(1, int(cum[k + 1] - cum[k]))
            for z in range(n + 1):
                p = (a[0] + (b[0] - a[0]) * z / n, a[1] + (b[1] - a[1]) * z / n)
                y, x = math.floor(p[0] / .05 + .5), math.floor(p[1] / .05 + .5)
                for u in (-1, 0, 1):
                    for v in (-1, 0, 1):
                        for i in self.cases.get((y + u, x + v), ()):
                            e = d(p, self.gares[i][1:], c)
                            if e < 1.6 and (i not in vu or e < vu[i][1]):
                                vu[i] = ((cum[k] + (cum[k + 1] - cum[k]) * z / n) * f, e)
        return sorted((t, i, e) for i, (t, e) in vu.items())

    def suite(self, pts, longueur):
        """Meilleure suite de paiements : [(km entrée, km sortie, centimes, « ENTRÉE > SORTIE »)]."""
        g = self.sur_route(pts, longueur)
        debut, arrive, fin = [(t, None) for t, _, _ in g], {}, (longueur, None)
        for b in range(len(g)):
            for a in range(b):
                k = (g[a][1], g[b][1])
                v, d = self.prix.get(k), g[b][0] - g[a][0]
                if v is None or d < .5 or (not .035 < v / 100 / d < .33 if d > 20 else v / 100 / d > 1.2):
                    continue
                c = debut[a][0] + 5 - 3.5 * (k in self.libre) + (g[a][2] + g[b][2]) / 2
                if b not in arrive or c < arrive[b][0]:
                    arrive[b] = (c, a)
            if b in arrive:
                c0 = arrive[b][0]
                for k in range(b, len(g)):
                    c = c0 + g[k][0] - g[b][0]
                    if c < debut[k][0]:
                        debut[k] = (c, b)
                if c0 + longueur - g[b][0] < fin[0]:
                    fin = (c0 + longueur - g[b][0], b)
        out, b = [], fin[1]
        while b is not None:
            a = arrive[b][1]
            out.append((g[a][0], g[b][0], self.prix[g[a][1], g[b][1]], f"{self.gares[g[a][1]][0]} > {self.gares[g[b][1]][0]}"))
            b = debut[a][1]
        return out[::-1]

    def trajet(self, troncons):
        """troncons : [(mètres, société ou None si gratuit, [(lat, lon)…])], ouvrages à prix fixe exclus (société None).
        Renvoie [[1 si tarif officiel sinon 0, centimes, mètres, « ENTRÉE > SORTIE » ou société]…]."""
        portions, k = [], 0
        for m, soc, pts in troncons:
            m /= 1000
            if soc is not None:
                if portions and k - portions[-1][1] < 2.5:
                    portions[-1][1] = k + m
                else:
                    portions.append([k, k + m, [], []])
                portions[-1][2].append((k, k + m, soc))
                portions[-1][3] += pts
            k += m
        out, reste = [], collections.Counter()
        for k0, k1, socs, pts in portions:
            s, pos = self.suite(pts, k1 - k0), 0
            for a, b, v, nom in s + [(k1 - k0, k1 - k0, 0, None)]:
                trou = [(min(a, y - k0) - max(pos, x - k0), n) for x, y, n in socs]
                connu = sum(m for m, n in trou if m > 0 and n in GRILLES)
                garde = not s or connu > (BORD if pos == 0 or nom is None else TROU)
                for m, n in trou:
                    if m > 0 and (n not in GRILLES or garde):
                        reste[n] += m
                if nom:
                    out.append([1, v, round((b - a) * 1000), nom])
                pos = b
        return out + [[0, round(m * self.tarif(n) * 100), round(m * 1000), n] for n, m in reste.items()
                      if m >= .3 and n and not n.startswith("DIR ")]  # bretelles mal renseignées : l'État ne fait pas payer ses routes
