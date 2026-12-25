# Évaluation « baseline »

Embeddings : `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` · 243 cas de dialogue (146 dev + 97 heldout) · jeu écrit à la main, distinct des gabarits d'entraînement.

## Compréhension

| Mesure | Tout | Dev | Heldout |
|---|---|---|---|
| Exactitude des intentions (tours notés) | 91.6 % | 92.7 % | 90.0 % |
| Entités : précision | 100.0 % | 100.0 % | 100.0 % |
| Entités : rappel | 97.0 % | 96.7 % | 97.6 % |
| Entités : F1 | 98.5 % | 98.3 % | 98.8 % |
| Succès de cas (tous les contrôles du cas) | 82.7 % | 81.5 % | 84.5 % |

Tours d'intention notés : 95.

### Succès de cas par catégorie

| Catégorie | Cas | Tout | Dev | Heldout |
|---|---|---|---|---|
| correction | 25 | 88.0 % | 86.7 % | 90.0 % |
| entities | 20 | 100.0 % | 100.0 % | 100.0 % |
| followup | 28 | 85.7 % | 87.5 % | 83.3 % |
| impossible_budget | 20 | 100.0 % | 100.0 % | 100.0 % |
| itinerary_edit | 32 | 90.6 % | 85.0 % | 100.0 % |
| multi_intent | 25 | 16.0 % | 20.0 % | 10.0 % |
| single | 43 | 97.7 % | 100.0 % | 94.1 % |
| typos | 30 | 76.7 % | 72.2 % | 83.3 % |
| unknown_city | 20 | 85.0 % | 75.0 % | 100.0 % |

### Calibration de la confiance

ECE = **0.068** (0 = parfaitement calibré) · confiance moyenne 0.91 · confiance moyenne quand l'intention est fausse : 0.54

| Bande de confiance | n | exactitude réelle |
|---|---|---|
| 0.2-0.3 | 1 | 0.0 % |
| 0.3-0.4 | 2 | 0.0 % |
| 0.5-0.6 | 4 | 25.0 % |
| 0.6-0.7 | 3 | 100.0 % |
| 0.7-0.8 | 4 | 100.0 % |
| 0.8-0.9 | 7 | 71.4 % |
| 0.9-1.0 | 74 | 100.0 % |

## Recherche (passages)

50 requêtes. Pertinent = bonne ville et bon thème.

- hit@1 62.0 % · hit@3 74.0 % · MRR@5 0.684
- Sans filtre de ville (nom de ville dans la requête) : bonne ville en 1er 90.0 %, dans le top 3 92.0 %

## Itinéraires (150 générés : 30 villes × 5 scénarios, 870 jours)

| Violation | Taux |
|---|---|
| day:day_without_visit | 56.7 % |
| day:overlapping_activities | 11.5 % |
| it:duplicate_activity | 12.0 % |

- Activités dont les horaires OSM étaient connus et vérifiés : 201
- Catégories distinctes par itinéraire (moyenne) : 2.26 · distance parcourue par jour (moyenne) : 2.3 km
- Scénario budget très bas : avertissement fourni dans 28/30 cas

### Jours sans aucune visite (repas seulement), par scénario (30 villes)

| Scénario | Jours concernés |
|---|---|
| 14j | 254 |
| 2j-plage-food | 26 |
| 3j | 49 |
| 3j-low | 35 |
| 7j-budget | 129 |

## Temps de réponse (SQLite local, sans réseau)

- Chat : médiane 55 ms, p95 107 ms, max 482 ms (329 appels)
- Itinéraire : médiane 42 ms, p95 106 ms, max 141 ms