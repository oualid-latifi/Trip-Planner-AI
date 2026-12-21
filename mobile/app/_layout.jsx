import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { FeedbackProvider, Loading, palette } from '../src/ui';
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
        const stopMonitor = startConnectivityMonitor();
        return stopMonitor;
    }, []);
    useEffect(() => {
        if (!token)
            return undefined;
        // connecté : notifications push et synchronisation initiale
        registerForPush();
        syncNow();
        const stopTap = addNotificationTapListener((path) => router.push(path));
        return () => { stopTap(); };
    }, [token]);
    if (loading)
        return <Loading label="Ouverture de la session…" style={{ flex: 1 }}/>;
    return (<>
      <OfflineBanner />
      <Stack screenOptions={{ headerShown: false, headerTintColor: palette.primary, headerTitleStyle: { fontWeight: '700' }, contentStyle: { backgroundColor: palette.background } }}/>
    </>);
}
export default function RootLayout() {
    // Sur le web, l'application est centrée avec une largeur maximale pour ne pas étirer les écrans mobiles.
    const web = Platform.OS === 'web';
    return (<AuthProvider>
      <FeedbackProvider>
        <View style={{ flex: 1, backgroundColor: web ? '#E4E9F0' : palette.background }}>
          <View style={{ flex: 1, backgroundColor: palette.background, ...(web ? { width: '100%', maxWidth: 1180, alignSelf: 'center' } : {}) }}>
            <RootNavigator />
          </View>
        </View>
      </FeedbackProvider>
    </AuthProvider>);
}
