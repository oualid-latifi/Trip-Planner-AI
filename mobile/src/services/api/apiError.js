/** Message clair pour l'utilisateur à partir d'une erreur axios (réseau, serveur ou validation). */
export function apiError(e, fallback = 'Une erreur est survenue.') {
  if (!e?.response) {
    if (e?.code === 'ECONNABORTED') return 'Le serveur met trop de temps à répondre. Réessayez dans un instant.';
    return 'Serveur injoignable. Vérifiez votre connexion Wi-Fi (téléphone et ordinateur sur le même réseau) et que le serveur est démarré.';
  }
  const { status, data } = e.response;
  if (status === 429) return 'Trop de requêtes. Patientez une minute avant de réessayer.';
  if (status >= 500) return data?.message ?? 'Le serveur a rencontré un problème. Réessayez plus tard.';
  return data?.message ?? fallback;
}
