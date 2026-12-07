import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert, RefreshControl, StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { tripsApi, TripDto } from '../../services/api/tripsApi';

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  PLANNED:   { label: 'Planifié',  color: '#1D4ED8', bg: '#DBEAFE' },
  ONGOING:   { label: 'En cours',  color: '#065F46', bg: '#D1FAE5' },
  COMPLETED: { label: 'Terminé',   color: '#374151', bg: '#F3F4F6' },
  ARCHIVED:  { label: 'Archivé',   color: '#92400E', bg: '#FEF3C7' },
};

export default function TripListScreen() {
  const router = useRouter();
  const [trips, setTrips]           = useState<TripDto[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await tripsApi.list();
      setTrips(res.data.data);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger les voyages.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1E3A5F" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#1E3A5F" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Mes voyages</Text>
          <Text style={styles.headerSub}>{trips.length} voyage{trips.length !== 1 ? 's' : ''}</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => router.push('/trips/new')} activeOpacity={0.85}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={trips}
        keyExtractor={t => String(t.id)}
        contentContainerStyle={trips.length === 0 ? styles.emptyContainer : styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={['#1E3A5F']} />}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons name="airplane-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Aucun voyage</Text>
            <Text style={styles.emptyDesc}>Créez votre premier voyage en appuyant sur +</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/trips/new')}>
              <Text style={styles.emptyBtnText}>Créer un voyage</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => {
          const s = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.PLANNED;
          return (
            <TouchableOpacity style={styles.card} onPress={() => router.push(`/trips/${item.id}` as any)} activeOpacity={0.85}>
              <View style={styles.cardTop}>
                <View style={styles.cardIconWrap}>
                  <Ionicons name="airplane" size={22} color="#1E3A5F" />
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                  <View style={styles.cardRow}>
                    <Ionicons name="location-outline" size={13} color="#6B7280" />
                    <Text style={styles.cardDest}>{item.destination}</Text>
                  </View>
                </View>
                <View style={[styles.badge, { backgroundColor: s.bg }]}>
                  <Text style={[styles.badgeText, { color: s.color }]}>{s.label}</Text>
                </View>
              </View>

              <View style={styles.cardBottom}>
                <View style={styles.cardMeta}>
                  <Ionicons name="calendar-outline" size={13} color="#9CA3AF" />
                  <Text style={styles.cardMetaText}>{item.departureDate} → {item.returnDate}</Text>
                </View>
                {item.budget != null && (
                  <View style={styles.cardMeta}>
                    <Ionicons name="wallet-outline" size={13} color="#9CA3AF" />
                    <Text style={styles.cardMetaText}>{item.budget} {item.currency}</Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#F3F4F6' },
  centered:      { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6' },
  header:        { backgroundColor: '#1E3A5F', paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle:   { color: '#fff', fontSize: 22, fontWeight: '800' },
  headerSub:     { color: '#93C5FD', fontSize: 13, marginTop: 2 },
  addBtn:        { width: 44, height: 44, borderRadius: 22, backgroundColor: '#3B82F6', justifyContent: 'center', alignItems: 'center' },
  list:          { padding: 16, paddingBottom: 32 },
  emptyContainer:{ flex: 1 },
  emptyWrap:     { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 },
  emptyTitle:    { fontSize: 18, fontWeight: '700', color: '#374151', marginTop: 16 },
  emptyDesc:     { fontSize: 14, color: '#9CA3AF', marginTop: 8, textAlign: 'center', paddingHorizontal: 40 },
  emptyBtn:      { backgroundColor: '#1E3A5F', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12, marginTop: 24 },
  emptyBtnText:  { color: '#fff', fontWeight: '700' },
  card:          { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6 },
  cardTop:       { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  cardIconWrap:  { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEF2FF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  cardInfo:      { flex: 1 },
  cardTitle:     { fontSize: 15, fontWeight: '700', color: '#1F2937' },
  cardRow:       { flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 3 },
  cardDest:      { fontSize: 13, color: '#6B7280' },
  badge:         { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText:     { fontSize: 11, fontWeight: '700' },
  cardBottom:    { flexDirection: 'row', gap: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  cardMeta:      { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardMetaText:  { fontSize: 12, color: '#9CA3AF' },
});
