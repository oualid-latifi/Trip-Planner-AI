# Évaluation des intentions

Moteur d'embeddings : `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2` — C=80, hybride=True (choisis par validation croisée par gabarit sur train+dev : 0.920)
Train : 3300 exemples, test séparé : 672 exemples (gabarits différents).

**Exactitude test : 90.3 %** (EN 93.8 %, FR 86.9 %)

## Matrice de confusion (lignes = vrai, colonnes = prédit)

| |greetin|recomme|city_in|culture|food|attract|transpo|weather|budget|create_|modify_|compare|help|out_of_|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|greeting|43|.|1|1|.|.|.|.|.|.|.|.|2|1|
|recommend_destination|.|37|.|.|2|.|.|.|1|.|.|.|.|8|
|city_info|.|.|42|.|.|.|.|.|3|.|.|.|1|2|
|culture|.|.|2|44|1|1|.|.|.|.|.|.|.|.|
|food|.|.|.|.|47|1|.|.|.|.|.|.|.|.|
|attractions|.|.|6|.|.|37|.|4|1|.|.|.|.|.|
|transport|.|.|.|.|.|.|43|.|5|.|.|.|.|.|
|weather|.|.|.|.|.|.|.|47|.|.|.|.|.|1|
|budget|.|.|8|.|.|.|.|.|39|.|.|.|.|1|
|create_itinerary|.|.|.|.|.|.|.|.|1|47|.|.|.|.|
|modify_itinerary|.|.|.|1|.|1|.|.|1|.|45|.|.|.|
|compare_cities|.|.|1|.|.|.|.|.|.|.|.|47|.|.|
|help|.|.|.|.|.|.|.|.|.|.|.|.|46|2|
|out_of_scope|.|.|1|.|.|.|.|.|.|.|.|.|4|43|

## Rapport par intention
```
                       precision    recall  f1-score   support

             greeting      1.000     0.896     0.945        48
recommend_destination      1.000     0.771     0.871        48
            city_info      0.689     0.875     0.771        48
              culture      0.957     0.917     0.936        48
                 food      0.940     0.979     0.959        48
          attractions      0.925     0.771     0.841        48
            transport      1.000     0.896     0.945        48
              weather      0.922     0.979     0.949        48
               budget      0.765     0.812     0.788        48
     create_itinerary      1.000     0.979     0.989        48
     modify_itinerary      1.000     0.938     0.968        48
       compare_cities      1.000     0.979     0.989        48
                 help      0.868     0.958     0.911        48
         out_of_scope      0.741     0.896     0.811        48

             accuracy                          0.903       672
            macro avg      0.915     0.903     0.905       672
         weighted avg      0.915     0.903     0.905       672

```

## Exemples d'erreurs

- « sallutations » : attendu `greeting`, obtenu `city_info`
- « saultations » : attendu `greeting`, obtenu `help`
- « slautations » : attendu `greeting`, obtenu `culture`
- « what's up » : attendu `greeting`, obtenu `out_of_scope`
- « looking for a city braek idea » : attendu `recommend_destination`, obtenu `food`
- « whree would you send me for 10 days? » : attendu `recommend_destination`, obtenu `out_of_scope`
- « tell me about the cutlure of rome » : attendu `culture`, obtenu `city_info`
- « what's worth seeign in tangier? » : attendu `attractions`, obtenu `budget`
- « what's woth seeing in Istanboul? » : attendu `attractions`, obtenu `city_info`
- « what's the cheapest way to reach istanboul? » : attendu `transport`, obtenu `budget`
- « what's the cheapest way to reach vienne? » : attendu `transport`, obtenu `budget`
- « tell me about the cilmate there in june » : attendu `weather`, obtenu `out_of_scope`
- « HOW PRCEY IS BARCELONE? » : attendu `budget`, obtenu `city_info`
- « how pircey is cairo? » : attendu `budget`, obtenu `city_info`
- « how prricey is marrakesh » : attendu `budget`, obtenu `city_info`
- « what will 8 days in Tuns cost me? » : attendu `budget`, obtenu `out_of_scope`
- « loer the cost of the plan » : attendu `modify_itinerary`, obtenu `budget`
- « swap the museum for something outdoors » : attendu `modify_itinerary`, obtenu `attractions`
- « how does lisbonne stack up againnst bangkok? » : attendu `compare_cities`, obtenu `city_info`
- « what is this bot for » : attendu `help`, obtenu `out_of_scope`
- « can you wriet my homework » : attendu `out_of_scope`, obtenu `help`
- « COCOU TOI » : attendu `greeting`, obtenu `help`
- « conseille-moi un endoit pour mes congés » : attendu `recommend_destination`, obtenu `out_of_scope`
- « je cherche une idée de city braek » : attendu `recommend_destination`, obtenu `food`
- « où m'enverrais-tu pendant 4 jours ? » : attendu `recommend_destination`, obtenu `out_of_scope`
## Historique des essais (transparence)
Le jeu de test (672 phrases, gabarits distincts de ceux d'entraînement) est **synthétique**, écrit par les auteurs : il surestime la précision sur de vrais utilisateurs. Il a été relancé plusieurs fois pendant le développement ; seul le choix de C/hybride a été fait par validation croisée sur train+dev.

| Étape | Dev | Test |
|---|---|---|
| n-grammes hachés, sans masquage des entités | — | 63,1 % |
| + masquage des villes/montants/mois, + lexique, + jeu dev (n-grammes) | 89,5 → 90,9 % | 74,3 % |
| + sentence-transformers multilingue (MiniLM) | 93,4 % | 85,3 % |
| **Final : MiniLM + n-grammes (hybride), train+dev, C=80** | (dans l'entraînement) | **90,3 %** (EN 93,8 / FR 86,9) |

Repli sans sentence-transformers (n-grammes seuls, utilisé par les tests rapides sous Python sans torch) : ≈ 74 % — non conforme à la cible de 90 %, d'où l'image Docker avec sentence-transformers.
