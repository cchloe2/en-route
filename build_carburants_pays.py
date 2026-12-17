"""Prix moyens des carburants dans les pays voisins, taxes comprises, et cours du franc suisse.

Usage :
    python build_carburants_pays.py

Sources : Bulletin pétrolier hebdomadaire de la Commission européenne (fichier Excel, lu avec la bibliothèque standard)
et cours de la Banque centrale européenne (frankfurter.dev). La Suisse, Andorre et le Royaume-Uni n'y figurent pas.
Écrit webapp/data/carburants_pays.json : {"date": "2026-12-14", "chf": 1.07, "p": {"BE": [gazole, sans-plomb 95, GPL]}} en €/L, 0 si inconnu.
"""
import io
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

PAGE = "https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en"
SECOURS = "/document/download/264c2d0f-f161-4ea3-a777-78faae59bea0_en"
CHANGE = "https://api.frankfurter.dev/v1/latest?base=CHF&symbols=EUR"
PAYS = {"France": "FR", "Belgium": "BE", "Luxembourg": "LU", "Netherlands": "NL", "Germany": "DE", "Italy": "IT", "Spain": "ES", "Portugal": "PT", "Austria": "AT"}
OUT = Path(__file__).resolve().parent / "webapp" / "data" / "carburants_pays.json"
N = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def lire(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "travel-page-builder/1.0"}), timeout=60) as r:
        return r.read()


def lignes(xlsx):
    z = zipfile.ZipFile(io.BytesIO(xlsx))
    textes = ["".join(t.text or "" for t in s.iter(N + "t")) for s in ET.fromstring(z.read("xl/sharedStrings.xml"))]
    for r in ET.fromstring(z.read("xl/worksheets/sheet1.xml")).iter(N + "row"):
        out = {}
        for c in r:
            v = c.find(N + "v")
            if v is not None:
                out[re.match(r"[A-Z]+", c.get("r"))[0]] = textes[int(v.text)] if c.get("t") == "s" else v.text
        yield out


def main():
    page = lire(PAGE).decode("utf-8", "replace")
    m = re.search(r'href="(/document/download/[^"?]+)\?filename=[^"]*with(?:%20|\s)Taxes[^"]*\.xlsx"', page)
    L = list(lignes(lire("https://energy.ec.europa.eu" + (m[1] if m else SECOURS))))
    tete = L[0]
    if "95" not in tete.get("B", "") or "automobile" not in tete.get("C", "").lower() or "GPL" not in tete.get("G", ""):
        raise SystemExit(f"Colonnes inattendues : {tete}")
    date = L[1]["A"][:10]
    if not re.fullmatch(r"\d{4}-\d\d-\d\d", date):
        raise SystemExit(f"Date illisible : {date}")
    prix = {}
    for r in L[2:]:
        cc = PAYS.get(r.get("A", "").strip())
        if cc:
            prix[cc] = [round(float(r.get(k) or 0) / 1000, 3) for k in "CBG"]
            if not all(.8 < v < 3.5 for v in prix[cc][:2]):
                raise SystemExit(f"Prix invraisemblable : {cc} {prix[cc]}")
    if len(prix) < len(PAYS):
        raise SystemExit(f"Pays absents : {set(PAYS.values()) - set(prix)}")
    chf = json.loads(lire(CHANGE))["rates"]["EUR"]
    OUT.write_text(json.dumps({"date": date, "chf": round(chf, 4), "p": prix}, separators=(",", ":")), encoding="utf-8")
    print(f"Prix du {date} dans {len(prix)} pays, 1 CHF = {chf} €")


if __name__ == "__main__":
    main()
