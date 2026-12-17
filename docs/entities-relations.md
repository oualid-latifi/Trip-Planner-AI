# Entités et relations

| Table | Contenu | Migration |
|---|---|---|
| `users` | comptes (mot de passe haché BCrypt) | V1 |
| `trips` | voyages : titre, destination, dates, participants, budget, devise, statut | V1 |
| `ai_conversations`, `ai_messages` | historique de l'assistant ; `proposal_json` + `proposal_status` (PENDING / CONFIRMED / DISMISSED) | V3 |
| `itinerary_days`, `activities` | journées et activités (lieu, GPS, heure, durée, coût, catégorie, statut SUGGESTED / CONFIRMED) | V2 |
| `expenses`, `expense_shares` | dépenses multi-devises et répartition par participant | V2 |
| `trip_members`, `invitations` | participants/rôles ; invitations par email ou code de partage (7 jours) | V4, FK en V5 |
| `notifications`, `device_tokens` | notifications in-app ; jetons FCM | V4, FK en V5 |
| `sync_log` | modifications hors ligne déjà appliquées (idempotence) | V5 |

Relations : un utilisateur crée plusieurs voyages · un voyage a plusieurs participants, journées, dépenses, invitations · une journée a plusieurs activités · une dépense est répartie entre plusieurs participants · un utilisateur a plusieurs conversations IA.
Formules : `Budget restant = Budget initial − Total des dépenses` · `Solde = Total payé − Part personnelle` (solde > 0 : doit recevoir ; < 0 : doit payer). Les montants sont calculés en centimes ; les remboursements sont minimisés.
