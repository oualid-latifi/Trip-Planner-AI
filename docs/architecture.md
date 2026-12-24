# Architecture

```
 Mobile (React Native / Expo, JavaScript)
   ├─ expo-router (navigation)           ├─ SQLite : cache de lecture + file de modifications hors ligne
   ├─ axios + JWT (SecureStore)          ├─ WebSocket /ws/trips : modifications en temps réel
   └─ Maps, Expo Location, Chart Kit     └─ expo-notifications : jeton FCM
                │ HTTPS / REST (JSON)           │ WS (JWT en paramètre)
 Backend (Spring Boot 3.5, Java)
   ├─ auth, user, trip          (Partie 1)   ├─ itinerary, expense, currency, export (Partie 3)
   ├─ ai (client du moteur IA)  (Partie 2)   ├─ collaboration, notification, websocket, sync (Partie 4)
   └─ security : JWT, rate limit, permissions par rôle (OWNER / EDITOR / VIEWER)
                │ JPA + Flyway
 PostgreSQL     Moteur IA interne (FastAPI, ai-engine/, appelé par le backend uniquement)     Firebase Cloud Messaging
               └─ base « engine » PostgreSQL + pgvector (villes, lieux, culture, climat, transports)
```

## Principes
- **Le moteur IA n'écrit jamais dans la base de l'application** : le backend prépare le contexte (ville, durée, budget, programme actuel), appelle le moteur (sans état, jeton interne), valide le JSON reçu (`AiResponseValidator`), puis n'enregistre qu'**après confirmation** de l'utilisateur. Le contexte du dialogue est conservé par Spring (`ai_conversations.context_json`). Si le moteur est hors ligne : message clair, rien n'est enregistré.
- **Droits vérifiés à chaque opération** : `TripAccessService` / `TripPermissionService` (organisateur, éditeur, lecteur).
- **Événements** : chaque modification publie un `TripEvent` → diffusion WebSocket aux abonnés du voyage + notification (et push FCM) aux autres participants, après validation de la transaction.
- **Hors ligne** : lecture depuis le cache SQLite ; écritures (activités, dépenses) mises en file puis envoyées via `POST /api/sync/push` — idempotent (`clientId`) avec détection de conflit (`baseUpdatedAt`) et choix « garder ma version / celle du serveur ».
- **Erreurs** : réponses uniformes `{ "success": false, "message": "…" }` (`GlobalExceptionHandler`).
