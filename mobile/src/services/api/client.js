import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
// L'URL est celle du serveur, sans suffixe : les chemins de l'application commencent déjà par /api.
// Un ancien .env contenant « …:8080/api » reste accepté.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8080').replace(/\/+$/, '').replace(/\/api$/, '');
const client = axios.create({ baseURL: API_URL });
client.interceptors.request.use(async (config) => {
    const token = await SecureStore.getItemAsync('auth_token');
    if (token)
        config.headers.Authorization = `Bearer ${token}`;
    return config;
});
export default client;
