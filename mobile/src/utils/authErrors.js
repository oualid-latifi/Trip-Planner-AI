/** Le jeton n'est réellement invalide que si le serveur répond 401/403 ; une panne réseau ou un 5xx n'en est pas une. */
export const isAuthRejected = (error) => [401, 403].includes(error?.response?.status);
