"""Prépare la liste des bornes de recharge rapides (50 kW et plus) pour la voiture électrique.

Usage :
    python build_bornes.py

Source : fichier national des bornes (IRVE), consolidé par data.gouv.fr et diffusé par ODRÉ, Licence Ouverte.
Écrit webapp/data/bornes.json. À relancer de temps en temps : de nouvelles stations ouvrent chaque mois.
"""
import datetime as dt
import json
import urllib.parse
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent / "webapp" / "data" / "bornes.json"
BASE = "https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/bornes-irve/exports/json"
CHAMPS = ("nom_enseigne,nom_operateur,adresse_station,puissance_nominale,nbre_pdc,id_station_itinerance,id_pdc_itinerance,"
          "consolidated_longitude,consolidated_latitude,condition_acces,prise_type_combo_ccs")
RESEAUX = {"TESLA SUPERCHARGER": "Tesla Supercharger", "ELECTRA": "Electra", "LIDL": "Lidl", "DRIVECO": "Driveco", "ALLEGO": "Allego", "eborn": "Réseau eborn"}


# Certains exploitants publient des textes mal encodés : on rétablit les accents.
ACCENTS = str.maketrans("čęŕůűďķĶńŌėň¶╔‰", "èêàùûïéèçâéòôÉâ")


def propre(t):
    t = t or ""
    for signe, code in (("√", "mac_roman"), ("Ã", "cp1252")):  # UTF-8 relu dans un autre codage
        if signe in t:
            try:
                t = t.encode(code).decode("utf-8")
            except UnicodeError:
                pass
    return " ".join(t.replace("\\", " ").translate(ACCENTS).split())


def telecharge():
    q = urllib.parse.urlencode({"select": CHAMPS, "where": "puissance_nominale>=50"})
    req = urllib.request.Request(f"{BASE}?{q}", headers={"User-Agent": "travel-page-builder/1.0"})
    with urllib.request.urlopen(req, timeout=180) as r:
        return json.load(r)


def regroupe(lignes):
    """Une ligne par point de charge dans la source : on en fait une ligne par station."""
    stations = {}
    for x in lignes:
        la, lo = x.get("consolidated_latitude"), x.get("consolidated_longitude")
        if not la or not lo or not (41 < la < 51.5 and -5.5 < lo < 10):
            continue
        acces = (x.get("condition_acces") or "").lower()
        if "serv" in acces:  # accès réservé
            continue
        if str(x.get("prise_type_combo_ccs")).lower() not in ("true", "1"):
            continue
        nom = propre(x.get("nom_enseigne") or x.get("nom_operateur") or "Borne rapide").split("|")[0].strip()
        nom = RESEAUX.get(nom, nom)
        kw = min(400, float(x["puissance_nominale"]))  # au-delà, c'est la puissance totale du site
        s = stations.setdefault((round(la, 3), round(lo, 3)), {"la": la, "lo": lo, "noms": {}, "ad": propre(x.get("adresse_station")), "kw": 0, "pdc": set()})
        s["noms"][nom] = s["noms"].get(nom, 0) + 1
        s["kw"] = max(s["kw"], kw)
        s["pdc"].add(x.get("id_pdc_itinerance") or len(s["pdc"]))
    return [[round(s["la"], 5), round(s["lo"], 5), max(s["noms"], key=s["noms"].get)[:40], s["ad"].removesuffix(" France")[:70], round(s["kw"]), len(s["pdc"])]
            for s in stations.values()]


if __name__ == "__main__":
    lignes = telecharge()
    if len(lignes) < 10000:
        raise SystemExit(f"Réponse incomplète ({len(lignes)} points) : fichier précédent conservé.")
    b = regroupe(lignes)
    OUT.write_text(json.dumps({"date": dt.date.today().isoformat(), "bornes": b}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(b)} stations de recharge rapide, {OUT.stat().st_size // 1024} Ko")
