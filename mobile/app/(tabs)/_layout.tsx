import { Tabs } from 'expo-router';

export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="index" options={{ title: 'Accueil' }} />
      <Tabs.Screen name="trips" options={{ title: 'Voyages' }} />
      <Tabs.Screen name="ai" options={{ title: 'Assistant IA' }} />
      <Tabs.Screen name="expenses" options={{ title: 'Depenses' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
    </Tabs>
  );
}
