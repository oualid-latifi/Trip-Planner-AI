# Phase 0 — Audit et baseline (moteur IA)

Branche `feature/smarter-engine`. Aucune ligne du moteur n'a été modifiée : seuls `eval/` (jeu d'évaluation + exécuteur) et ce rapport ont été ajoutés.
Rejouer : `python -m eval.cases_src` puis `EMBEDDING_BACKEND=st python -m eval.run_eval --name baseline` (≈ 3 min, déterministe : deux exécutions donnent les mêmes chiffres).

## Le jeu d'évaluation
- **243 cas** de dialogue (329 tours) écrits à la main, distincts des gabarits d'entraînement : intentions simples 43, fautes de frappe 30, questions de suivi 28, corrections 25, plusieurs demandes dans un message 25, villes inconnues 20, budgets impossibles 20, modifications d'itinéraire 32, extraction d'entités 20.
- **50 requêtes de recherche** (bonne ville + bon thème) et **150 itinéraires** générés (30 villes × 5 scénarios : 3 j, 7 j avec budget, 3 j budget très bas, 14 j, 2 j plage+cuisine), vérifiés automatiquement.
- Séparation : **dev** (146 cas, sert à travailler) et **heldout** (97 cas, 40 %, jamais consulté pour régler le moteur). Les détails des échecs heldout sont dans un fichier à part que je n'ai pas ouvert.
- Limites honnêtes : le jeu est écrit par le même auteur que le moteur, donc plus facile qu'un vrai trafic ; il est en FR/EN seulement ; la pertinence de recherche est jugée par thème de passage (pas par lecture humaine de chaque passage).
- Transparence : après la première exécution, j'ai corrigé **des défauts du jeu lui-même** (pas du moteur), appliqués à tous les cas : « n'est pas (encore) dans ma base » est une réponse valide pour une ville inconnue ; « le plan est déjà aussi léger que possible » est une réponse valide à « plus tranquille ». Les chiffres ci-dessous sont ceux d'après correction.

## Baseline mesurée

| Mesure | Tout | Dev | Heldout |
|---|---|---|---|
| Exactitude des intentions (95 tours notés) | 91.6 % | 92.7 % | 90.0 % |
| Entités : F1 (précision 100.0 %, rappel 97.0 %) | 98.5 % | 98.3 % | 98.8 % |
| **Succès de cas** (tous les contrôles) | 82.7 % | 81.5 % | 84.5 % |

Succès de cas par catégorie (tout) : correction 88.0 %, entities 100.0 %, followup 85.7 %, impossible_budget 100.0 %, itinerary_edit 90.6 %, multi_intent 16.0 %, single 97.7 %, typos 76.7 %, unknown_city 85.0 %.

- Calibration : ECE 0.068 ; confiance moyenne 0.91, mais seulement 0.54 quand l'intention est fausse (bon signe : les erreurs sont en général moins sûres). Peu d'erreurs (≈ 8), donc l'estimation est fragile.
- Recherche (avec filtre de ville) : hit@1 62.0 %, hit@3 74.0 %, MRR@5 0.684. Sans filtre, avec le nom de la ville dans la requête : bonne ville en tête 90.0 %.
- Itinéraires (150) : jours sans aucune visite (repas seulement) **56.7 %**, jours avec activités qui se chevauchent 11.5 %, itinéraires avec une activité en double 12.0 %. Aucun jour fermé à l'heure de visite (sur 201 activités dont l'horaire est connu), aucun dépassement de budget, aucune journée éparpillée > 12 km, aucun déjeuner manquant. Catégories distinctes par itinéraire : 2.26.
- Temps de réponse : chat médiane 55 ms (p95 107 ms) ; itinéraire médiane 42 ms (p95 106 ms). SQLite local : non mesuré sur PostgreSQL.

## Faiblesses réelles constatées (avec la cause lue dans le code)
1. **Plusieurs demandes dans un message : 16.0 % de succès.** `handle_chat` choisit une seule intention et un seul gestionnaire ; la seconde demande est ignorée (ex. « météo à Rome en mai et où manger » ne répond que sur la météo).
2. **Itinéraires : plus de la moitié des jours n'ont aucune visite.** Cause : `_fit_budget` donne seulement 50 % du budget journalier aux activités *et* repas ; les repas (≈ 58 €/jour à Rome) consomment déjà l'enveloppe et toutes les attractions payantes sautent, même avec un grand budget, sans en informer l'utilisateur. Les lieux gratuits ne sont pas privilégiés. C'est le défaut le plus grave pour l'utilisateur.
3. **Chevauchements d'activités** (≈ 1 jour sur 9) et doublons : le déjeuner est inséré sans recalculer les heures suivantes ; pas de contrainte globale de non-répétition.
4. **Corrections et modifications fragiles.** « non, 3 jours » ne modifie pas un programme existant (le contexte n'est pas fusionné quand l'intention est `modify_itinerary`) ; « no, Cairo » après un itinéraire change de ville mais ne régénère pas le programme ; « make it 5 days », « add two days », « add a beach » ne sont pas compris (`parse_instruction` n'a que des motifs fixes) ; « make it purple » est classé hors-sujet au lieu de demander une précision.
5. **Fautes de frappe : 76.7 %.** Une faute dans le nom de ville (« Rme », « Rioo de Janeiro », « Tokio ») échappe au masquage des entités, ce qui fait dériver l'intention (« comment circuler a Tokio » → aide) ; « budget Tunnis 4 jours » → itinéraire.
6. **Villes inconnues inventées/mal gérées** dans 15 % des cas : « Eldorado », « Lilliput », « Narnialand » → « pouvez-vous reformuler ? » au lieu de « pas dans ma base ».
7. **Recherche limitée** : un seul vecteur dense, aucun mot-clé ni reranking ; hit@3 74.0 % (les échecs sont dans `eval/baseline_retrieval_misses.json`).
8. **Contexte pauvre** : aucune mémoire des lieux refusés, pas de références (« le deuxième jour », « celui-là »), « et Fès ? » ne change pas toujours la ville.
9. **Pas d'apprentissage** : aucun retour utilisateur, aucun journal des erreurs, un seul modèle non versionné (`data/models/intent.joblib`), aucun garde-fou de release.
10. **Pas de personnalisation, pas de solveur de contraintes** (le plan est un regroupement glouton + plus proche voisin) ; la météo et la variété ne sont pas prises en compte.

Ce qui fonctionne déjà bien : intentions simples (97.7 %), extraction d'entités (100.0 %), budgets impossibles signalés (100.0 %), pas de dépassement de budget ni d'horaires violés, temps de réponse très bas.

## Proposition pour la Phase 1 (état de conversation et corrections)
Corrige d'abord ce qui fait mal aux utilisateurs et se mesure déjà sur ce jeu : état de conversation structuré (ville, dates, budget, intérêts, lieux refusés, références « là-bas / le deuxième jour »), corrections appliquées au bon champ y compris sur un itinéraire existant, plusieurs demandes dans un message, analyse de modifications plus souple. Le défaut n° 2 (jours sans visite) relève du chapitre itinéraires (Phase 6 dans votre plan) ; je recommande de le **remonter** car il pénalise déjà chaque utilisateur : à vous de décider.

J'attends votre approbation avant de commencer la Phase 1.
