// Navigateur : pas de coffre sécurisé. Le jeton est gardé dans sessionStorage (et non localStorage) :
// il disparaît à la fermeture de l'onglet, ce qui limite l'exposition en cas de faille XSS ou d'ordinateur partagé.
// Un rechargement de la page conserve la session. Aucun cookie : le contrat du Backend (Bearer) reste inchangé.
const store = () => (typeof window !== 'undefined' ? window.sessionStorage : null);

export const tokenStore = {
  getToken: async () => store()?.getItem('auth_token') ?? null,
  setToken: async (v) => { store()?.setItem('auth_token', v); },
  getUser: async () => {
    try { return JSON.parse(store()?.getItem('auth_user') ?? 'null'); } catch { return null; }
  },
  setUser: async (u) => { store()?.setItem('auth_user', JSON.stringify(u)); },
  clear: async () => { store()?.removeItem('auth_token'); store()?.removeItem('auth_user'); },
};
