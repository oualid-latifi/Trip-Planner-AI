# API REST

Base : `http://<hôte>:8080` · Authentification : `Authorization: Bearer <JWT>` (sauf inscription / connexion).
Réponse : `{ "success": true, "message": "OK", "data": … }` — erreur : `{ "success": false, "message": "…" }`.
Codes : 400 validation · 401 non authentifié · 403 droits insuffisants · 404 introuvable · 409 conflit/doublon · 429 trop de requêtes IA · 502 moteur IA indisponible.

## Authentification et utilisateur
| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Inscription (firstName, lastName, email, password ≥ 8) → token + user |
| POST | `/api/auth/login` | Connexion |
| GET / PUT | `/api/users/me` | Profil |
| PUT | `/api/users/me/password` | Changer le mot de passe |

## Voyages
| Méthode | Endpoint | Description |
|---|---|---|
| POST / GET | `/api/trips` | Créer / lister (organisés + partagés) |
| GET | `/api/trips/{id}` | Détails (tout participant) |
| PUT / DELETE | `/api/trips/{id}` | Modifier / supprimer (organisateur) |
| PATCH | `/api/trips/{id}/archive` | Archiver |

## Assistant IA
| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/ai/itineraries/generate` | Génère une **proposition** (tripId?, destination, days, budget, currency, travelers, tripType, preferences, notes) |
| POST | `/api/ai/destinations/suggest` | Destinations adaptées à un budget (budget, currency, days, preferences) |
| POST | `/api/ai/chat` | Message libre (conversationId?, tripId?, message) |
| POST | `/api/ai/itineraries/{tripId}/revise` | Demande de modification (instruction) |
| POST | `/api/ai/messages/{id}/confirm` | Enregistre la proposition (`replace` : remplacer le programme) |
| POST | `/api/ai/messages/{id}/dismiss` | Refuse la proposition |
| GET / DELETE | `/api/ai/conversations`, `/api/ai/conversations/{id}/messages`, `/api/ai/conversations/{id}` | Historique |

Limite : 10 appels IA / minute / utilisateur (`app.ai.rate-limit-per-minute`).

## Itinéraire, activités, carte
| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/trips/{id}/itinerary` | Programme complet |
| POST | `/api/trips/{id}/itinerary/days` · PUT/DELETE `/api/itinerary/days/{dayId}` | Journées |
| POST | `/api/trips/{id}/activities` | Ajouter une activité (éditeur) |
| GET / PUT / DELETE | `/api/activities/{id}` | Consulter / modifier / supprimer |
| PUT | `/api/trips/{id}/activities/reorder` | Réorganiser (glisser-déposer) |
| POST | `/api/activities/{id}/photo` | Photo de l'activité (multipart `file`, JPEG/PNG/WebP ≤ 5 Mo) ; servie sous `/uploads/…` |
| POST | `/api/activities/{id}/accept` · `/reject` | Accepter / refuser une suggestion IA |
| GET | `/api/trips/{id}/map` | Marqueurs et distances entre activités |
| GET | `/api/trips/{id}/itinerary/pdf` | Export PDF |

## Dépenses, budget, remboursements
| Méthode | Endpoint | Description |
|---|---|---|
| POST / GET | `/api/trips/{id}/expenses` | Ajouter / lister |
| GET / PUT / DELETE | `/api/expenses/{id}` | (auteur, payeur ou organisateur pour modifier) |
| GET | `/api/trips/{id}/budget` | Total, restant, par catégorie/jour, alerte de dépassement |
| GET | `/api/trips/{id}/settlements` | Soldes et virements minimaux |
| GET | `/api/budget/overview` · `/api/currency/rates` · `/api/currency/convert` | Synthèse, devises |

## Partage et collaboration
| Méthode | Endpoint | Description |
|---|---|---|
| POST / GET | `/api/trips/{id}/invitations` | Inviter par email (`email`) ou créer un code de partage ; lister |
| DELETE | `/api/trips/{id}/invitations/{invId}` | Annuler |
| GET | `/api/trips/{id}/members` | Participants et rôles |
| PUT / DELETE | `/api/trips/{id}/members/{userId}[/role]` | Changer le rôle / retirer ou quitter |
| GET | `/api/invitations` | Mes invitations en attente |
| POST | `/api/invitations/{id}/accept` · `/decline` · `/api/invitations/join` (code) | Répondre / rejoindre |

## Notifications et synchronisation
| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/notifications` · `/unread-count` | Liste, compteur |
| POST | `/api/notifications/{id}/read` · `/read-all` | Marquer comme lu |
| POST / DELETE | `/api/notifications/devices` | Enregistrer / retirer un jeton FCM |
| GET | `/api/sync/pull` | Instantané (voyages, itinéraires, dépenses, budgets) pour le stockage local |
| POST | `/api/sync/push` | Applique les modifications hors ligne → `APPLIED` · `DUPLICATE` · `CONFLICT` (+ état serveur) · `FAILED` |

## WebSocket
`ws://<hôte>:8080/ws/trips?token=<JWT>` — envoyer `{"action":"subscribe","tripId":1}` ; le serveur diffuse
`{"type":"ACTIVITY_CREATED","tripId":1,"actorName":"Ahmed A","message":"Ahmed A a ajouté l'activité « … »","entity":"ACTIVITY","entityId":7,…}`.
Types : `ACTIVITY_*`, `EXPENSE_*`, `BUDGET_EXCEEDED`, `TRIP_UPDATED`, `ITINERARY_IMPORTED`, `MEMBER_JOINED|ROLE_CHANGED|REMOVED`.
