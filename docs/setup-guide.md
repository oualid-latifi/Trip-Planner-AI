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
cp .env.example .env        # puis remplir .env (jamais versionné)
mvn spring-boot:run
```
Le backend lit **`backend/.env` automatiquement** (profil `dev`), que vous le lanciez avec Maven ou depuis l'IDE : plus besoin de configurer des variables d'environnement à la main.

| Variable (`.env`) | Rôle |
|---|---|
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | PostgreSQL (valeurs par défaut = docker compose) |
| `JWT_SECRET` | secret JWT (≥ 32 caractères, **à changer en production**) |
| `GEMINI_API_KEY` | clé Gemini — uniquement côté backend, jamais dans l'application mobile |
| `GEMINI_MODEL` | optionnel, défaut `gemini-2.5-flash` |
| `GOOGLE_APPLICATION_CREDENTIALS` | compte de service Firebase (optionnel : sans lui, pas de push ; les notifications restent visibles dans l'application) |

### Activer l'assistant IA (chaque membre, sur sa machine)
1. Créer une clé gratuite : <https://aistudio.google.com/apikey>.
2. La mettre dans `backend/.env` : `GEMINI_API_KEY=AIza…` (ne jamais la committer ni la partager dans le chat).
3. Redémarrer le backend. Test : onglet **Assistant IA** → **Générer un voyage**.

Sans clé, les routes `/api/ai/*` répondent 502 « assistant IA non configuré » ; le reste de l'application fonctionne.

### Erreur Flyway « checksum mismatch » au démarrage
La base locale a été créée avec une ancienne version des migrations. En développement, recréez-la :
`docker compose down -v && docker compose up -d` (⚠ efface les données de test).

## 3. Application mobile
```bash
cd mobile
npm install
cp .env.example .env   # EXPO_PUBLIC_API_URL=http://<IP-du-PC>:8080  (sans /api)
npx expo start -c      # 10.0.2.2 = l'hôte vu depuis un émulateur Android
```
Sur téléphone physique : même réseau Wi-Fi que le PC, IP locale du PC (`ipconfig`), port 8080 autorisé dans le pare-feu Windows. Google Maps (carte) demande une clé Maps dans `app.json` pour un build natif.
Les notifications push (FCM) et le mode hors ligne (SQLite) nécessitent un build de développement (pas Expo Go).

Variables de build (jamais versionnées) : `GOOGLE_MAPS_API_KEY` (carte) et `GOOGLE_SERVICES_FILE` (chemin de `google-services.json`, notifications push FCM) — lues par `mobile/app.config.js`.

## 4. APK Android
```bash
cd mobile && npx eas build:configure   # une fois (compte Expo requis)
npx eas build -p android --profile preview
```
