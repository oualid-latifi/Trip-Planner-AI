# Moteur IA — Trip Planner

Service Python (FastAPI) **interne** : le backend Spring l'appelle avec l'en-tête `X-Internal-Token`. Il ne se connecte à **aucune API d'IA externe** (ni payante, ni hébergée). Il est **sans état** entre deux requêtes : Spring fournit l'historique et le contexte à chaque appel.

```
Expo ──> Spring Boot ──(HTTP + X-Internal-Token)──> ai-engine (FastAPI)
              │                                         │
         PostgreSQL « tripplanner »            PostgreSQL « engine » + pgvector
        (utilisateurs, voyages,               (villes, lieux, culture, climat,
         conversations, contexte)              transports, passages de texte + vecteurs)
```

## Ce qu'il fait
- **Compréhension** : 14 intentions (classifieur scikit-learn sur des plongements multilingues FR/EN) + extraction d'entités par règles et correspondance floue (villes avec fautes, budgets, durées, mois, intérêts).
- **Dialogue** : machine à états à « slots » ; pose **une seule question** à la fois quand une information manque ; comprend « et là-bas ? » grâce au contexte.
- **Recherche** : similarité cosinus (pgvector `<=>` sur PostgreSQL, numpy sinon) sur des passages issus de Wikivoyage.
- **Recommandations** : score pondéré (intérêts 0,35 · budget 0,30 · saison 0,20 · durée 0,15) avec **raisons** affichées.
- **Itinéraires** : regroupement géographique, ordre au plus proche voisin, déjeuner/dîner, horaires OSM vérifiés (inconnu si non lisible), budget réparti. Modifications ciblées (« jour 2 plus tranquille », « remplace le musée », « moins cher », « ajoute un jour ») : seul ce qui est demandé change.
- **Honnêteté des données** : une information absente est annoncée comme inconnue ; budgets et durées par défaut sont marqués `is_estimate`. Ville inconnue → « je n'ai pas de données », jamais inventée.
- Reformulation optionnelle par un LLM **local** (Ollama), désactivée par défaut, avec garde-fou sur les chiffres.

## Installation (développement, SQLite)
```bash
cd ai-engine
python -m venv .venv && . .venv/bin/activate             # Windows : .venv\Scripts\activate
pip install -r requirements.txt
pip install -r requirements-ml.txt                       # sentence-transformers (+ torch) : requis pour la précision annoncée
cp .env.example .env                                     # INTERNAL_TOKEN identique à AI_ENGINE_TOKEN du backend

python -m data_pipeline.load --reset                     # charge data/dataset.json dans la base (calcule les embeddings)
python -m training.evaluate                              # entraîne le classifieur (train+dev) et écrit data/intent_report.md
python -m uvicorn app.main:app --port 8000               # http://localhost:8000/docs
```
Sans `sentence-transformers`, le moteur retombe sur des n-grammes hachés (fonctionne, mais ≈ 74 % d'exactitude d'intentions au lieu de ≈ 90 %).

## Données : collecte et ajout d'une ville
```bash
python -m data_pipeline.collect            # 30 villes : Wikidata, Wikivoyage, Open-Meteo, Overpass (cache dans data/raw/, reprend où il s'est arrêté)
python -m data_pipeline.collect Marrakech  # une seule ville (utile quand Overpass était indisponible)
python -m data_pipeline.build              # nettoie, dédoublonne, valide -> data/dataset.json + data/quality_report.md
python -m data_pipeline.load --reset
python -m data_pipeline.add_city "Nom de la ville"   # ajoute une ville de bout en bout
```
Sources et licences : [../ATTRIBUTIONS.md](../ATTRIBUTIONS.md). Le collecteur s'identifie par un User-Agent générique et respecte une pause entre requêtes.

## API (toutes sous `/v1`, jeton requis ; `/health` est public)
| Méthode | Route | Rôle |
|---|---|---|
| GET | `/v1/cities?q=&country=&limit=&offset=` | recherche floue de villes |
| GET | `/v1/cities/{id}` | fiche d'une ville |
| POST | `/v1/chat` | message + historique + contexte → réponse, intention, suggestions, itinéraire éventuel |
| POST | `/v1/itineraries/generate` | itinéraire jour par jour + `reply` |
| POST | `/v1/itineraries/modify` | modification ciblée (422 `INSTRUCTION_NOT_UNDERSTOOD` si incompréhensible) |
| POST | `/v1/recommendations` | destinations classées avec raisons |

Erreurs : `{"error": {"code", "message", "details"}}`.

## Tests et mesures
```bash
python -m pytest -q tests                                # 33 tests (API, 22 scénarios de dialogue, unitaires)
EMBEDDING_BACKEND=st python -m pytest -q tests           # idem avec sentence-transformers
python -m training.latency                               # latences mesurées
```
Scénarios couverts : ville inconnue, fautes de frappe, information manquante, question de suivi, budget très bas, voyage de 14 jours, comparaison, hors-sujet, FR/EN, modifications ciblées, jeton interne.

**Résultats mesurés** (machine de développement, voir [data/intent_report.md](data/intent_report.md) pour la matrice de confusion et l'historique complet) :
- Intentions, jeu de test séparé de 672 phrases : **90,3 %** (EN 93,8 %, FR 86,9 %). Le jeu est **synthétique** : sur de vrais utilisateurs, attendez moins.
- Latence (SQLite local, sentence-transformers, 3 × 10 messages et 3 × 5 itinéraires de 3 à 14 jours) : chat médiane 30 ms / max 60 ms ; itinéraire médiane 12 ms / max 33 ms (cibles : < 2 s et < 5 s). **Non mesurée sur PostgreSQL/pgvector ni dans Docker.**

## Docker
`docker compose --profile full up -d --build` à la racine : PostgreSQL + pgvector, moteur IA (charge le jeu de données et entraîne au premier démarrage), backend. Le moteur n'expose aucun port.

## Limites connues
- Couverture : 30 villes (8 marocaines + 22 dans le monde), 2 783 lieux. La qualité varie (voir `data/quality_report.md`) : Paris n'a aucune attraction OSM (Overpass indisponible à la collecte) et Chefchaouen n'en a qu'une ; 46 % des lieux n'ont pas d'horaires (annoncés comme inconnus). Pour compléter : `python -m data_pipeline.collect Paris`, puis `build` et `load --reset`.
- Les prix sont des estimations par pays/catégorie, pas des tarifs réels ; les horaires viennent d'OSM quand ils existent et sont lisibles.
- Pas de langue autre que FR/EN (l'arabe/darija est détecté mais non géré).
- Chemin PostgreSQL/pgvector et image Docker écrits mais **non exécutés** sur la machine de développement (Docker non lancé).
