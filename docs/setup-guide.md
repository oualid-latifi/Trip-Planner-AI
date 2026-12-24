# Guide d'installation

## Prérequis
JDK 17+ (JDK 25 utilisé), Maven 3.9+, Node.js 20+, Docker, un émulateur Android ou un téléphone avec Expo Go / un build de développement.

## 1. Base de données
```bash
docker compose up -d        # PostgreSQL 16 sur localhost:5432 (tripplanner / tripplanner)
```
Les tables (V1 à V5) sont créées automatiquement par Flyway au démarrage du backend.

Tout en conteneurs (base + moteur IA + API) : `JWT_SECRET=<secret-32-car> AI_ENGINE_TOKEN=<jeton-long-aléatoire> docker compose --profile full up -d --build`.
Le premier démarrage du moteur charge le jeu de données et entraîne le classifieur (quelques minutes). Si votre volume `pgdata` existait déjà, la base `engine` n'est pas créée automatiquement : `docker compose down -v` (efface les données de test) ou `docker exec tripplanner-db psql -U tripplanner -c "CREATE DATABASE engine"`.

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
| `AI_ENGINE_URL` | URL du moteur IA interne (défaut `http://localhost:8000`) |
| `AI_ENGINE_TOKEN` | jeton interne partagé avec le moteur (`INTERNAL_TOKEN` côté moteur) — jamais dans l'application mobile |
| `GOOGLE_APPLICATION_CREDENTIALS` | compte de service Firebase (optionnel : sans lui, pas de push ; les notifications restent visibles dans l'application) |

### Activer l'assistant IA
Aucune clé externe. Démarrer le moteur (voir [ai-engine/README.md](../ai-engine/README.md)) :
```bash
cd ai-engine
python -m venv .venv && . .venv/bin/activate          # Windows : .venv\Scripts\activate
pip install -r requirements.txt -r requirements-ml.txt
cp .env.example .env                                   # mettre le même jeton que AI_ENGINE_TOKEN
python -m data_pipeline.load                           # charge data/dataset.json (SQLite en local)
python -m training.evaluate                            # entraîne le classifieur + écrit data/intent_report.md
python -m uvicorn app.main:app --port 8000
```
Sans moteur, les routes `/api/ai/*` répondent 502 « assistant IA momentanément indisponible » ; le reste de l'application fonctionne.

### Erreur Flyway « checksum mismatch » au démarrage
La base locale a été créée avec une ancienne version des migrations. En développement, recréez-la :
`docker compose down -v && docker compose up -d` (⚠ efface les données de test).

## 3. Application mobile
```bash
cd mobile
npm install
npx expo start -c      # l'application trouve toute seule le serveur sur l'ordinateur qui la sert (port 8080)      # 10.0.2.2 = l'hôte vu depuis un émulateur Android
```
Si besoin (réseau particulier), forcer l'adresse dans `mobile/.env` : `EXPO_PUBLIC_API_URL=http://<IP-du-PC>:8080` (sans `/api`), puis `npx expo start -c`.
Sur téléphone physique : même réseau Wi-Fi que le PC, IP locale du PC (`ipconfig`), port 8080 autorisé dans le pare-feu Windows. Google Maps (carte) demande une clé Maps dans `app.json` pour un build natif.
Les notifications push (FCM) et le mode hors ligne (SQLite) nécessitent un build de développement (pas Expo Go).

Variables de build (jamais versionnées) : `GOOGLE_MAPS_API_KEY` (carte) et `GOOGLE_SERVICES_FILE` (chemin de `google-services.json`, notifications push FCM) — lues par `mobile/app.config.js`.

## 4. APK Android
```bash
cd mobile && npx eas build:configure   # une fois (compte Expo requis)
npx eas build -p android --profile preview
```

## Dépannage : « Serveur injoignable » à l'inscription
1. Le **backend doit tourner sur votre PC** (`mvn spring-boot:run`, port 8080) avec PostgreSQL démarré (`docker compose up -d`). Le serveur n'est pas hébergé : chaque membre lance le sien.
2. Téléphone et PC sur le **même Wi-Fi** (pas de VPN, pas de « isolation des appareils » sur la box).
3. Pare-feu Windows : autoriser Java / le port 8080 sur le réseau privé.
4. Test : depuis le navigateur du téléphone, ouvrir `http://<IP-du-PC>:8080/api/auth/login` ; une réponse (même « 405 ») signifie que le serveur est joignable.
5. Relancer Expo avec `npx expo start -c` après tout changement de `.env`.

## Production : secret JWT
Le secret par défaut (`app.jwt.secret`) n'existe que dans le profil `dev` et est **public** dans le dépôt. En production, lancer avec `SPRING_PROFILES_ACTIVE=prod` et définir `JWT_SECRET` (≥ 32 caractères aléatoires) : sans cette variable, l'application refuse de démarrer.
