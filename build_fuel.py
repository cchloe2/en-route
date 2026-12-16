"""Relevé de secours des prix des carburants, livré avec la webapp.

La webapp lit les prix en direct. Ce relevé ne sert que si le service est injoignable au tout premier lancement.
Source : « Prix des carburants en France, flux instantané » (DGCCRF, data.economie.gouv.fr, Licence Ouverte).
Résultat : webapp/data/stations.json.

Bibliothèque standard uniquement (Python 3.9+).
"""
import datetime as dt
import gzip
import json
import statistics
import sys
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
API = ("https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/"
       "prix-des-carburants-en-france-flux-instantane-v2/exports/json")
FUELS = ["gazole", "e10", "sp95", "sp98", "e85", "gplc"]
MAX_DAYS = 30       # un prix plus ancien est ignoré
SERVICES = ["Toilettes publiques", "Restauration", "Bornes électriques"]


def download():
    sel = ["id", "geom", "cp", "pop", "adresse", "ville", "services_service"]
    sel += [f"{f}_{x}" for f in FUELS for x in ("prix", "maj")]
    req = urllib.request.Request(f"{API}?{urllib.parse.urlencode({'select': ','.join(sel), 'limit': -1})}",
                                 headers={"User-Agent": "travel-page-builder/1.0", "Accept-Encoding": "gzip"})
    with urllib.request.urlopen(req, timeout=180) as r:
        raw = r.read()
        return json.loads(gzip.decompress(raw) if r.headers.get("Content-Encoding") == "gzip" else raw)


def clean(s):
    s = " ".join((s or "").replace("\\", " ").split())
    return s.title().replace("'S ", "'s ") if s.isupper() else s


def stations(rows, now):
    out = []
    for r in rows:
        g = r.get("geom")
        if not g or not (41 < g["lat"] < 51.5 and -5.5 < g["lon"] < 10):
            continue
        prices = []
        for f in FUELS:
            p, maj = r[f"{f}_prix"], r[f"{f}_maj"]
            fresh = p and maj and (now - dt.datetime.fromisoformat(maj)).days <= MAX_DAYS
            prices.append(round(p, 3) if fresh and 0.4 < p < 3.5 else 0)
        if not any(prices):
            continue
        sv = " ".join(r.get("services_service") or [])
        # même format que la webapp (live.js) : lat, lon, adresse, ville, autoroute, prix, services
        out.append([round(g["lat"], 5), round(g["lon"], 5), clean(r["adresse"]), clean(r["ville"]),
                    int(r["pop"] == "A"), prices, [int(s in sv) for s in SERVICES]])
    return out


def main():
    now = dt.datetime.now(dt.timezone.utc)
    rows = download()
    sts = stations(rows, now)
    print(f"{len(rows)} stations reçues, {len(sts)} avec un prix de moins de {MAX_DAYS} jours")
    nat = [round(statistics.median(s[5][f] for s in sts if s[5][f]), 3) for f in range(len(FUELS))]
    print("Prix médians en France : " + ", ".join(f"{f} {p} €" for f, p in zip(FUELS, nat)))
    out = HERE / "webapp" / "data" / "stations.json"
    out.write_text(json.dumps({"date": now.isoformat(timespec="seconds"), "stations": sts}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Écrit webapp/data/{out.name}")


if __name__ == "__main__":
    sys.exit(main())
