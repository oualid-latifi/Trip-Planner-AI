import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import OfflineBanner from '../src/components/OfflineBanner';
import { installOfflineCache } from '../src/services/sync/offlineCache';
import { startConnectivityMonitor, syncNow } from '../src/services/sync/syncService';
import { addNotificationTapListener, registerForPush } from '../src/services/notifications/pushNotifications';
installOfflineCache();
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
    useEffect(() => {
        if (!token)
            return undefined;
        // connecté : notifications push, détection de la connexion et synchronisation initiale
        registerForPush();
        syncNow();
        const stopMonitor = startConnectivityMonitor();
        const stopTap = addNotificationTapListener((path) => router.push(path));
        return () => { stopMonitor(); stopTap(); };
    }, [token]);
    return (<>
      <OfflineBanner />
      <Stack screenOptions={{ headerShown: false }}/>
    </>);
}
export default function RootLayout() {
    return (<AuthProvider>
      <RootNavigator />
    </AuthProvider>);
}
