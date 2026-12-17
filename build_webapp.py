"""Prépare les données de la webapp (dossier webapp/data/).

Usage :
    python build_webapp.py

Lit train_times.json, climat.json, photos.json, villes.json, itineraires.json et peages.json, et écrit :
- donnees.json : horaires SNCF, normales météo et photos ;
- routes.json : distance, durée et péages de chaque trajet, plus le réseau routier de la carte de France ;
- routes/<n>.json : feuilles de route et tracés, chargés seulement quand on ouvre un trajet.
Chaque fichier est facultatif : sans lui, la webapp garde l'estimation ou interroge l'IGN en direct.
"""
import datetime as dt
import json
import shutil
from pathlib import Path

from build_routes import decode, encode, simplify
from peages import Peages

HERE = Path(__file__).resolve().parent
OUT = HERE / "webapp" / "data"

# Tarif de péage voiture (classe 1) en €/km payant : sert seulement là où les grilles officielles (peages.json) manquent.
# SANEF : entre Paris-Strasbourg (0,097) et Paris-Lille (0,125), prix 2026 publiés dans la presse (voir README.md).
# A'LIENOR : 30,20 € pour les 150 km de l'A65 (Le Journal des Entreprises, 2026).
PEAGES = {"APRR": .1, "AREA": .128, "SANEF": .11, "COFIROUTE": .125, "A'LIENOR": .2}
PEAGE_DEFAUT = .105
PAS = .02  # taille des cases de la table des tronçons payants, en degrés
# Ouvrages à prix fixe, par passage : [hors été, été (juin à septembre)]. Prix 2026 publiés. A86 : tarif officiel d'un samedi en journée, sans badge (il va de 1,70 à 14,90 € selon l'heure).
FORFAITS = {"le pont de l'île de Ré": [4, 8], "le pont de Normandie": [5.9, 5.9], "le pont de Tancarville": [2.8, 2.8],
            "le viaduc de Millau": [11.3, 13.8], "le tunnel Duplex A86": [11.8, 11.8],
            # tarifs officiels au 1er janvier 2026 côté France : 55,50 € l'aller, 69,20 € l'aller-retour sous 7 jours (3e nombre : la moitié)
            "le tunnel du Mont-Blanc": [55.5, 55.5, 34.6], "le tunnel du Fréjus": [55.5, 55.5, 34.6]}


def ouvrage(num, soc):
    if soc == "Charente-Maritime" and num == "D735":
        return "le pont de l'île de Ré"  # payé une fois pour l'aller-retour : moitié par trajet
    if soc == "CCI du Havre":
        return "le pont de Tancarville" if num == "N182" else "le pont de Normandie"
    if soc == "CEVM":
        return "le viaduc de Millau"
    if soc == "COFIROUTE" and num.startswith("A86"):
        return "le tunnel Duplex A86"
    return soc


def allege(r):
    """Feuille de route lisible : les petits raccords sont fondus dans la route principale."""
    segs, payant = [], {}
    for num, nom, soc, typ, pay, m, s, trace in r["seg"]:
        if pay:
            cle = ouvrage(num, soc)
            payant[cle] = payant.get(cle, 0) + m
        segs.append({"n": num, "nom": nom.split("/")[0], "m": m, "s": s, "pay": m * pay, "p": decode(trace), "a": typ == "A"})

    def fuse(a, b):  # b absorbé par a
        a["m"] += b["m"]; a["s"] += b["s"]; a["pay"] += b["pay"]; a["p"] = a["p"] + b["p"][1:]

    def ville(part):  # traversée urbaine : jusqu'à la première vraie route
        n = 0
        while n < len(part) and not (part[n]["n"] and part[n]["m"] > 2500):
            n += 1
        return n
    total = r["m"]
    i, j = ville(segs), ville(segs[::-1])
    if i + j >= len(segs):
        i = j = 0
    blocs = []
    for k, g in enumerate(segs):
        if k < i or k >= len(segs) - j:
            g["n"], g["nom"] = "", ""
            fin = k >= len(segs) - j
            if blocs and blocs[-1].get("v") == fin + 1:
                fuse(blocs[-1], g)
            else:
                blocs.append({**g, "v": fin + 1})
            continue
        last = blocs[-1] if blocs else None
        petit = g["m"] < max(2500, total * .012)
        if last and not last.get("v") and (petit or last["n"] == g["n"]):
            fuse(last, g)
        else:
            blocs.append(g)
    out = []
    for g in blocs:
        if out and out[-1]["n"] == g["n"] and g["n"]:
            fuse(out[-1], g)
        else:
            out.append(g)
    return out, payant


def reseau(routes):
    """Grandes routes empruntées par les itinéraires, dessinées une seule fois, pour le fond de carte."""
    pas, voisins = .006, {}
    for r in routes:
        for num, _, _, typ, _, m, _, trace in r["seg"]:
            if m < 3000 or not (typ == "A" or num[:1] in ("A", "N")):
                continue
            prev = None
            pts = decode(trace)
            for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
                n = max(1, int(max(abs(x2 - x1), abs(y2 - y1)) / pas * 1.5))
                for k in range(n + 1):
                    c = (round((x1 + (x2 - x1) * k / n) / pas), round((y1 + (y2 - y1) * k / n) / pas))
                    if prev and c != prev:
                        voisins.setdefault(prev, set()).add(c)
                        voisins.setdefault(c, set()).add(prev)
                    prev = c
    vus, lignes = set(), []
    for dep in sorted(voisins, key=lambda c: len(voisins[c]) == 2):  # on part des extrémités et des carrefours
        for nxt in voisins[dep]:
            a, b, ligne = dep, nxt, [dep]
            while frozenset((a, b)) not in vus:
                vus.add(frozenset((a, b)))
                ligne.append(b)
                suite = [c for c in voisins[b] if frozenset((b, c)) not in vus]
                if len(voisins[b]) != 2 or not suite:
                    break
                a, b = b, suite[0]
            if len(ligne) > 1:
                lignes.append(encode(simplify([(x * pas, y * pas) for x, y in ligne], 450), 1e3))
    return lignes


def troncons(routes, soc):
    """Où chaque autoroute est payante, et pour quelle société : sert à chiffrer les variantes d'itinéraire.

    Par route, des cases de 0,02 degré : {"A20": {"-1": [cases gratuites], "3": [cases payées à la société 3]}}.
    Numéros de case triés, écrits en différences pour alléger le fichier."""
    poids = {}
    for r in routes:
        for num, _, gest, typ, pay, m, _, trace in r["seg"]:
            if not num or not (typ == "A" or num[:1] in ("A", "N") or pay):
                continue
            qui = soc.index(ouvrage(num, gest)) if pay else -1
            pts = decode(trace)
            for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
                n = max(1, int(max(abs(x2 - x1), abs(y2 - y1)) / PAS * 2))
                for k in range(n):
                    c = round((y1 + (y2 - y1) * k / n) / PAS) * 1000 + round((x1 + (x2 - x1) * k / n) / PAS) + 300
                    case = poids.setdefault(num, {}).setdefault(c, {})
                    case[qui] = case.get(qui, 0) + 1 / n
    out = {}
    for num, cases in poids.items():
        tri = {}
        for c in sorted(cases):
            tri.setdefault(max(cases[c], key=cases[c].get), []).append(c)
        if set(tri) == {-1} and num[0] != "A":
            continue  # nationale toujours gratuite : inutile de la garder
        out[num] = {q: [v[0]] + [b - a for a, b in zip(v, v[1:])] for q, v in tri.items()}
    return out


def itineraires(brut, noms, grille):
    soc, out, detail = [], {}, {}
    for cle, r in brut.items():
        if not r or not r.get("ok"):  # seulement les routes vérifiées
            continue
        a, b = (noms.index(x) for x in cle.split("|"))
        segs, payant = allege(r)
        for x in payant:
            if x not in soc:
                soc.append(x)
        out[f"{a}|{b}"] = [r["m"], r["s"], [[soc.index(x), m] for x, m in payant.items()]]
        if grille and payant:
            lus = [(m, ouvrage(num, qui) if pay else None, [(y, x) for x, y in decode(t)]) for num, _, qui, _, pay, m, _, t in r["seg"]]
            out[f"{a}|{b}"] += [None, 0, grille.trajet([(m, None if q in FORFAITS else q, p) for m, q, p in lus])]
        detail.setdefault(a, {})[b] = [[g["n"], g["nom"], g["m"], round(g["s"]), round(g["pay"]), encode(g["p"])] for g in segs]
    for x in [*PEAGES, *FORFAITS]:  # connus aussi pour les trajets calculés en direct
        if x not in soc:
            soc.append(x)
    return {"soc": soc, "tar": [PEAGES.get(x, PEAGE_DEFAUT) for x in soc], "defaut": PEAGE_DEFAUT,
            "fix": {soc.index(x): v for x, v in FORFAITS.items()}, "pg": troncons([r for r in brut.values() if r], soc), "r": out, "net": reseau([r for r in brut.values() if r])}, detail


def lire(nom):
    f = HERE / nom
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else None


def ecrire(nom, v):
    f = OUT / nom
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return f.stat().st_size // 1024


def main():
    data = {"meta": {}}
    t, c, ph, brut = lire("train_times.json"), lire("climat.json"), lire("photos.json"), lire("itineraires.json")
    if t:
        data["train"] = t["train"]
        d = dt.datetime.strptime(t["meta"]["date"], "%Y%m%d").strftime("%d/%m/%Y")
        data["meta"]["train"] = f"samedi {d}, départs {t['meta']['plage'].replace('-', ' à ')}"
        print(f"Horaires : {len(t['train'])} villes de départ")
    if c:
        data["climat"] = c["climat"]
        data["meta"]["climat"] = c["meta"]["periode"].replace("-", " à ")
        print(f"Climat : {len(c['climat'])} villes")
    if ph:
        data["photos"] = {k: v for k, v in ph.items() if v["f"].startswith("https://thumb.wikimedia.org/") or (HERE / "webapp" / v["f"]).exists()}
        print(f"Photos : {len(data['photos'])} destinations")
    voisines = lire("villes_voisines.json") or []
    data["voisines"] = [{k: v for k, v in x.items() if k != "alias"} for x in voisines]
    print(f"donnees.json : {ecrire('donnees.json', data)} Ko")
    if brut:
        tarifs = HERE / "peages.json"
        grille = Peages(tarifs, lambda soc: PEAGES.get(soc, PEAGE_DEFAUT)) if tarifs.exists() else None
        routes, detail = itineraires(brut["routes"], [v["nom"] for v in lire("villes.json")], grille)
        ext = lire("itineraires_voisins.json")
        if ext:  # trajets vers les pays voisins, calculés par build_voisins.mjs
            rang = {n: i for i, n in enumerate([v["nom"] for v in lire("villes.json")] + [v["nom"] for v in voisines])}
            soc = routes["soc"]
            for cle, (m, s, payant, peage, pays) in ext["r"].items():
                a, b = (rang.get(x) for x in cle.split("|"))
                if a is None or b is None:
                    continue
                for x in payant:
                    if x not in soc:
                        soc.append(x)
                        routes["tar"].append(PEAGE_DEFAUT)
                routes["r"][f"{a}|{b}"] = [m, s, [[soc.index(x), k] for x, k in payant.items()], None, 0, peage, pays]
            print(f"Pays voisins : {len(ext['r'])} trajets")
        if grille:
            shutil.copyfile(tarifs, OUT / "peages.json")  # pour chiffrer aussi les trajets calculés en direct
            lus = [x[5] for x in routes["r"].values() if len(x) > 5]
            vrai, tout = (sum(p[1] for x in lus for p in x if p[0] >= k) for k in (1, 0))
            print(f"Péages : {vrai / tout:.0%} du montant vient des grilles officielles, "
                  f"{sum(all(p[0] for p in x) for x in lus)} trajets sur {len(lus)} en entier")
        routes["date"] = dt.date.fromisoformat(brut["meta"]["date"]).strftime("%d/%m/%Y")
        print(f"routes.json : {len(routes['r'])} itinéraires, {ecrire('routes.json', routes)} Ko")
        print(f"routes/ : {sum(ecrire(f'routes/{a}.json', v) for a, v in detail.items())} Ko en {len(detail)} fichiers")


if __name__ == "__main__":
    main()
