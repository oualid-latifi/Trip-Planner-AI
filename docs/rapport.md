# Rapport de réalisation — Trip Planner AI

## 1. Objectif
Application mobile de planification de voyages avec assistant IA, développée à quatre selon le cahier des charges v2.0
(React Native/Expo, Spring Boot, PostgreSQL, moteur IA interne Python/FastAPI). Chaque membre a un module sur sa propre branche, intégré dans `develop`.

## 2. Réalisation par partie
| Partie | Fonctionnalités livrées |
|---|---|
| 1 — Comptes et voyages | Inscription/connexion JWT (BCrypt), profil et mot de passe, CRUD des voyages, archivage, contrôle d'appartenance |
| 2 — Assistant IA | Génération d'itinéraire, chat, révision, **confirmation avant enregistrement**, historique, validation stricte du JSON, nouvelle tentative, limite de requêtes, suggestions de destinations selon le budget |
| 3 — Itinéraire, carte, budget | Journées/activités (réorganisation, notes, suggestions IA acceptées/refusées, photos), carte + GPS + distances, budget restant et alerte de dépassement, graphiques, dépenses multi-devises, remboursements minimaux, export PDF |
| 4 — Collaboration et hors ligne | Invitations (email/code), rôles propriétaire/éditeur/lecteur, temps réel WebSocket, notifications (centre + push FCM), rappels d'activités, cache SQLite, file de modifications hors ligne, synchronisation idempotente avec résolution de conflits |

## 3. Choix techniques notables
- **Le moteur IA n'accède jamais à la base de l'application** : le backend construit le contexte, valide la réponse, puis écrit après confirmation.
- **Montants en centimes** pour les remboursements : les soldes somment toujours à zéro (ex. 1150 MAD / 3 personnes → 216,66 / 116,68 / −333,34).
- **Événements transactionnels** : toute modification publie un `TripEvent` (WebSocket + notifications) après validation de la transaction.
- **Synchronisation** : `clientId` unique (aucun doublon à la reconnexion) et `baseUpdatedAt` pour détecter qu'un autre participant a modifié l'élément.
- **Photos** : le type de fichier est déterminé par sa signature binaire, pas par son nom ni son Content-Type.

## 4. Tests et validation
- 24 tests unitaires backend (remboursements, validation IA, JWT, limite de requêtes, invitations, synchronisation, WebSocket, photos).
- Collection Postman : 52+ requêtes, 58+ assertions, exécutée contre l'API réelle avec PostgreSQL (scénario à trois utilisateurs : droits, invitations, activités, dépenses, budget, remboursements, notifications, synchronisation).
- Sécurité vérifiée : accès sans token / token invalide (401), voyage privé (403), modification de la dépense d'un autre (403), rôle lecteur sans droit d'écriture (403), WebSocket refusé sans JWT valide.
- Le bundle Android complet se construit avec Metro (tous les écrans et dépendances se résolvent).

## 5. Difficultés rencontrées et solutions
| Problème | Solution |
|---|---|
| Un refus d'accès renvoyait 401 au lieu de 403 (`GlobalExceptionHandler` vide) | Implémentation du gestionnaire d'erreurs commun |
| Notifications jamais enregistrées après une modification | La notification est écrite dans sa propre transaction (`REQUIRES_NEW`), car l'écouteur s'exécute après le commit |
| Colonnes `departure_date`/`return_date` (Partie 1) lues comme `start_date`/`end_date` (Partie 3) | Alignement de l'accès aux voyages, détecté à l'intégration |
| Mobile mixte TypeScript/JavaScript avec stubs en double | Unification en JavaScript, suppression des doublons, dépendances manquantes ajoutées |

## 6. Limites connues
- Firebase Cloud Messaging et Google Maps n'ont pas pu être testés avec de vraies clés ; ils sont implémentés et couverts par des tests de validation/simulation, et se configurent par variables d'environnement.
- L'application n'a pas été exécutée sur un téléphone ou un émulateur (validation par bundle Metro et par l'API réelle).
- Les écritures hors ligne couvrent les activités et les dépenses ; la création/modification des voyages exige une connexion.

## 7. Perspectives
Tests d'intégration avec Testcontainers, tests de composants mobiles, recherche de lieux via Google Places, partage du programme en lien public, publication sur le Play Store.

## 8. Scénario de démonstration
1) Inscription → 2) créer un voyage → 3) « Générer un voyage » (Marrakech, 4 jours, 3000 MAD) → confirmer → 4) carte et GPS → 5) inviter un ami par code → 6) il ajoute une dépense (notification + mise à jour en temps réel) → 7) budget et graphiques → 8) remboursements → 9) couper le réseau, ajouter une activité, rétablir → synchronisation.

- Moteur IA : voir `ai-engine/README.md` (mesures réelles, limites des données, jeu de test synthétique).
