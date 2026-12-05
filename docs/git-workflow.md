# Git workflow
- main = stable, develop = integration
- feature/auth-trips, feature/ai-assistant, feature/itinerary-budget, feature/collaboration-offline
- Toujours: git pull origin develop avant de commencer; PR vers develop; jamais push direct sur main.
- common/ (enums, BaseEntity, TripPermissionService) = modifie apres coordination.
