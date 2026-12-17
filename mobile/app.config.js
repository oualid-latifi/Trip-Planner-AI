// Complète app.json avec les secrets lus dans l'environnement (rien de sensible n'est versionné).
//   GOOGLE_MAPS_API_KEY  : clé Google Maps SDK pour Android (carte du voyage)
//   GOOGLE_SERVICES_FILE : chemin de google-services.json (Firebase Cloud Messaging)
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_FILE ? { googleServicesFile: process.env.GOOGLE_SERVICES_FILE } : {}),
    config: {
      ...(config.android?.config ?? {}),
      googleMaps: { apiKey: process.env.GOOGLE_MAPS_API_KEY ?? '' },
    },
  },
});
