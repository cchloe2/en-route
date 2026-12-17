"""Temps de trajet réels en train entre les villes du générateur, à partir des horaires SNCF ouverts (GTFS).

Usage :
    python build_train_times.py                      # télécharge les horaires et calcule pour le prochain samedi
    python build_train_times.py --gtfs sncf.zip      # utilise un fichier GTFS déjà téléchargé
    python build_train_times.py --date 20270116 --debut 06:00 --fin 14:00

Sortie : train_times.json  {"meta": {...}, "train": {"Nantes": {"Paris": 128, ...}, ...}}  (minutes)
Une destination absente = aucun trajet trouvé au départ de la plage horaire choisie.

Aux horaires SNCF s'ajoutent ceux des trains internationaux (Eurostar, Renfe, Trenitalia France) pour les villes de
villes_voisines.json. Si l'un d'eux manque, le calcul continue sans lui.

Méthode : algorithme CSA (Connection Scan Algorithm). Pour chaque ville de départ et chaque
heure de départ réelle dans la plage, on calcule l'arrivée la plus tôt dans chaque ville, puis on
garde la durée la plus courte. Correspondance minimale : 10 min dans une même gare, 50 min entre
deux gares parisiennes, 25 min entre deux gares d'une autre ville. Les gares quasi superposées
(ex. Saint-Gervais, déclarée deux fois par la SNCF) sont fusionnées.

Python 3.9+, bibliothèque standard uniquement.
"""
import argparse
import bisect
import csv
import datetime as dt
import io
import json
import math
import sys
import time
import unicodedata
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

GTFS_URLS = [
    "https://eu.ftp.opendatasoft.com/sncf/plandata/Export_OpenData_SNCF_GTFS_NewTripId.zip",
    "https://eu.ftp.opendatasoft.com/sncf/plandata/export-opendata-sncf-gtfs.zip",  # secours : figé au 29/12/2025
]
INTERNATIONAL = {  # jeux de données de transport.data.gouv.fr (Licence ODbL)
    "Eurostar": "https://www.data.gouv.fr/api/1/datasets/r/bfd97acd-63f3-4ea4-bfe8-70e4c7fd8d13",
    "Renfe": "https://www.data.gouv.fr/api/1/datasets/r/eae0fa46-087a-4018-ada9-d8add124e635",
    "Trenitalia": "https://www.data.gouv.fr/api/1/datasets/r/bdecea2c-ebc9-4f22-812d-927e4a2e4bad",
}
NEAR_M = 700                  # une gare d'un autre transporteur à moins de 700 m d'une gare SNCF est la même gare
MIN_CHANGE = 10 * 60          # correspondance dans la même gare
WALK_PARIS = 50 * 60          # changement de gare à Paris
WALK_OTHER = 25 * 60          # changement de gare ailleurs
RADIUS_KM = 5                 # gares rattachées à une ville : à moins de 5 km du centre...
RADIUS_NAMED_KM = 25          # ... ou dont le nom commence par le nom de la ville (ex. « Avignon TGV »)
MERGE_M = 150                 # gares à moins de 150 m l'une de l'autre : une seule et même gare
EXCLUDED = {"Lyon Saint-Exupéry TGV", "Lyon-St-Exupéry-TGV"}  # gares hors de la ville (aéroport) : correspondance possible, pas une arrivée
MAX_TRIP_H = 12               # on n'explore pas au-delà de 12 h de voyage

HERE = Path(__file__).resolve().parent


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return "".join(ch if ch.isalnum() else " " for ch in s).split()


def hav(la1, lo1, la2, lo2):
    r = math.pi / 180
    x = math.sin((la2 - la1) * r / 2) ** 2 + math.cos(la1 * r) * math.cos(la2 * r) * math.sin((lo2 - lo1) * r / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(x))


def secs(t):
    h, m, s = t.strip().split(":")
    return int(h) * 3600 + int(m) * 60 + int(s)


def hhmm(t):
    h, m = t.split(":")
    return int(h) * 3600 + int(m) * 60


def load_gtfs(path_or_none):
    if path_or_none:
        data = Path(path_or_none).read_bytes()
    else:
        data, err = None, None
        for url in GTFS_URLS:
            try:
                print(f"Téléchargement de {url} …")
                with urllib.request.urlopen(url, timeout=120) as r:
                    data = r.read()
                break
            except Exception as e:  # on essaie l'adresse suivante
                err = e
        if data is None:
            sys.exit(f"Impossible de télécharger le GTFS SNCF ({err}). Télécharge-le depuis "
                     "transport.data.gouv.fr (jeu « Réseau SNCF TGV, Intercités et TER ») et relance avec --gtfs fichier.zip")
    return zipfile.ZipFile(io.BytesIO(data))


def rows(z, name):
    """Lignes d'un fichier du GTFS ; les espaces de remplissage (Renfe) sont retirés."""
    with z.open(name) as f:
        for r in csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig")):
            yield {(k or "").strip(): v.strip() if isinstance(v, str) else v for k, v in r.items()}


def read(z, name):
    return list(rows(z, name)) if name in z.namelist() else []


def load_extra():
    """Horaires internationaux : {nom: zip}. Un jeu injoignable est signalé et ignoré."""
    out = {}
    for nom, url in INTERNATIONAL.items():
        try:
            q = urllib.request.Request(url, headers={"User-Agent": "travel-page-builder/1.0"})
            with urllib.request.urlopen(q, timeout=90) as r:
                out[nom] = zipfile.ZipFile(io.BytesIO(r.read()))
        except Exception as e:
            print(f"ATTENTION horaires {nom} indisponibles ({type(e).__name__}).")
    return out


def active_services(z, date):
    """service_id circulant à la date AAAAMMJJ (calendar.txt + calendar_dates.txt)."""
    day = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")[
        dt.datetime.strptime(date, "%Y%m%d").weekday()]  # indépendant de la langue du système
    active = set()
    for r in read(z, "calendar.txt"):
        if r["start_date"] <= date <= r["end_date"] and r.get(day) == "1":
            active.add(r["service_id"])
    for r in read(z, "calendar_dates.txt"):
        if r["date"] == date:
            (active.add if r["exception_type"] == "1" else active.discard)(r["service_id"])
    return active


def feed_dates(z):
    ds = [r["date"] for r in read(z, "calendar_dates.txt")]
    ds += [d for r in read(z, "calendar.txt") for d in (r["start_date"], r["end_date"])]
    return min(ds), max(ds)


def next_saturday(lo, hi):
    d = max(dt.date.today(), dt.datetime.strptime(lo, "%Y%m%d").date())
    d += dt.timedelta(days=(5 - d.weekday()) % 7)
    if d > dt.datetime.strptime(hi, "%Y%m%d").date():
        sys.exit("Aucun samedi dans la période couverte par le fichier GTFS : précise --date.")
    return d.strftime("%Y%m%d")


def merge_areas(areas):
    """Associe à chaque gare l'identifiant commun aux gares situées à moins de MERGE_M mètres."""
    root = {sid: sid for sid in areas}

    def find(s):
        while root[s] != s:
            s = root[s]
        return s

    by_lat = sorted(areas, key=lambda s: areas[s][1])
    dlat = MERGE_M / 111000     # écart de latitude maximal, en degrés
    for i, s in enumerate(by_lat):
        _, la, lo = areas[s]
        for s2 in by_lat[i + 1:]:
            _, la2, lo2 = areas[s2]
            if la2 - la > dlat:
                break
            if hav(la, lo, la2, lo2) * 1000 <= MERGE_M:
                a, b = sorted((find(s), find(s2)))
                root[b] = a
    return {s: find(s) for s in areas}


def match_stations(z, cities, extra=None):
    """Rattache chaque gare (stop_area) à au plus une ville. Les gares des autres transporteurs portent leur nom en préfixe."""
    parent = {}
    areas = {}
    for pre, zz in [("", z), *((n + ":", x) for n, x in (extra or {}).items())]:
        for s in read(zz, "stops.txt"):
            sid, pid = pre + s["stop_id"], s.get("parent_station") or ""
            if pid == s["stop_id"]:
                pid = ""
            parent[sid] = pre + pid if pid else sid
            if not pid:  # gare elle-même (location_type 1) ou arrêt sans parent
                areas[sid] = (s["stop_name"].replace("Estación de tren ", ""), float(s["stop_lat"]), float(s["stop_lon"]))
    canon = merge_areas(areas)
    sncf = [s for s in areas if ":" not in s or s.split(":")[0] not in INTERNATIONAL]
    for s in areas:
        if s.split(":")[0] in INTERNATIONAL:  # rattachée à la gare SNCF la plus proche, sinon à celle d'un autre transporteur
            _, la, lo = areas[s]
            d, o = min(((hav(la, lo, *areas[x][1:]) * 1000, x) for x in sncf if abs(areas[x][1] - la) < .01), default=(1e9, None))
            if d <= NEAR_M:
                canon[s] = canon[o]
            else:
                sncf.append(s)
    parent = {sid: canon.get(p, p) for sid, p in parent.items()}
    excluded = {tuple(norm(n)) for n in EXCLUDED}
    city_of = {}
    for c in cities:
        if c["gare"] == "n":
            continue
        keys = [norm(x) for x in (c["nom"], c.get("alias")) if x]
        best = []
        for sid, (name, la, lo) in areas.items():
            if tuple(norm(name)) in excluded:
                continue
            d = hav(c["lat"], c["lon"], la, lo)
            named = any(norm(name)[: len(key)] == key for key in keys)
            if d <= RADIUS_KM or (named and d <= RADIUS_NAMED_KM):
                best.append((d, sid, name))
        for d, sid, name in best:
            # une gare proche de deux villes va à la plus proche
            if sid not in city_of or d < city_of[sid][1]:
                city_of[sid] = (c["nom"], d, name)
    by_city, names = defaultdict(list), {}
    for sid, (nom, d, name) in sorted(city_of.items(), key=lambda kv: kv[1][1]):  # la plus proche du centre d'abord
        g = canon[sid]
        if g not in names:
            by_city[nom].append(g)
            names[g] = name
        elif name not in names[g].split(" + "):
            names[g] += " + " + name
    return parent, by_city, names


def build_connections(z, date, parent, t_min, t_max, extra=None):
    by_trip = defaultdict(list)
    for pre, zz in [("", z), *((n + ":", x) for n, x in (extra or {}).items())]:
        services = active_services(zz, date)
        if not services:
            if not pre:
                sys.exit(f"Aucun train ne circule le {date} dans ce fichier GTFS.")
            print(f"ATTENTION aucun train {pre[:-1]} le {date}.")
            continue
        trips = {r["trip_id"] for r in read(zz, "trips.txt") if r["service_id"] in services}
        for r in rows(zz, "stop_times.txt"):
            if r["trip_id"] in trips and r["arrival_time"] and r["departure_time"]:
                by_trip[pre + r["trip_id"]].append((int(r["stop_sequence"]), parent.get(pre + r["stop_id"], pre + r["stop_id"]),
                                                    secs(r["arrival_time"]), secs(r["departure_time"])))
    ids, conns = {}, []
    sid = lambda s: ids.setdefault(s, len(ids))
    for k, (trip, st) in enumerate(by_trip.items()):
        st.sort()
        for a, b in zip(st, st[1:]):
            if a[1] == b[1] or b[2] < a[3]:
                continue
            if t_min <= a[3] <= t_max:
                conns.append((a[3], b[2], sid(a[1]), sid(b[1]), k))
    conns.sort()
    return conns, ids, len(by_trip)


def csa(conns, deps, n_stops, origin, t0, walks, stop_city, horizon):
    INF = 1 << 40
    ready = [INF] * n_stops     # heure à laquelle on peut monter dans un train à cette gare
    arr = {}                    # ville -> arrivée la plus tôt
    for s in origin:
        ready[s] = t0
    on_trip = set()
    for i in range(bisect.bisect_left(deps, t0), len(conns)):
        dep, at, a, b, trip = conns[i]
        if dep > horizon:
            break
        if trip in on_trip or ready[a] <= dep:
            on_trip.add(trip)
            nr = at + MIN_CHANGE
            if nr < ready[b]:
                ready[b] = nr
                c = stop_city.get(b)
                if c is not None:
                    if at < arr.get(c, INF):
                        arr[c] = at
                    for s2, w in walks.get(b, ()):
                        if at + w < ready[s2]:
                            ready[s2] = at + w
    return arr


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--gtfs", help="fichier GTFS .zip déjà téléchargé")
    ap.add_argument("--villes", default=str(HERE / "villes.json"))
    ap.add_argument("--date", help="AAAAMMJJ (par défaut : prochain samedi couvert par le fichier)")
    ap.add_argument("--debut", default="06:00", help="première heure de départ prise en compte")
    ap.add_argument("--fin", default="14:00", help="dernière heure de départ prise en compte")
    ap.add_argument("--sortie", default=str(HERE / "train_times.json"))
    a = ap.parse_args()

    t_start = time.time()
    cities = json.loads(Path(a.villes).read_text(encoding="utf-8"))
    voisines = HERE / "villes_voisines.json"
    if voisines.exists() and a.villes == str(HERE / "villes.json"):
        cities += json.loads(voisines.read_text(encoding="utf-8"))
    z, extra = load_gtfs(a.gtfs), load_extra()
    lo, hi = feed_dates(z)
    date = a.date or next_saturday(lo, hi)
    w0, w1 = hhmm(a.debut), hhmm(a.fin)
    print(f"GTFS couvrant du {lo} au {hi} ; calcul pour le {date}, départs entre {a.debut} et {a.fin}")

    parent, by_city, names = match_stations(z, cities, extra)
    missing = [c["nom"] for c in cities if c["gare"] != "n" and not by_city.get(c["nom"])]
    for nom, sids in sorted(by_city.items()):
        print(f"  {nom:<22} {', '.join(sorted(names[s] for s in sids))}")
    if missing:
        print("  Aucune gare trouvée pour :", ", ".join(missing), "(la page gardera l'estimation)")

    conns, ids, n_trips = build_connections(z, date, parent, w0, w1 + MAX_TRIP_H * 3600, extra)
    print(f"{n_trips} trains, {len(conns)} tronçons")
    deps = [c[0] for c in conns]
    stop_city, city_stops = {}, defaultdict(list)
    for nom, sids in by_city.items():
        for s in sids:
            if s in ids:
                stop_city[ids[s]] = nom
                city_stops[nom].append(ids[s])
    walks = {}
    for nom, ss in city_stops.items():
        w = WALK_PARIS if nom == "Paris" else WALK_OTHER
        for s in ss:
            walks[s] = [(s2, w) for s2 in ss if s2 != s]

    out = {}
    for k, (nom, origin) in enumerate(sorted(city_stops.items()), 1):
        oset = set(origin)
        starts = sorted({c[0] for c in conns if c[2] in oset and w0 <= c[0] <= w1})
        best = {}
        for t0 in starts:
            for c, at in csa(conns, deps, len(ids), origin, t0, walks, stop_city, t0 + MAX_TRIP_H * 3600).items():
                if c != nom:
                    d = (at - t0) // 60
                    if d < best.get(c, 1 << 30):
                        best[c] = d
        out[nom] = dict(sorted(best.items()))
        print(f"[{k}/{len(city_stops)}] {nom} : {len(starts)} départs, {len(best)} villes atteintes")

    res = {
        "meta": {"source": "SNCF Voyageurs" + "".join(", " + n for n in extra) + ", horaires GTFS (transport.data.gouv.fr)", "date": date,
                 "plage": f"{a.debut}-{a.fin}", "gtfs_du": lo, "gtfs_au": hi,
                 "unite": "minutes, trajet le plus rapide au départ de la plage horaire"},
        "train": out,
    }
    Path(a.sortie).write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Écrit {a.sortie} en {time.time() - t_start:.0f} s")


if __name__ == "__main__":
    main()
