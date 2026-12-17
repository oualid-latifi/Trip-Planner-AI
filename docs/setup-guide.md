# Guide d'installation

## Prérequis
JDK 17+ (JDK 25 utilisé), Maven 3.9+, Node.js 20+, Docker, un émulateur Android ou un téléphone avec Expo Go / un build de développement.

## 1. Base de données
```bash
docker compose up -d        # PostgreSQL 16 sur localhost:5432 (tripplanner / tripplanner)
```
Les tables (V1 à V5) sont créées automatiquement par Flyway au démarrage du backend.

Tout en conteneurs (base + API) : `JWT_SECRET=<secret-32-car> GEMINI_API_KEY=<clé> docker compose --profile full up -d --build`.

## 2. Backend
```bash
cd backend
cp .env.example .env        # puis exporter ces variables dans votre shell / IDE
mvn spring-boot:run
```
| Variable | Rôle |
|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | PostgreSQL |
| `JWT_SECRET` | secret JWT (≥ 32 caractères, **à changer en production**) |
| `GEMINI_API_KEY` | clé Gemini — uniquement côté backend, jamais dans l'application mobile |
| `GOOGLE_APPLICATION_CREDENTIALS` | chemin du compte de service Firebase (optionnel : sans lui, pas de push, les notifications restent visibles dans l'application) |

Sans `GEMINI_API_KEY`, les routes `/api/ai/*` répondent 502 « assistant IA non configuré » ; le reste fonctionne.

## 3. Application mobile
```bash
cd mobile
npm install
EXPO_PUBLIC_API_URL=http://10.0.2.2:8080 npx expo start     # 10.0.2.2 = l'hôte vu depuis l'émulateur Android
```
Sur téléphone physique, utiliser l'adresse IP locale de la machine. Google Maps (carte) demande une clé Maps dans `app.json` pour un build natif.
Les notifications push (FCM) et le mode hors ligne (SQLite) nécessitent un build de développement (pas Expo Go).

Variables de build (jamais versionnées) : `GOOGLE_MAPS_API_KEY` (carte) et `GOOGLE_SERVICES_FILE` (chemin de `google-services.json`, notifications push FCM) — lues par `mobile/app.config.js`.

## 4. APK Android
```bash
cd mobile && npx eas build:configure   # une fois (compte Expo requis)
npx eas build -p android --profile preview
```
