# Trip Planner AI

Application mobile de planification de voyages avec assistant IA — **React Native (Expo) + Spring Boot + PostgreSQL + moteur IA interne (Python/FastAPI)**.
Projet de groupe (4 membres) conforme au cahier des charges v2.0.

| Fonctionnalité | Module |
|---|---|
| Comptes, JWT, profil, CRUD voyages, archivage | Partie 1 — `feature/auth-trips` |
| Assistant IA (moteur interne, sans API externe) : génération, chat, révision, confirmation, historique, limite de requêtes | Partie 2 — `feature/ai-assistant` |
| Itinéraire jour par jour, carte + GPS, budget, graphiques, dépenses, remboursements, PDF | Partie 3 — `feature/itinerary-budget` |
| Invitations (email / code), rôles, temps réel (WebSocket), notifications (FCM), mode hors ligne + synchronisation | Partie 4 — `feature/collaboration-offline` |

## Démarrage rapide
Voir [docs/setup-guide.md](docs/setup-guide.md).

```bash
# Tout en conteneurs (PostgreSQL+pgvector, moteur IA, backend) :
docker compose --profile full up -d --build
# ou en développement : base seule, puis moteur IA et backend à la main (voir ai-engine/README.md)
docker compose up -d
cd ai-engine && pip install -r requirements.txt && python -m uvicorn app.main:app --port 8000
cd backend   && mvn spring-boot:run        # API sur :8080 (migrations Flyway automatiques)
cd mobile    && npm install && npx expo start
```

```
Expo (JS) ──HTTPS──> Spring Boot (auth, voyages, conversations) ──HTTP + X-Internal-Token──> Moteur IA (FastAPI, interne)
                          │                                                                      │
                          └───────────────> PostgreSQL <──────────── (base « engine » + pgvector)┘
```
Le moteur IA fonctionne **sans aucune API payante ni hébergée** : voir [ai-engine/README.md](ai-engine/README.md) et [ATTRIBUTIONS.md](ATTRIBUTIONS.md).

## Documentation
- [Moteur IA : installation, données, entraînement, évaluation](ai-engine/README.md)
- [Architecture](docs/architecture.md) · [Base de données](docs/entities-relations.md) · [API REST](docs/api-contracts.md)
- [Collection Postman](docs/postman/TripPlannerAI.postman_collection.json) (52 requêtes, 58 assertions)
- [Répartition et workflow Git](docs/tasks-per-member.md) · [Git](docs/git-workflow.md)

## Tests
```bash
cd backend && mvn test          # tests unitaires (remboursements, IA, JWT, synchronisation, invitations…)
```
Postman : importer la collection, définir `baseUrl`, lancer le **Collection Runner** (dossiers dans l'ordre).

## Branches
`main` (stable) · `develop` (intégration) · `feature/auth-trips` · `feature/ai-assistant` · `feature/itinerary-budget` · `feature/collaboration-offline`
