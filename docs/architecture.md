# Architecture

```
 Mobile (React Native / Expo, JavaScript)
   ├─ expo-router (navigation)           ├─ SQLite : cache de lecture + file de modifications hors ligne
   ├─ axios + JWT (SecureStore)          ├─ WebSocket /ws/trips : modifications en temps réel
   └─ Maps, Expo Location, Chart Kit     └─ expo-notifications : jeton FCM
                │ HTTPS / REST (JSON)           │ WS (JWT en paramètre)
 Backend (Spring Boot 3.5, Java)
   ├─ auth, user, trip          (Partie 1)   ├─ itinerary, expense, currency, export (Partie 3)
   ├─ ai (Gemini)               (Partie 2)   ├─ collaboration, notification, websocket, sync (Partie 4)
   └─ security : JWT, rate limit, permissions par rôle (OWNER / EDITOR / VIEWER)
                │ JPA + Flyway
 PostgreSQL            Gemini API (appelée par le backend uniquement)      Firebase Cloud Messaging
```

## Principes
- **Gemini n'accède jamais à la base** : le backend prépare le contexte, valide le JSON reçu (`AiResponseValidator`), puis n'enregistre qu'**après confirmation** de l'utilisateur.
- **Droits vérifiés à chaque opération** : `TripAccessService` / `TripPermissionService` (organisateur, éditeur, lecteur).
- **Événements** : chaque modification publie un `TripEvent` → diffusion WebSocket aux abonnés du voyage + notification (et push FCM) aux autres participants, après validation de la transaction.
- **Hors ligne** : lecture depuis le cache SQLite ; écritures (activités, dépenses) mises en file puis envoyées via `POST /api/sync/push` — idempotent (`clientId`) avec détection de conflit (`baseUpdatedAt`) et choix « garder ma version / celle du serveur ».
- **Erreurs** : réponses uniformes `{ "success": false, "message": "…" }` (`GlobalExceptionHandler`).
