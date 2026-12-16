#!/usr/bin/env python3
"""Tarifs de péage officiels, gare par gare, pour une voiture (classe 1).

Sources :
- VINCI Autoroutes (ASF, Cofiroute, Arcour, Escota), fichiers texte publiés sur
  https://www.vinci-autoroutes.com/fr/tarifs-peage-reseaux-vinci-autoroutes
- APRR et AREA, https://www.data.gouv.fr/datasets/tarifs-autoroutes-aprr (Licence Ouverte)
- position des gares et des échangeurs : IGN, BD TOPO (Licence Ouverte)

Écrit peages.json : {"maj", "g": [[nom, lat, lon]], "t": [{"s": société, "p": {"i": {"j": centimes}}}]}.
Les grilles changent au 1er février : relancer le script une fois par an, puis build_webapp.py.
Sanef et SAPN ne publient pas leurs grilles dans un format réutilisable : leurs péages restent estimés.
"""
import collections
import csv
import io
import json
import math
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
UA = {"User-Agent": "travel-page-builder/1.0"}
VINCI = "https://public-content.vinci-autoroutes.com/PDF/"
GRILLES = [("COFIROUTE", VINCI + "Tarifs-peage-Cofiroute/Tarifs_Cofiroute_Arcour.txt"),
           ("ASF", VINCI + "Tarifs-peage-asf/Tarifs_ASF.txt"),
           ("ESCOTA", VINCI + "Tarifs-peage-Escota/Tarifs_ESCOTA.txt")]
DATAGOUV = "https://www.data.gouv.fr/api/1/datasets/tarifs-autoroutes-aprr/"

VIDE = set("DE DU DES LE LA LES L D PEAGE ECHANGEUR GARE BARRIERE ET SUR SOUS EN AUX A PORTE NUMERO BIS VILLE AUTOROUTE "
           "BRETELLE ENTREE SORTIE CENTRE DIFFUSEUR".split())
SENS = {"NORD", "SUD", "EST", "OUEST"}
ABREGE = {"ST": "SAINT", "STE": "SAINTE", "N": "NORD", "S": "SUD", "E": "EST", "O": "OUEST", "FAL": "FALLAVIER",
          "BAR": "BARRIERE", "LAFERTE": "LA FERTE", "CH": "CHATEAU"}
# Gares que le nom seul ne suffit pas à placer : nom -> (latitude, longitude), d'après la carte IGN.
A_LA_MAIN = {
    "PARIS LA FOLIE BESSIN": (48.669, 2.1935), "LA FOLIE B/PARIS": (48.669, 2.1935), "ANGERS": (47.4672, -.6835), "NANTES": (47.2873, -1.4793),
    "ORIGINE A8": "Échangeur A7-A8", "DIJON CRIMOLOIS": "Péage de Crimolois",
    "LA ROCHE SUR YON": "Péage de la Roche-sur-Yon Est",
    "TOURS CENTRE": None,  # doublon des gares « Tours Centre (Monnaie) » et « Tours Centre (Sorigny) »
    "BANDOL": "Péage de Bandol", "LES EPRUNES": "Péage des Éprunes", "LA CIOTAT": "Péage de la Ciotat", "CASSIS": "Échangeur de Cassis",
    "MENTON": "Échangeur de Menton", "LA BRILLANNE": "Échangeur de la Brillanne", "PEYRUIS": "Échangeur de Peyruis",
    "FONTENAY /LOING": "Échangeur de Fontenay-sur-Loing", "CHATILLON LABORDE": "Échangeur de Châtillon-la-Borde",
}


def lit(url, essais=4):
    for k in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return r.read()
        except Exception:
            if k == essais - 1:
                raise
            time.sleep(3 * (k + 1))


def table(octets):
    try:
        t = octets.decode("utf-8-sig")
    except UnicodeDecodeError:
        t = octets.decode("cp1252")
    return list(csv.DictReader(io.StringIO(t), delimiter=";" if ";" in t[:200] else ","))


def prix(x):
    try:
        return round(float(x.replace(",", ".")) * 100)
    except (ValueError, AttributeError):
        return None


def norm(s):
    s = unicodedata.normalize("NFD", (s or "").upper())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").replace("Œ", "OE")
    s = re.sub(r"\(?LIM\.? ?CONC\.?\)?", " ", s)
    s = re.sub(r"\bS/ ?(?=[A-Z])", " SUR ", s)
    s = re.sub(r"\bC/(?=[A-Z])", " CENTRE ", s)
    s = re.sub(r"[^A-Z0-9/]+", " ", s)
    return " ".join(ABREGE.get(m, m) for m in s.split())


def mots(s):
    return {m for m in s.split() if m not in VIDE and not m.isdigit()}


def km(a, b):
    x = (b[1] - a[1]) * math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot(b[0] - a[0], x) * 111.2


# --- positions (IGN) ---
def couche(filtre):
    out, debut = [], 0
    while True:
        u = "https://data.geopf.fr/wfs/ows?" + urllib.parse.urlencode(dict(
            SERVICE="WFS", VERSION="2.0.0", REQUEST="GetFeature", OUTPUTFORMAT="application/json", SORTBY="cleabs",
            TYPENAMES="BDTOPO_V3:equipement_de_transport", CQL_FILTER=filtre, COUNT=1000, STARTINDEX=debut))
        lot = json.loads(lit(u))["features"]
        for f in lot:
            g, p = f["geometry"]["coordinates"], f["properties"]
            while isinstance(g[0][0], list):
                g = [c for part in g for c in part]
            la, lo = sum(c[1] for c in g) / len(g), sum(c[0] for c in g) / len(g)
            if la > 41:
                out.append((p["toponyme"] or "", round(la, 4), round(lo, 4), p["commune"] or "", (p["numero"] or "").lower()))
        debut += 1000
        if len(lot) < 1000:
            return out


def autoroutes():
    """Cases traversées par chaque autoroute (table préparée par build_webapp.py), pour départager les homonymes."""
    f = HERE / "webapp" / "data" / "routes.json"
    out = {}
    for n, q in (json.loads(f.read_text(encoding="utf-8")).get("pg", {}) if f.exists() else {}).items():
        out[n] = set()
        for l in q.values():
            z = 0
            for d in l:
                z += d
                out[n].add(z)
    return out


# --- grilles ---
def grilles():
    gares, tarifs = {}, {}

    def gare(nom, a=None, n=None):
        g = gares.setdefault(norm(nom), {"a": set(), "n": set()})
        if a and re.match(r"A\d", a):
            g["a"].add("A7" if a == "A7N" else a)
        if n and n != "-":
            g["n"].add(n.lower())
        return norm(nom)

    for soc, url in GRILLES:
        t = tarifs[soc] = {}
        for x in table(lit(url)):
            v = prix(x["classe1"])
            if v is not None:
                t[gare(x["nom_entree"], x["autoroute_entree"], x.get("echangeur_entree")),
                  gare(x["nom_sortie"], x["autoroute_sortie"], x.get("echangeur_sortie"))] = v
    res = [r for r in json.loads(lit(DATAGOUV))["resources"] if r["format"] == "csv"]
    for soc in ("APRR", "AREA"):
        dernier = max((r for r in res if r["title"].startswith(soc)), key=lambda r: r["title"])
        lignes, t = table(lit(dernier["url"])), tarifs.setdefault(soc, {})
        u, v = ("gare_entree", "gare_sortie") if soc == "APRR" else ("libelle_gare_entree", "libelle_gare_sortie")
        vus = collections.Counter(x[k] for x in lignes for k in (u, v))
        surs = {n for n, c in vus.items() if c >= 20}
        for x in lignes:
            a, b, p = x[u], x[v], prix(x["tarif_classe_1"])
            if a not in surs or b not in surs:  # noms coupés au premier espace dans le fichier d'origine
                m = (a + " " + b).split()
                coupe = [(" ".join(m[:i]), " ".join(m[i:])) for i in range(1, len(m))]
                coupe = [c for c in coupe if c[0] in surs and c[1] in surs]
                if len(coupe) != 1:
                    continue
                a, b = coupe[0]
            if p is not None:
                t[gare(a), gare(b)] = p
    return gares, tarifs


def place(nom, g, lieux, cases):
    """Meilleures positions possibles d'une gare : nom, numéro de sortie et autoroute doivent concorder."""
    coeur = mots(nom) - SENS
    sens = mots(nom) & SENS
    out = []
    for tn, tc, la, lo, num, peage in lieux:
        mt, mc = mots(tn), mots(tc)
        commun = len(coeur & (mt | mc)) / len(coeur) if coeur else 0
        meme = bool(num and num in g["n"])
        if commun < .5 and not meme:
            continue
        s = commun * 4 + (2 * len(coeur & mt) / max(1, len(mt - SENS)) if mt else 0) + (1 if coeur and coeur <= mc else 0)
        s += (1.5 if sens == mt & SENS else -2 if mt & SENS else 0) if sens else (-.7 if mt & SENS else 0)
        s += 2.5 * meme + .6 * peage
        connues = [a for a in g["a"] if a in cases]
        if connues:
            y, x = round(la / .02), round(lo / .02)
            s += 2.5 if any((y + i) * 1000 + x + j + 300 in cases[a] for a in connues for i in (-1, 0, 1) for j in (-1, 0, 1)) else -4
        elif commun < .5:
            continue
        out.append((round(s, 2), la, lo))
    return sorted(out, reverse=True)[:6]


def main():
    print("Grilles tarifaires…")
    gares, tarifs = grilles()
    print("Positions des gares…")
    peages, echangeurs = couche("nature='Péage'"), couche("nature='Carrefour' AND nature_detaillee LIKE 'Echangeur%'")
    bif = couche("nature='Carrefour' AND toponyme LIKE '%A7-A8%'")
    brut = {t: (la, lo) for t, la, lo, _, _ in echangeurs + bif + peages if t}
    lieux = [(norm(t), norm(c), la, lo, n, True) for t, la, lo, c, n in peages] + \
            [(norm(t), norm(c), la, lo, n, False) for t, la, lo, c, n in echangeurs]
    cases = autoroutes()
    fixe = {n: v if isinstance(v, tuple) else brut.get(v) for n, v in A_LA_MAIN.items()}
    choix = {n: [(9, *fixe[n])] if fixe.get(n) else [] if n in A_LA_MAIN and fixe[n] is None else place(n, g, lieux, cases) for n, g in gares.items()}
    pos = {n: c[0][1:] for n, c in choix.items() if c and c[0][0] >= 3.4}

    # Contrôle : le prix entre deux gares doit suivre la distance. On corrige ou on écarte la pire, une par une.
    paires = collections.defaultdict(list)
    for t in tarifs.values():
        taux = sorted(v / km(pos[a], pos[b]) for (a, b), v in t.items() if a in pos and b in pos and v > 300 and km(pos[a], pos[b]) > 15)
        taux = taux[len(taux) // 2]
        for (a, b), v in t.items():
            if v > 300:
                paires[a].append((b, v / taux))
                paires[b].append((a, v / taux))

    def ecart(n, p):  # écart médian entre distance mesurée et distance payée
        e = sorted(abs(math.log((km(p, pos[m]) + 4) / (d + 4))) for m, d in paires[n] if m in pos and m != n)
        return e[len(e) // 2] if len(e) > 3 else 0
    ec = {n: ecart(n, pos[n]) for n in pos}
    for _ in range(150):
        n = max(ec, key=ec.get)
        if ec[n] <= .5:
            break
        mieux = min((ecart(n, c[1:]), c[1:]) for c in choix[n])
        print(f"    {n} : écart {ec[n]:.2f} -> {mieux[0]:.2f}")
        if mieux[0] <= .35 and mieux[1] != pos[n]:
            pos[n] = mieux[1]
            ec[n] = mieux[0]
        else:
            del pos[n], ec[n]
        for m in {m for m, _ in paires[n]} & set(ec) - {n}:
            ec[m] = ecart(m, pos[m])
    perdues = sorted(set(gares) - set(pos))
    print(f"{len(pos)} gares placées sur {len(gares)}. Sans position : {', '.join(perdues)}")

    ids = {n: i for i, n in enumerate(sorted(pos))}
    out = []
    for soc, t in tarifs.items():
        p = {}
        for (a, b), v in sorted(t.items()):
            if a in ids and b in ids and a != b:
                i, j = ids[a], ids[b]
                if t.get((b, a)) == v and i > j:  # aller et retour au même prix : écrit une fois
                    continue
                p.setdefault(i, {})[j] = v
        out.append({"s": soc, "p": p})
        print(f"  {soc} : {sum(len(x) for x in p.values())} prix")
    (HERE / "peages.json").write_text(json.dumps(
        {"maj": time.strftime("%Y-%m-%d"), "g": [[n, *pos[n]] for n in sorted(pos)], "t": out},
        ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"peages.json : {(HERE / 'peages.json').stat().st_size // 1024} Ko")


if __name__ == "__main__":
    main()
