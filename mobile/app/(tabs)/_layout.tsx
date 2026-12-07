import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

const PRIMARY  = '#E8623A';
const INACTIVE = '#9CA3AF';

type IoniconsName = React.ComponentProps<typeof Ionicons>['name'];

function tabIcon(active: IoniconsName, inactive: IoniconsName) {
  return ({ color, focused }: { color: string; focused: boolean }) => (
    <Ionicons name={focused ? active : inactive} size={22} color={color} />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown:             false,
        tabBarActiveTintColor:   PRIMARY,
        tabBarInactiveTintColor: INACTIVE,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor:  '#F3F4F6',
          borderTopWidth:  1,
          height:          64,
          paddingBottom:   10,
          paddingTop:       6,
          elevation:        12,
          shadowColor:     '#000',
          shadowOffset:    { width: 0, height: -3 },
          shadowOpacity:   0.07,
          shadowRadius:    10,
        },
        tabBarLabelStyle: {
          fontSize:   11,
          fontWeight: '600',
          marginTop:   2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Accueil',   tabBarIcon: tabIcon('home',         'home-outline') }}
      />
      <Tabs.Screen
        name="trips"
        options={{ title: 'Explorer',  tabBarIcon: tabIcon('compass',      'compass-outline') }}
      />
      <Tabs.Screen
        name="ai"
        options={{ title: 'Voyages',   tabBarIcon: tabIcon('bookmark',     'bookmark-outline') }}
      />
      <Tabs.Screen
        name="expenses"
        options={{ title: 'Dépenses',  tabBarIcon: tabIcon('wallet',       'wallet-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profil',    tabBarIcon: tabIcon('person',       'person-outline') }}
      />
    </Tabs>
  );
}
