#!/usr/bin/env python3
"""Parkings publics avec leurs prix, d'après les données ouvertes des villes. Écrit webapp/data/parkings.json.

Prix publiés : Paris (Saemes), Lyon, Bordeaux, Toulouse, Nantes, Rennes, Angers, La Rochelle.
Sans prix : parkings Indigo dans toute la France, Montpellier, Aix-Marseille, Strasbourg, Mont-Saint-Michel.
Les places libres sont lues en direct par la webapp (webapp/js/live.js) : ici, on garde seulement la clé de chaque parking.

Format : {"maj", "src": [[ville ou réseau, page, licence, a des prix]], "p": [[nom, lat, lon, places, prix, source, clé du direct, parking relais]]}
où prix = [[durée en minutes, centimes]…] du plus court au plus long, ou 0 si la ville ne les publie pas.
"""
import csv
import gzip
import io
import json
import math
import re
import time
import unicodedata
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
UA = {"User-Agent": "travel-page-builder/1.0"}
API = "/api/explore/v2.1/catalog/datasets/{}/exports/json"
NANTES = "https://data.nantesmetropole.fr" + API
BORDEAUX = "https://datahub.bordeaux-metropole.fr" + API
DUREES = {"tarif_1h": 60, "tarif_2h": 120, "tarif_3h": 180, "tarif_4h": 240, "tarif_24h": 1440}


def lit(url, essais=3):
    for k in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                b = r.read()
            b = gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b
            try:
                return b.decode("utf-8-sig")
            except UnicodeDecodeError:
                return b.decode("cp1252")
        except OSError:
            if k == essais - 1:
                raise
            time.sleep(3 * (k + 1))


def js(url):
    return json.loads(lit(url))


def tableau(url):
    t = lit(url)
    ligne = t.split("\n", 1)[0]
    return [{k.lower(): v for k, v in x.items() if k} for x in csv.DictReader(io.StringIO(t), delimiter=max(";,", key=ligne.count))]


def csv_de(jeu, mot=""):
    """Adresse du fichier CSV actuel d'un jeu de data.gouv.fr."""
    r = [x for x in js(f"https://www.data.gouv.fr/api/1/datasets/{jeu}/")["resources"] if x["format"] == "csv" and mot in x["url"]]
    return r[0]["url"]


def nb(x):
    try:
        return float(str(x).replace(",", "."))
    except ValueError:
        return None


def prix(x, cles):
    """Prix croissants avec la durée. Tout à zéro sans être gratuit : la ville n'a pas rempli la colonne."""
    p = sorted((m, round(v * 100)) for k, m in cles.items() if (v := nb(x.get(k))) is not None and v >= 0)
    ok = [(m, c) for i, (m, c) in enumerate(p) if all(c >= q[1] for q in p[:i])]
    return [list(q) for q in ok] if any(c for _, c in ok) else 0


def norm(s):
    s = "".join(c for c in unicodedata.normalize("NFD", (s or "").upper()) if unicodedata.category(c) != "Mn")
    s = re.sub(r"\bST\b", "SAINT", re.sub(r"\bII\b", "2", re.sub(r"[^A-Z0-9]+", " ", s)))
    return [m for m in s.split() if m not in ("PARKING", "DU", "DE", "DES", "LE", "LA", "LES", "COTE", "PUBLIC", "INT")]


def proche(nom, lot, cle):
    """Parking de `lot` qui a le nom le plus proche ; None si aucun ne correspond vraiment."""
    a, best = set(norm(nom)), (0, None)
    for x in lot:
        b = set(norm(x[cle]))
        s = len(a & b) / max(1, len(a | b)) if {m for m in a if m.isdigit()} == {m for m in b if m.isdigit()} else 0
        if s > best[0]:
            best = (s, x)
    return best[1] if best[0] >= .5 else None


def nom_propre(s):
    s = re.sub(r"^(parking|parc de stationnement)\s+(du |de la |de |des )?(?=\S)", "", re.sub(r"\s+", " ", s or "").strip(), flags=re.I)
    if s.isupper() and len(s) > 4:
        s = re.sub(r"[^\W\d]+(?:'[^\W\d]+)?", lambda m: m[0].capitalize(), s)
    return s[:1].upper() + s[1:]


def nantes():
    tarifs = js(NANTES.format("244400404_parkings-publics-parcs-relais-nantes-metropole-tarification-horaire"))
    direct = js(NANTES.format("244400404_parkings-publics-nantes-disponibilites"))
    for x in js(NANTES.format("244400404_parkings-publics-nantes")):
        if "cars" in x["nom_complet"]:
            continue
        la, lo = x["location"]["lat"], x["location"]["lon"]
        t = proche(x["nom_complet"], tarifs, "nom_parking")
        p = t and prix(t, {"30min": 30, "1h": 60, "1h30": 90, "2h": 120, "2h30": 150, "3h": 180, "11h": 660})
        if p and nb(t.get("nuit_3h_et")) is not None:  # 24 h : la journée de 11 h, plus le forfait de nuit
            p.append([1440, p[-1][1] + round(nb(t["nuit_3h_et"]) * 100)])
        d = min(direct, key=lambda d: km(la, lo, d["location"]["lat"], d["location"]["lon"])) if direct else None
        d = proche(x["nom_complet"], direct, "grp_nom") or (d if d and km(la, lo, d["location"]["lat"], d["location"]["lon"]) < .06 else None)
        yield x["nom_complet"], la, lo, x["capacite_voiture"], p, d and d["grp_identifiant"], 0


def rennes():
    for x in js("https://data.rennesmetropole.fr" + API.format("export-api-parking-citedia")):
        yield x["key"].replace("-", " "), x["geo"]["lat"], x["geo"]["lon"], x["max"], \
            prix(x, {"tarif_30": 30, "tarif_1h": 60, "tarif_1h30": 90, "tarif_2h": 120, "tarif_3h": 180, "tarif_4h": 240}), x["key"], 0


def bordeaux():
    # la métropole publie un nouveau jeu de tarifs par an : parkings-tarifs-2026-fevrier, puis le suivant
    jeux = js("https://datahub.bordeaux-metropole.fr/api/explore/v2.1/catalog/datasets?limit=50&select=dataset_id&where=dataset_id%20like%20%22parkings-tarifs*%22")["results"]
    t = {x["ident_parking"]: x for x in js(BORDEAUX.format(max(j["dataset_id"] for j in jeux)))}
    for x in js(BORDEAUX.format("st_park_p")):
        if not x["geo_point_2d"] or x["etat"] == "FERME":
            continue
        y = t.get(x["ident"], {})
        p = prix(y, {f"exemple_tarif_horaire_{h}h": h * 60 for h in (1, 2, 3, 4, 10, 24)})
        pr = "RELAIS" in (y.get("type_de_tarif") or x["ta_type"] or "")
        yield x["nom"], x["geo_point_2d"]["lat"], x["geo_point_2d"]["lon"], x["np_total"] or x["total"], p, x["ident"], int(pr)


def schema(url, cle=lambda x: ""):
    """Fichiers au format national « lieux de stationnement »."""
    for x in tableau(url):
        la, lo = nb(x.get("ylat")), nb(x.get("xlong"))
        if la and lo and "abonn" not in (x.get("type_usagers") or "") and x.get("nom"):
            libre = (x.get("gratuit") or "").strip().upper() in ("1", "T", "TRUE", "VRAI", "OUI")
            yield x["nom"], la, lo, nb(x.get("nb_places")), prix(x, DUREES) or ([[1440, 0]] if libre else 0), cle(x), int("P+R" in x["nom"].upper() or "RELAIS" in x["nom"].upper())


def angers():
    direct = js("https://data.angers.fr" + API.format("parking-angers"))
    yield from schema(csv_de("5e7eccbe514104d031fbf416"), lambda x: (proche(x["nom"], direct, "nom") or {}).get("nom", ""))


def marseille():
    for x in js("https://data.ampmetropole.fr" + API.format("disponibilites-des-places-de-parkings")):
        if x["latitude"]:
            yield x["nom"], x["latitude"], x["longitude"], x["voitureplacescapacite"], 0, x["nom"] if x["tempsreel"] == "True" else "", int("R" in (x["typeparking"] or "").split())


def strasbourg():
    for x in js("https://data.strasbourg.eu" + API.format("occupation-parkings-temps-reel")):
        yield x["nom_parking"], x["position"]["lat"], x["position"]["lon"], x["total"], 0, x["idsurfs"], int(x["parking_relais"] == "oui")


def indigo():
    for x in js("https://www.data.gouv.fr/api/1/datasets/r/c87a5804-ed47-4ffb-8d96-9ce3b559e699")["places"]:
        la, lo = x["indicativePointLocation"]["coordinates"]
        yield x["name"][0]["string"], la, lo, (x.get("characteristics") or {}).get("spacesTotal"), 0, "", 0


LO, ODBL, GOUV = "Licence Ouverte", "ODbL", "https://www.data.gouv.fr/datasets/"
SOURCES = [  # nom affiché, page, licence, lecture. Les villes d'abord : leurs parkings passent avant les doublons Indigo.
    ("Nantes Métropole", "https://data.nantesmetropole.fr/explore/dataset/244400404_parkings-publics-parcs-relais-nantes-metropole-tarification-horaire/", LO, nantes),
    ("Rennes (Citédia)", "https://data.rennesmetropole.fr/explore/dataset/export-api-parking-citedia/", ODBL, rennes),
    ("Bordeaux Métropole", "https://datahub.bordeaux-metropole.fr/explore/dataset/st_park_p/", LO, bordeaux),
    ("Toulouse Métropole", GOUV + "60596959a01ced23767ce5a3", LO, lambda: schema(csv_de("60596959a01ced23767ce5a3"))),
    ("La Rochelle", GOUV + "6088a6981f75adef6b9bacd1", LO, lambda: schema(csv_de("6088a6981f75adef6b9bacd1"))),
    ("Angers Loire Métropole", GOUV + "5e7eccbe514104d031fbf416", ODBL, angers),
    ("Paris (Saemes)", GOUV + "67ae08f94acdf77e659ca077", LO, lambda: schema(csv_de("67ae08f94acdf77e659ca077"))),
    ("Métropole de Lyon", GOUV + "66a17a1773cf77f5339e2653", LO, lambda: schema(csv_de("66a17a1773cf77f5339e2653", "Parking_Metropole"))),
    ("Métropole Aix-Marseille-Provence", "https://data.ampmetropole.fr/explore/dataset/disponibilites-des-places-de-parkings/", LO, marseille),
    ("Strasbourg", "https://data.strasbourg.eu/explore/dataset/occupation-parkings-temps-reel/", LO, strasbourg),
    ("Montpellier", GOUV + "5f3f9612a0ca851af8d8aef0", ODBL, lambda: schema(csv_de("5f3f9612a0ca851af8d8aef0"))),
    ("Mont-Saint-Michel", GOUV + "69a15e9cb52078b9d3fcdc33", LO, lambda: schema(csv_de("69a15e9cb52078b9d3fcdc33"))),
    ("Indigo", GOUV + "indigo-open-data-parkings", ODBL, indigo),
]


def km(a, b, c, d):
    return math.hypot(c - a, (d - b) * math.cos(math.radians(a))) * 111.2


def precedents(f):
    """Parkings du fichier actuel, par source : gardés si un portail est en panne ou répond à moitié."""
    v = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {"src": [], "p": []}
    return {s[0]: [[*p[:5], p[6], p[7]] for p in v["p"] if p[5] == i] for i, s in enumerate(v["src"])}


def main():
    f = HERE / "webapp" / "data" / "parkings.json"
    src, out, avant = [], [], precedents(f)
    for nom, page, lic, lire in SOURCES:
        vieux = avant.get(nom, [])
        try:
            lot = list(lire())
            # Indigo compte aussi les doublons des villes, retirés plus bas : sa réponse brute est toujours plus longue
            if len(lot) < .6 * len(vieux) or sum(bool(p[4]) for p in lot) < .6 * sum(bool(p[4]) for p in vieux):
                raise ValueError(f"réponse incomplète, {len(lot)} parkings au lieu de {len(vieux)}")
        except Exception as e:  # un portail en panne ne doit pas bloquer les autres
            print(f"ATTENTION {nom} : {e}. " + (f"Les {len(vieux)} parkings précédents sont gardés." if vieux else "Aucun parking."))
            if not vieux:
                continue
            lot = vieux
        n = len(out)
        for p in lot:
            if not any(km(p[1], p[2], q[1], q[2]) < (.12 if nom == "Indigo" else .02) for q in out):
                out.append([nom_propre(p[0]), round(p[1], 5), round(p[2], 5), max(0, int(p[3] or 0)), p[4] or 0, len(src), p[5] or "", p[6]])
        k = sum(bool(p[4]) for p in out[n:])
        src.append([nom, page, lic, int(k > 0)])
        print(f"{nom} : {len(out) - n} parkings, {k} avec prix, {sum(bool(p[6]) for p in out[n:])} suivis en direct")
    f.write_text(json.dumps({"maj": time.strftime("%Y-%m-%d"), "src": src, "p": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"parkings.json : {len(out)} parkings, {f.stat().st_size // 1024} Ko")


if __name__ == "__main__":
    main()
