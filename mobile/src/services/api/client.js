import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8080';
const client = axios.create({ baseURL: API_URL });
client.interceptors.request.use(async (config) => {
    const token = await SecureStore.getItemAsync('auth_token');
    if (token)
        config.headers.Authorization = `Bearer ${token}`;
    return config;
});
export default client;
