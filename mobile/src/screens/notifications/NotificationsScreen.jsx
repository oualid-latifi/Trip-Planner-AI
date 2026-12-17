import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { collabErrorMessage, notificationsApi } from '../../services/api/collabApi';
import { registerForPush } from '../../services/notifications/pushNotifications';

const ICONS = {
  INVITATION: 'person-add-outline',
  ITINERARY_UPDATED: 'map-outline',
  EXPENSE_ADDED: 'wallet-outline',
  BUDGET_EXCEEDED: 'warning-outline',
  ACTIVITY_REMINDER: 'alarm-outline',
  TRIP_UPDATED: 'airplane-outline',
};

/** Centre de notifications (§4.9). */
export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setItems(await notificationsApi.list()); }
    catch (e) { Alert.alert('Erreur', collabErrorMessage(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); registerForPush(); }, [load]);

  const open = async (n) => {
    if (!n.read) {
      setItems((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      notificationsApi.markRead(n.id).catch(() => {});
    }
    if (n.type === 'INVITATION' && /invite|invitation/i.test(n.title) && !/accept|rejoint|refus/i.test(n.title + n.message)) router.push('/invitations');
    else if (n.tripId) router.push(`/trips/${n.tripId}`);
  };

  const readAll = async () => {
    try { await notificationsApi.markAllRead(); setItems((l) => l.map((x) => ({ ...x, read: true }))); }
    catch (e) { Alert.alert('Erreur', collabErrorMessage(e)); }
  };

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: true, title: 'Notifications',
        headerRight: () => <TouchableOpacity onPress={readAll}><Text style={styles.headerAction}>Tout lire</Text></TouchableOpacity> }} />
      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color="#1E3A5F" /> : (
        <FlatList
          data={items}
          keyExtractor={(n) => String(n.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={items.length === 0 ? styles.emptyWrap : { padding: 12 }}
          ListEmptyComponent={<Text style={styles.empty}>Aucune notification</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={[styles.card, !item.read && styles.unread]} onPress={() => open(item)}>
              <Ionicons name={ICONS[item.type] ?? 'notifications-outline'} size={22} color={item.type === 'BUDGET_EXCEEDED' ? '#B91C1C' : '#1E3A5F'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.message}>{item.message}</Text>
                <Text style={styles.date}>{new Date(item.createdAt).toLocaleString('fr-FR')}</Text>
              </View>
              {!item.read && <View style={styles.dot} />}
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  headerAction: { color: '#E8623A', fontWeight: '600', marginRight: 8 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { color: '#9CA3AF' },
  card: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: '#fff', padding: 14, borderRadius: 12, marginBottom: 8 },
  unread: { borderLeftWidth: 4, borderLeftColor: '#E8623A' },
  title: { fontWeight: '700', color: '#111827' },
  message: { color: '#374151', marginTop: 2 },
  date: { color: '#9CA3AF', fontSize: 11, marginTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#E8623A', marginTop: 4 },
});
