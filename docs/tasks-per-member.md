# Repartition des taches

| Membre | Branche | Modules |
|---|---|---|
| 1 | feature/auth-trips | auth, user, trip, security |
| 2 | feature/ai-assistant | ai, RateLimit |
| 3 | feature/itinerary-budget | itinerary, expense (budget + settlements), carte/GPS |
| 4 | feature/collaboration-offline | collaboration, notification, websocket, sync, SQLite |

## Membre 3 (detail)
### Backend
- [ ] Entities: ItineraryDay, Activity, Expense, ExpenseShare (+ migration V2)
- [ ] Repositories
- [ ] CRUD activites: POST /api/trips/{id}/activities, PUT/DELETE /api/activities/{id}
- [ ] CRUD depenses: POST/GET /api/trips/{id}/expenses
- [ ] BudgetService: total, budget restant (budget - total), stats par categorie -> GET /api/trips/{id}/budget
- [ ] SettlementService: solde = paye - part ; GET /api/trips/{id}/settlements
- [ ] Donnees geo (latitude/longitude) dans Activity
- [ ] Tests unitaires settlement (exemple Ahmed/Youssef/Oualid du cahier)
### Mobile
- [ ] DailyItineraryScreen + formulaire activite
- [ ] TripMapScreen (marqueurs + GPS expo-location)
- [ ] BudgetScreen + formulaire depense + graphiques
- [ ] SettlementsScreen
