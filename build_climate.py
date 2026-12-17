"""Normales climatiques réelles par ville et par mois, à partir de l'historique Open-Meteo.

Usage :
    python build_climate.py                  # 2015-2024 par défaut
    python build_climate.py --debut 2016 --fin 2025

Sortie : climat.json  {"meta": {...}, "climat": {"Nantes": {"tmax": [12 valeurs], "pluie": [12 valeurs]}, ...}}
  tmax  = moyenne des températures maximales quotidiennes du mois (°C)
  pluie = nombre moyen de jours du mois avec au moins 1 mm de précipitations

Open-Meteo est gratuit pour un usage non commercial, sans clé d'API (open-meteo.com).
Python 3.9+, bibliothèque standard uniquement.
"""
import argparse
import json
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

API = "https://archive-api.open-meteo.com/v1/archive"
HERE = Path(__file__).resolve().parent


def fetch(lat, lon, y0, y1):
    q = urllib.parse.urlencode({
        "latitude": lat, "longitude": lon, "start_date": f"{y0}-01-01", "end_date": f"{y1}-12-31",
        "daily": "temperature_2m_max,precipitation_sum", "timezone": "Europe/Paris",
    })
    for attempt in range(4):
        try:
            with urllib.request.urlopen(f"{API}?{q}", timeout=60) as r:
                return json.load(r)
        except Exception as e:
            if attempt == 3:
                raise
            print(f"    nouvel essai dans {10 * (attempt + 1)} s ({e})")
            time.sleep(10 * (attempt + 1))


def monthly_normals(daily):
    """Moyenne des Tmax par mois et nombre moyen de jours de pluie (>= 1 mm) par mois."""
    tsum, tn = [0.0] * 12, [0] * 12
    rain = defaultdict(int)          # (année, mois) -> jours de pluie
    months = set()
    for day, tx, pr in zip(daily["time"], daily["temperature_2m_max"], daily["precipitation_sum"]):
        y, m = int(day[:4]), int(day[5:7]) - 1
        if tx is not None:
            tsum[m] += tx
            tn[m] += 1
        if pr is not None:
            months.add((y, m))
            if pr >= 1:
                rain[(y, m)] += 1
    nb_years = [sum(1 for (y, mm) in months if mm == m) for m in range(12)]
    tmax = [round(tsum[m] / tn[m], 1) if tn[m] else None for m in range(12)]
    pluie = [round(sum(v for (y, mm), v in rain.items() if mm == m) / nb_years[m], 1) if nb_years[m] else None
             for m in range(12)]
    return tmax, pluie


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--villes", default=str(HERE / "villes.json"))
    ap.add_argument("--debut", type=int, default=2015)
    ap.add_argument("--fin", type=int, default=2024)
    ap.add_argument("--sortie", default=str(HERE / "climat.json"))
    ap.add_argument("--pause", type=float, default=1.5, help="secondes entre deux appels (politesse envers l'API)")
    ap.add_argument("--completer", action="store_true", help="ne calcule que les villes absentes du fichier")
    a = ap.parse_args()

    cities = json.loads(Path(a.villes).read_text(encoding="utf-8"))
    voisines = HERE / "villes_voisines.json"
    if voisines.exists() and a.villes == str(HERE / "villes.json"):
        cities += json.loads(voisines.read_text(encoding="utf-8"))
    out = {}
    if a.completer:  # garde les villes déjà calculées
        out = json.loads(Path(a.sortie).read_text(encoding="utf-8"))["climat"]
        cities = [c for c in cities if c["nom"] not in out]
    for k, c in enumerate(cities, 1):
        print(f"[{k}/{len(cities)}] {c['nom']}")
        tmax, pluie = monthly_normals(fetch(c["lat"], c["lon"], a.debut, a.fin)["daily"])
        out[c["nom"]] = {"tmax": tmax, "pluie": pluie}
        time.sleep(a.pause)
    res = {"meta": {"source": "Open-Meteo, archive historique (open-meteo.com)", "periode": f"{a.debut}-{a.fin}"},
           "climat": out}
    Path(a.sortie).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Écrit {a.sortie}")


if __name__ == "__main__":
    main()
