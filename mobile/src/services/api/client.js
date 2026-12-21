import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { getToken } from '../auth/tokenStorage';
// Adresse du serveur, sans suffixe : les chemins de l'application commencent déjà par /api.
//  1. EXPO_PUBLIC_API_URL (fichier mobile/.env) si elle est définie — un ancien « …:8080/api » reste accepté ;
//  2. sinon, l'ordinateur qui sert l'application (Metro) : le serveur y tourne sur le port 8080.
//     Cela fonctionne sans aucune configuration sur téléphone réel (même Wi-Fi) comme sur émulateur ;
//  3. en dernier recours, 10.0.2.2 (alias de l'ordinateur pour l'émulateur Android).
const devHost = (Constants.expoConfig?.hostUri ?? '').split(':')[0];
const webHost = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.hostname : '';
const fallback = webHost
    ? `${window.location.protocol}//${webHost}:8080`
    : devHost ? `http://${devHost}:8080` : 'http://10.0.2.2:8080';
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || fallback).replace(/\/+$/, '').replace(/\/api$/, '');
const client = axios.create({ baseURL: API_URL });
client.interceptors.request.use(async (config) => {
    const token = await getToken();
    if (token)
        config.headers.Authorization = `Bearer ${token}`;
    return config;
});
export default client;
