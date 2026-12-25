import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palette, useResponsive } from '../../src/ui';

function tabIcon(active, inactive) {
    return ({ color, focused }) => (<Ionicons name={focused ? active : inactive} size={22} color={color}/>);
}

export default function TabsLayout() {
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsive();
    // Écran large : navigation latérale ; téléphone et tablette : barre du bas (hauteur adaptée aux zones système).
    return (<Tabs screenOptions={{
            headerShown: false,
            tabBarPosition: isDesktop ? 'left' : 'bottom',
            tabBarVariant: isDesktop ? 'material' : 'uikit',
            tabBarActiveTintColor: palette.accentStrong,
            tabBarInactiveTintColor: palette.textMuted,
            tabBarStyle: isDesktop
                ? { backgroundColor: palette.surface, borderRightColor: palette.border, width: 220, minWidth: 220, maxWidth: 220 }
                : {
                    backgroundColor: palette.surface,
                    borderTopWidth: 0,
                    elevation: 16,
                    shadowColor: '#1E3A5F',
                    shadowOffset: { width: 0, height: -4 },
                    shadowOpacity: 0.08,
                    shadowRadius: 12,
                    height: 68 + insets.bottom,
                    paddingBottom: Math.max(insets.bottom, 10),
                    paddingTop: 8,
                },
            tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
        }}>
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: tabIcon('home', 'home-outline'), tabBarAccessibilityLabel: 'Accueil' }}/>
      <Tabs.Screen name="trips" options={{ title: 'Voyages', tabBarIcon: tabIcon('airplane', 'airplane-outline'), tabBarAccessibilityLabel: 'Mes voyages' }}/>
      <Tabs.Screen name="ai" options={{ title: 'Assistant IA', tabBarIcon: tabIcon('sparkles', 'sparkles-outline'), tabBarAccessibilityLabel: 'Assistant IA' }}/>
      <Tabs.Screen name="expenses" options={{ title: 'Dépenses', tabBarIcon: tabIcon('wallet', 'wallet-outline'), tabBarAccessibilityLabel: 'Dépenses' }}/>
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: tabIcon('person', 'person-outline'), tabBarAccessibilityLabel: 'Profil' }}/>
    </Tabs>);
}
