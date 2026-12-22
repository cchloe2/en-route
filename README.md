# En route : compagnon de trajets et planificateur de voyages

Essayer en ligne : https://cchloe2.github.io/en-route/

Une application web sans serveur : des fichiers statiques dans `webapp/`, qui interrogent des services publics ouverts directement depuis le navigateur.

Trois usages, trois entrées :

- **Trouver une idée** : tu donnes ton temps et ton budget, la webapp propose des destinations.
- **Préparer un trajet** : tu sais où tu vas, elle calcule la route et son coût, et garde le trajet avec sa date.
- **Se retrouver entre amis** : vous partez de villes différentes, elle trouve le point de rencontre le plus équitable.

## Lancer la webapp

```
python lancer.py
```

Elle s'ouvre sur http://localhost:8124. Un double-clic sur `index.html` ne suffit pas : le navigateur bloque alors le JavaScript.

À chaque envoi sur la branche `main`, `.github/workflows/pages.yml` met le dossier `webapp/` en ligne sur GitHub Pages. L'installation sur téléphone, la localisation et le mode hors ligne demandent le HTTPS.

## Ce qui est lu en direct, ce qui est préparé

| Donnée | Quand | Source |
|---|---|---|
| Prix des carburants | en direct, gardés 20 min | DGCCRF, data.economie.gouv.fr |
| Météo à 16 jours, heure par heure sur la route | en direct, gardée 1 h | Open-Meteo |
| Recherche de lieux, position, fond de carte en France | en direct | IGN, Géoplateforme |
| Recherche de lieux et fond de carte dans les pays voisins | en direct | Photon (komoot) et OpenStreetMap |
| Hébergements à destination, seulement sur demande | en direct | OpenStreetMap, via Photon (komoot) |
| Itinéraire vers un pays voisin | en direct, gardé 24 h | OpenStreetMap, moteur Valhalla hébergé par FOSSGIS |
| Jours fériés étrangers | en direct, gardés 30 jours | Nager.Date |
| Prix moyens des carburants par pays, franc suisse | préparés par script | Commission européenne, Banque centrale européenne |
| Itinéraire vers un lieu libre | en direct (péages en 10 s à 1 min) | IGN, BD TOPO |
| Autres routes possibles | en direct, gardées 24 h | OpenStreetMap, moteur Valhalla hébergé par FOSSGIS |
| Vacances scolaires, jours fériés | en direct, gardés 7 jours | Éducation nationale, calendrier.api.gouv.fr |
| Places libres dans les parkings | en direct (Nantes, Rennes, Bordeaux, Angers, Strasbourg, Aix-Marseille) | Villes et métropoles |
| Tarifs des péages | préparés par script | VINCI Autoroutes, APRR et AREA |
| Parkings et leurs prix | préparés par script | Villes et métropoles, Saemes, Indigo |
| Bornes de recharge rapide | préparées par script | Fichier national IRVE, via ODRÉ |
| Visites sur place | en direct, gardées 7 jours | Wikipédia |
| Itinéraires entre les 52 villes françaises | préparés par script | IGN, BD TOPO |
| Itinéraires vers les 32 villes voisines | préparés par script | OpenStreetMap, Valhalla |
| Horaires de train, normales météo | préparés par script | SNCF, Eurostar, Renfe, Trenitalia France, Open-Meteo |

## Rafraîchissement automatique

Chaque lundi matin, `.github/workflows/donnees.yml` lance `rafraichir.py` : horaires de train, bornes, parkings, relevé de secours des carburants, prix des carburants dans les pays voisins et péages. Le site est ensuite republié.

- **Une donnée suspecte n'est jamais publiée.** Si un service est en panne ou répond à moitié, l'ancien fichier est gardé et les autres données continuent.
- Dans ce cas, la tâche finit en rouge. Le détail est dans son résumé, onglet « Actions » du dépôt.
- Pour la lancer à la main : onglet « Actions », « Données de la semaine », « Run workflow ». Ou, sur ton ordinateur : `python rafraichir.py`.
- GitHub enregistre les nouvelles données dans le dépôt : fais un `git pull` avant de modifier ta copie.

Restent à la main : les itinéraires entre villes (deux heures de calcul en France, une à deux heures vers les pays voisins), les normales météo, et les prix notés dans `build_webapp.py` (`PEAGES` et `FORFAITS`, à revoir après chaque 1er février).

## Les scripts, un par un

Les scripts ci-dessous préparent les données. Prérequis : Python 3.9 ou plus récent, sans aucune librairie à installer.

## 1. Horaires SNCF réels

```
python build_train_times.py
```

- Télécharge les horaires SNCF ouverts (GTFS, environ 5 Mo), puis ceux d'Eurostar, de Renfe et de Trenitalia France.
- Rattache les gares aux villes de `villes.json` et de `villes_voisines.json`.
- Calcule le trajet le plus rapide entre chaque paire de villes, pour des départs **le prochain samedi entre 6 h et 14 h**.
- Écrit `train_times.json`.
- Compte quelques minutes : c'est normal, Paris à lui seul a des centaines de départs.

Le script affiche les gares retenues pour chaque ville : **vérifie cette liste**. Une gare mal rattachée fausse tous les temps de cette ville.

Options utiles :
- `--date 20270116` : choisir le jour.
- `--debut 17:00 --fin 21:00` : simuler un départ le vendredi soir.
- `--gtfs fichier.zip` : utiliser un fichier déjà téléchargé.

Si le téléchargement échoue, récupère le fichier GTFS du jeu « Réseau SNCF TGV, Intercités et TER » sur transport.data.gouv.fr, puis lance `python build_train_times.py --gtfs fichier.zip`.

## 2. Normales météo réelles

```
python build_climate.py
```

- Interroge l'historique Open-Meteo sur 2015-2024 pour chaque ville.
- Calcule, mois par mois, la température maximale moyenne et le nombre moyen de jours de pluie (au moins 1 mm).
- Écrit `climat.json`.
- `--completer` ne calcule que les villes ajoutées depuis.
- Compte environ 3 minutes (une pause entre deux appels, par politesse envers l'API gratuite).

## 3. Itinéraires routiers réels

```
python build_routes.py
```

- Interroge le calcul d'itinéraire ouvert de l'IGN (Géoplateforme, BD TOPO), gratuit et sans clé.
- Récupère pour chaque paire de villes : distance, durée sans trafic, routes empruntées, portions à péage et tracé.
- Écrit `itineraires.json`.
- **Long la première fois (environ deux heures)** : le service accepte une requête par seconde. Tu peux l'arrêter et le relancer, il reprend où il en était.
- À refaire seulement si tu ajoutes des villes.

### Vers les pays voisins

```
node build_voisins.mjs
```

- L'IGN s'arrête à la frontière : ces trajets sont calculés sur OpenStreetMap, avec les mêmes calculs que la webapp.
- Écrit `itineraires_voisins.json`. Reprend où il en était. Une à deux heures la première fois.
- Demande Node 18 ou plus récent. À relancer avec `--refaire` après les nouveaux péages du 1er février.

## 4. Relevé de secours des carburants

```
python build_fuel.py
```

Les prix sont lus en direct par la webapp. Ce relevé (`webapp/data/stations.json`) ne sert que si le service est injoignable au tout premier lancement. Le rafraîchir de temps en temps suffit.

## 5. Bornes de recharge

```
python build_bornes.py
```

Écrit `webapp/data/bornes.json` : les stations publiques de 50 kW et plus. À refaire tous les un à trois mois.

## 6. Tarifs des péages

```
python build_peages.py
```

- Télécharge les grilles officielles de VINCI Autoroutes (ASF, Cofiroute, Escota) et d'APRR/AREA.
- Place chaque gare sur la carte grâce à l'IGN : 519 gares sur 540. Celles que leur nom ne suffit pas à placer sont dans `A_LA_MAIN`.
- Écrit `peages.json`.
- Les prix augmentent chaque année au 1er février : la tâche hebdomadaire reprend les nouvelles grilles.

`peages.py` retrouve ensuite les gares d'un trajet d'après son tracé. La même logique existe en JavaScript (`webapp/js/tolls.js`) pour les trajets calculés en direct : **changer les deux ensemble**.

## 7. Parkings

```
python build_parkings.py
```

Écrit `webapp/data/parkings.json` : environ 900 parkings, avec leurs prix dans 8 villes. À refaire tous les trois à six mois.

## 8. Pays voisins

```
python build_carburants_pays.py
python build_pays.py
```

- Le premier écrit `webapp/data/carburants_pays.json` : prix moyens de 9 pays et cours du franc suisse. La tâche hebdomadaire s'en charge.
- Le second écrit `webapp/data/pays.json` : contours des pays. À refaire seulement pour ajouter un pays.
- Les règles propres à chaque pays (vignettes, vitesses, zones à faibles émissions, liens officiels) sont dans `webapp/js/pays.js`, à relire une fois par an.

## 9. Préparer les données de la webapp

```
python build_webapp.py
```

À lancer après chaque script ci-dessus. Écrit `webapp/data/`. Chaque fichier est facultatif : sans lui, la webapp garde l'estimation ou interroge l'IGN en direct.

## 10. Comptes (facultatif)

Sans réglage, les trajets enregistrés restent dans le navigateur. Avec un projet [Supabase](https://supabase.com) (gratuit), on peut se connecter avec Google ou par un lien reçu par e-mail, et retrouver ses trajets sur tous ses appareils. Le code (`webapp/js/compte.js`) appelle directement les API de Supabase, sans bibliothèque.

1. Sur supabase.com, créer un projet, région Europe (Paris ou Francfort).
2. SQL Editor : coller `supabase/compte.sql`, puis Run. Le script crée la table `trajets_utilisateurs`, ses règles de sécurité (chacun ne voit que ses trajets) et la fonction « Supprimer mon compte ».
3. Authentication, URL Configuration : Site URL `https://cchloe2.github.io/en-route/`, et dans Redirect URLs cette adresse plus `http://localhost:8124/` et `http://127.0.0.1:8124/`.
4. Google Cloud Console : créer un identifiant OAuth de type « Application Web », avec comme URI de redirection autorisée `https://<projet>.supabase.co/auth/v1/callback`. Reporter l'ID client et le code secret dans Supabase, Authentication, Providers, Google. Le code secret ne va jamais dans le dépôt.
5. Dans `webapp/js/config.js`, mettre l'URL du projet et la clé publique (Project Settings, API). Cette clé est faite pour être publique : les règles RLS protègent les données.

Tant que `config.js` est vide, rien ne change : pas de bouton, aucune requête.

## Fichiers

| Fichier | Rôle |
|---|---|
| `villes.json` | Les 52 villes : nom, coordonnées, type de gare (`g` grande vitesse, `c` classique, `n` sans gare) |
| `villes_voisines.json` | Les 32 villes proposées dans les pays voisins |
| `build_train_times.py` | Horaires SNCF, Eurostar, Renfe, Trenitalia → `train_times.json` |
| `build_climate.py` | Historique météo → `climat.json` |
| `build_routes.py` | Itinéraires IGN → `itineraires.json` |
| `build_voisins.mjs` | Itinéraires vers les pays voisins → `itineraires_voisins.json` |
| `build_carburants_pays.py` | Prix des carburants par pays → `webapp/data/carburants_pays.json` |
| `build_pays.py` | Contours des pays → `webapp/data/pays.json` |
| `build_fuel.py` | Relevé de secours des prix → `webapp/data/stations.json` |
| `build_bornes.py` | Bornes rapides → `webapp/data/bornes.json` |
| `build_peages.py` | Grilles officielles des péages → `peages.json` |
| `peages.py` | Retrouve les gares et le prix d'un trajet |
| `build_parkings.py` | Parkings et prix → `webapp/data/parkings.json` |
| `rafraichir.py` | Lance les scripts ci-dessus, contrôle chaque résultat, garde l'ancien en cas de doute |
| `build_webapp.py` | Assemble les données → `webapp/data/` |
| `lancer.py` | Ouvre la webapp sur ton ordinateur |
| `webapp/js/core.js` | Données, réglages, calculs, classement |
| `webapp/js/trip.js` | Voyage avec étapes, horaires, passagers |
| `webapp/js/live.js` | Appels aux services en direct |
| `webapp/js/tolls.js` | Péages gare par gare pour les trajets en direct |
| `webapp/js/parking.js` | Parkings proches et prix selon la durée |
| `webapp/js/depart.js` | Meilleure heure de départ |
| `webapp/js/pays.js` | Pays voisins : frontières, vignettes, règles, prix des carburants |
| `webapp/js/map.js` | Carte interactive (fond IGN, OpenStreetMap à l'étranger) |
| `webapp/js/app.js` | Interface et fiche itinéraire |
| `webapp/sources.html` | Sources, ce qui est réel ou estimé, crédits des photos, vie privée |
| `webapp/sw.js` | Mode hors ligne. Changer `app-v6` si un ancien fichier reste bloqué |
| `webapp/photos/` et `photos.json` | Une photo par destination (Wikimedia Commons, licences libres) et ses crédits |

## Limites connues

- Les horaires valent pour **un seul jour** : un trajet qui ne circule que le vendredi sera manqué un samedi.
- Les prix du train restent estimés.
- Les temps de route sont **sans trafic**, de centre-ville à centre-ville. Le retour est supposé identique à l'aller, sauf « Retour direct » avec des étapes.
- Dans le classement, un trajet sans itinéraire préparé (lieu libre, plus de 620 km à vol d'oiseau en France, 700 km vers un pays voisin) garde une distance estimée. Il est calculé pour de vrai quand on l'ouvre.
- **Les péages ne sont pas officiels partout.** Les grilles de [VINCI Autoroutes](https://www.vinci-autoroutes.com/fr/tarifs-peage-reseaux-vinci-autoroutes) et d'[APRR et AREA](https://www.data.gouv.fr/datasets/tarifs-autoroutes-aprr) donnent 87 % du montant des trajets préparés. Le reste est estimé : kilomètres payants réels × tarif moyen par société (`PEAGES` dans `build_webapp.py`). Cela concerne :
  - Sanef et SAPN (nord, est et Normandie), qui ne publient pas leurs prix dans un format réutilisable ;
  - les petites sociétés (ATMB, A65, A79…) ;
  - quelques jonctions entre deux réseaux.
  Les ouvrages à prix fixe (pont de l'île de Ré, pont de Normandie, viaduc de Millau, tunnel A86…) sont dans `FORFAITS`.
- **À l'étranger, les péages sont estimés** (Italie, Espagne, Portugal), sauf les tunnels du Mont-Blanc et du Fréjus et les vignettes. Les bornes, les parkings, les prix station par station et les jours chargés ne couvrent que la France. La traversée de la Manche n'est pas comptée.
- Les prix sont ceux d'une voiture (classe 1), sans abonnement ni réduction.
- **Les prix des parkings** sont ceux que les villes publient : leur date de mise à jour varie. Hors des 8 villes couvertes, seul l'emplacement est connu.
- **La meilleure heure de départ est une estimation**, d'après le calendrier, les heures de pointe, la nuit et la météo prévue.
- Une centaine de trajets entre villes proposées (Paris-Nantes par exemple) n'ont pas pu être préparés, faute de réponse de l'IGN : leur distance est estimée dans le classement, puis calculée en direct à l'ouverture.
- **Les jours chargés sont une estimation**, pas une mesure du trafic. Voir [Bison Futé](https://www.bison-fute.gouv.fr/) pour les prévisions officielles.
- **Les arrêts de recharge sont une estimation** : ni l'occupation des bornes, ni le relief, ni la température ne sont pris en compte.
- Le serveur des autres routes est public et bénévole : il peut être lent ou refuser un usage intensif.
- Une station peut changer ses prix dans la journée : la webapp indique l'ancienneté du relevé.
- Les services ouverts ont des limites (IGN : 1 itinéraire par seconde ; Open-Meteo : usage non commercial). Suffisant pour un projet perso, à revoir si beaucoup de monde l'utilise.
- Une destination sans train dans la plage horaire n'a plus d'option train.

## Licences des données

Les données gardent la licence de leur source :

| Données | Licence |
|---|---|
| IGN, carburants, IRVE, APRR et AREA, la plupart des villes | [Licence Ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |
| `webapp/data/parkings.json`, qui contient des données d'Indigo, Rennes, Angers et Montpellier | [ODbL](https://opendatacommons.org/licenses/odbl/) : toute base dérivée doit garder cette licence |
| `itineraires_voisins.json` et les trajets vers les pays voisins dans `webapp/data/routes.json`, autres routes possibles, fond de carte et recherche de lieux à l'étranger | © les contributeurs d'OpenStreetMap, ODbL |
| Horaires de train | SNCF, Eurostar, Renfe, Trenitalia France, voir la licence de chaque jeu de données sur [transport.data.gouv.fr](https://transport.data.gouv.fr/) |
| Contours des pays | Natural Earth, domaine public |
| Prix des carburants par pays | © Union européenne, réutilisation autorisée avec mention de la source |
| Météo | [Open-Meteo](https://open-meteo.com/), CC BY 4.0 |
| Photos | Wikimedia Commons, auteur et licence de chaque photo dans `photos.json` et sur la page `sources.html` |
| Grilles VINCI Autoroutes | Tarifs publics publiés sur leur site, sans licence de réutilisation précisée |
