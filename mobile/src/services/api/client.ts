import axios from 'axios';

export const API_URL: string = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8080/api';

let authToken: string | null = null;

/** Appelé par le module Authentification après connexion / déconnexion. */
export function setAuthToken(token: string | null): void {
  authToken = token;
}

const api = axios.create({ baseURL: API_URL, timeout: 15000 });

api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

export default api;
