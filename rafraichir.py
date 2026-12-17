"""Rafraîchit toutes les données de la webapp, sans jamais remplacer de bonnes données par de mauvaises.

Usage :
    python rafraichir.py                     # tout
    python rafraichir.py trains parkings     # seulement ces données

Pour chaque donnée : on garde une copie de l'ancien fichier, on lance le script, on contrôle le résultat.
Si le script échoue ou si le résultat est suspect, l'ancien fichier est remis en place et les autres données continuent.
Lancé chaque lundi par .github/workflows/donnees.yml. Écrit un résumé, et finit en erreur si une donnée n'a pas pu être mise à jour.

Non rafraîchis ici, car ils changent rarement : itineraires.json (deux heures de calcul), climat.json, photos.json,
et les prix notés à la main dans build_webapp.py (PEAGES, FORFAITS), à revoir après chaque 1er février.
"""
import datetime as dt
import json
import os
import statistics
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE / "webapp" / "data"


class Suspect(Exception):
    """Résultat à ne pas publier."""


def exige(ok, pourquoi):
    if not ok:
        raise Suspect(pourquoi)


def assez(avant, apres, quoi, seuil=.85):
    exige(apres >= seuil * avant, f"{apres} {quoi} au lieu de {avant}")


# --- contrôles : reçoivent l'ancien et le nouveau contenu, renvoient une phrase de résumé ---
def trains(a, b):
    date = dt.datetime.strptime(b["meta"]["date"], "%Y%m%d").date()
    exige(date >= dt.date.today(), f"horaires du passé ({date:%d/%m/%Y})")
    paires = [{(x, y): m for x, v in t["train"].items() for y, m in v.items()} for t in (a, b)]
    assez(len(a["train"]), len(b["train"]), "villes de départ", .95)
    assez(len(paires[0]), len(paires[1]), "trajets", .9)
    r = statistics.median(paires[1][k] / paires[0][k] for k in paires[0].keys() & paires[1].keys())
    exige(.85 < r < 1.2, f"durées médianes multipliées par {r:.2f}")
    exige(90 < b["train"]["Paris"].get("Lyon", 0) < 180, "Paris-Lyon invraisemblable")
    return f"horaires du samedi {date:%d/%m/%Y}, {len(paires[1])} trajets"


def bornes(a, b):
    assez(len(a["bornes"]), len(b["bornes"]), "stations de recharge")
    return f"{len(b['bornes'])} stations de recharge rapide (avant : {len(a['bornes'])})"


def parkings(a, b):
    prix = [sum(bool(p[4]) for p in x["p"]) for x in (a, b)]
    assez(len(a["p"]), len(b["p"]), "parkings")
    assez(prix[0], prix[1], "parkings avec prix")
    return f"{len(b['p'])} parkings, dont {prix[1]} avec leurs prix"


def carburants(a, b):
    assez(len(a["stations"]), len(b["stations"]), "stations-service")
    m = statistics.median(s[5][0] for s in b["stations"] if s[5][0])
    exige(.8 < m < 3.2, f"gazole à {m:.3f} €")
    return f"{len(b['stations'])} stations-service, gazole médian {m:.3f} €".replace(".", ",")


def pays(a, b):
    assez(len(a["p"]), len(b["p"]), "pays", 1)
    exige(b["date"] >= a["date"], f"relevé plus ancien ({b['date']})")
    exige(.8 < b["chf"] < 1.4, f"franc suisse à {b['chf']} €")
    return f"prix moyens du {dt.date.fromisoformat(b['date']):%d/%m/%Y} dans {len(b['p'])} pays"


def peages(a, b):
    assez(len(a["g"]), len(b["g"]), "gares", .95)
    prix = [{(t["s"], x["g"][int(i)][0], x["g"][int(j)][0]): v for t in x["t"] for i, y in t["p"].items() for j, v in y.items()} for x in (a, b)]
    for soc in {k[0] for k in prix[0]}:
        assez(*(sum(k[0] == soc for k in p) for p in prix), f"prix {soc}", .95)
    h = statistics.median(prix[1][k] / prix[0][k] for k in prix[0].keys() & prix[1].keys() if prix[0][k])
    exige(.95 < h < 1.12, f"prix médian multiplié par {h:.2f}")
    return f"{len(prix[1])} prix sur {len(b['g'])} gares, évolution médiane {h - 1:+.1%}".replace(".", ",")


def webapp(a, b):
    assez(len(a["r"]), len(b["r"]), "itinéraires", .99)
    tot = [sum(p[1] for x in d["r"].values() if len(x) > 5 for p in x[5]) for d in (a, b)]
    exige(.9 < tot[1] / tot[0] < 1.12, f"total des péages multiplié par {tot[1] / tot[0]:.2f}")
    d = json.loads((DATA / "donnees.json").read_text(encoding="utf-8"))
    exige(len(d.get("train", {})) > 40 and len(d.get("climat", {})) > 45 and len(d.get("photos", {})) > 45, "donnees.json incomplet")
    return f"{len(b['r'])} itinéraires prêts"


ETAPES = {  # nom : script, fichier produit, contrôle, durée maximale en minutes
    "trains": ("build_train_times.py", HERE / "train_times.json", trains, 40),
    "bornes": ("build_bornes.py", DATA / "bornes.json", bornes, 10),
    "parkings": ("build_parkings.py", DATA / "parkings.json", parkings, 15),
    "carburants": ("build_fuel.py", DATA / "stations.json", carburants, 10),
    "pays": ("build_carburants_pays.py", DATA / "carburants_pays.json", pays, 5),
    "péages": ("build_peages.py", HERE / "peages.json", peages, 15),
}


def lance(nom, script, sortie, controle, minutes, aussi=()):
    """Renvoie (réussi, phrase, avertissements). En cas d'échec, tout est remis comme avant."""
    fichiers = [sortie, *aussi]
    copie = {f: f.read_bytes() for f in fichiers if f.exists()}
    notes = []
    print(f"\n=== {nom}", flush=True)
    try:
        p = subprocess.run([sys.executable, str(HERE / script)], cwd=HERE, capture_output=True, encoding="utf-8", errors="replace",
                           timeout=minutes * 60, env={**os.environ, "PYTHONUTF8": "1"})
        print((p.stdout + p.stderr)[-6000:], flush=True)
        notes = [x.removeprefix("ATTENTION ") for x in p.stdout.splitlines() if x.startswith("ATTENTION ")]
        exige(p.returncode == 0, "le script a échoué : " + ((p.stderr or p.stdout).strip().splitlines() or ["sans message"])[-1][:200])
        return True, controle(json.loads(copie[sortie]), json.loads(sortie.read_bytes())), notes
    except subprocess.TimeoutExpired:
        raison = f"plus de {minutes} minutes"
    except Suspect as e:
        raison = str(e)
    except Exception as e:  # fichier illisible ou incomplet
        raison = f"{type(e).__name__} : {e}"
    for f, b in copie.items():
        f.write_bytes(b)
    return False, f"{raison}. Données précédentes gardées.", notes


def main():
    voulu = sys.argv[1:] or list(ETAPES)
    if inconnu := set(voulu) - set(ETAPES):
        raise SystemExit(f"Inconnu : {', '.join(inconnu)}. Choix possibles : {', '.join(ETAPES)}")
    bilan = [(n, *lance(n, *ETAPES[n])) for n in voulu]
    autres = [DATA / "donnees.json", DATA / "peages.json", *sorted((DATA / "routes").glob("*.json"))]
    bilan.append(("webapp", *lance("webapp", "build_webapp.py", DATA / "routes.json", webapp, 15, autres)))

    texte = [f"## Données du {dt.date.today():%d/%m/%Y}", "", "| Donnée | Résultat | Détail |", "|---|---|---|"]
    for nom, ok, phrase, notes in bilan:
        texte.append(f"| {nom} | {'à jour' if ok else 'ÉCHEC'} | {' '.join([phrase, *notes]).replace('|', '/')} |")
    print("\n" + "\n".join(texte))
    if f := os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(f, "a", encoding="utf-8") as s:
            s.write("\n".join(texte) + "\n")
    if not bilan[-1][1]:
        raise SystemExit(2)  # la webapp n'a pas pu être préparée : ne rien publier
    raise SystemExit(0 if all(x[1] for x in bilan) else 1)


if __name__ == "__main__":
    main()
