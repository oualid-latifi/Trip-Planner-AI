import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
function RootNavigator() {
    const { token, loading } = useAuth();
    const router = useRouter();
    const segments = useSegments();
    useEffect(() => {
        if (loading)
            return;
        const inAuthGroup = segments[0] === '(auth)';
        if (!token && !inAuthGroup) {
            // Déconnecté → aller au login
            router.replace('/(auth)/login');
        }
        else if (token && inAuthGroup) {
            // Déjà connecté → aller à l'accueil
            router.replace('/(tabs)');
        }
    }, [token, loading, segments]);
    return <Stack screenOptions={{ headerShown: false }}/>;
}
export default function RootLayout() {
    return (<AuthProvider>
      <RootNavigator />
    </AuthProvider>);
}
