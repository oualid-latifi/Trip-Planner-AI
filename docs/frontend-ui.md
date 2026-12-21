# Interface mobile et web : système de design

Application Expo Router (JavaScript) pour Android, iOS et navigateur. Textes en français.

## Système de design (`mobile/src/ui/`)

- `theme.js` : jetons uniques (couleurs sémantiques, espacements, rayons, typographie, ombres, points de rupture). Le corail d'origine `#E8623A` (contraste 3,4:1) reste réservé aux décors ; le texte et les boutons utilisent `accentStrong` `#C8481E` (4,8:1). Texte secondaire `#5B6675` (5,4:1 sur le fond).
- `components.jsx` : `Page` (largeur maximale centrée), `Button`, `IconButton`, `TextField`, `Chip`, `Badge`, `Card`, `Loading`, `EmptyState`, `ErrorState`, `Notice`, `CityImage`.
- `feedback.jsx` : toasts et boîtes de dialogue. Sur le web, `Alert.alert` (sans boutons dans un navigateur) est redirigé vers une vraie boîte de dialogue accessible (Échap = annuler).
- `DateField.jsx` / `DateField.web.jsx` : sélecteur natif sur mobile, `<input type="date">` sur le web.
- `useResponsive.js` : dimensions réactives (`useWindowDimensions`), colonnes de grille, `useReducedMotion`.
- `src/utils/format.js` expose toujours `colors`, désormais dérivé des jetons.

Mode sombre : non fourni (interface claire uniquement, `userInterfaceStyle: light`) pour ne pas livrer un thème sombre incomplet.

## Responsive

- Téléphone (320–430 px) : barre d'onglets en bas, hauteur adaptée aux zones système.
- Tablette (≥ 768 px) : grilles à 2–4 colonnes, contenu centré (`Page`).
- Ordinateur (≥ 1100 px) : navigation latérale à gauche, contenu limité à 1180 px de large.

## Photos de villes

Quatre photos locales (800 px, ~150–300 Ko) de Wikimedia Commons, licence CC BY-SA 4.0 : Marrakech, Chefchaouen, Essaouira, Fès. Sources, auteurs et licence : `mobile/assets/images/destinations/CREDITS.md` ; crédit affiché dans l'app (Profil › Crédits photos). Voile sombre pour la lisibilité, texte alternatif, repli (icône) si l'image ne charge pas. Aucune image distante, aucune clé d'API.

Ajouter une ville : vérifier la licence sur Commons, copier l'image, ajouter l'entrée dans `src/ui/cityImages.js` et `src/ui/cityKey.js`.

## Session et stockage du jeton

- Mobile : `expo-secure-store` (Keychain / Keystore).
- Web : `sessionStorage` (supprimé à la fermeture de l'onglet, survit au rechargement). Pas de cookie : le contrat du Backend (en-tête `Bearer`) est inchangé. Risque résiduel : une faille XSS pourrait lire le jeton ; il faut donc ne jamais injecter de HTML non échappé.
- Le jeton n'est effacé que si le serveur répond 401/403. Une panne réseau ou un 5xx conserve la session et affiche « session conservée hors ligne ».

## Limites sur le web

- Pas de cache SQLite ni de file de modifications hors ligne (`expo-sqlite` demande une configuration WebAssembly) : les écritures sans réseau échouent avec un message explicite au lieu d'être perdues.
- Carte : `react-native-maps` n'existe pas dans un navigateur ; `TripMapScreen.web.jsx` affiche une carte OpenStreetMap intégrée et la liste des étapes avec liens d'itinéraire. Pas de position GPS.
- Notifications push : mobile uniquement.

## Commandes

```bash
cd mobile
npm test                 # tests unitaires (node:test) : validation, répartition des dépenses, dates, session
npx expo start --web     # navigateur (le Backend doit tourner sur le port 8080 de la même machine)
npx expo export --platform web
npx expo export --platform android
```
