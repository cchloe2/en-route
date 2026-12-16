"""Ouvre la webapp sur ton ordinateur : python lancer.py

Le navigateur refuse les modules JavaScript ouverts par double-clic, d'où ce petit serveur local.
Options : --port 8124, --sans-navigateur. Ctrl+C pour arrêter.
"""
import argparse
import functools
import http.server
import webbrowser
from pathlib import Path


class Page(http.server.SimpleHTTPRequestHandler):
    # Windows déclare parfois .js en « text/plain » : on impose les bons types
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".css": "text/css",
                      ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8124)
    ap.add_argument("--sans-navigateur", action="store_true")
    a = ap.parse_args()
    h = functools.partial(Page, directory=str(Path(__file__).resolve().parent / "webapp"))
    with http.server.ThreadingHTTPServer(("127.0.0.1", a.port), h) as s:
        url = f"http://localhost:{a.port}/"
        print(f"Webapp ouverte sur {url} (Ctrl+C pour arrêter)")
        if not a.sans_navigateur:
            webbrowser.open(url)
        try:
            s.serve_forever()
        except KeyboardInterrupt:
            print("Arrêtée")
