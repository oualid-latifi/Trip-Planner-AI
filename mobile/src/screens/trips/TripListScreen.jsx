import { useMemo, useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, RefreshControl, StatusBar, TextInput, ScrollView, } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { tripsApi } from '../../services/api/tripsApi';
import { apiError } from '../../services/api/apiError';

const FILTERS = [['ALL', 'Tous'], ['UPCOMING', 'À venir'], ['ONGOING', 'En cours'], ['PAST', 'Terminés'], ['ARCHIVED', 'Archivés']];
const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (iso) => parse(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
/** Phase réelle du voyage, calculée à partir des dates (le statut serveur n'évolue pas tout seul). */
function phase(t) {
    if (t.status === 'ARCHIVED') return { key: 'ARCHIVED', label: 'Archivé', color: '#92400E', bg: '#FEF3C7' };
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const start = parse(t.departureDate), end = parse(t.returnDate);
    if (now < start) { const n = Math.round((start - now) / 86400000); return { key: 'UPCOMING', label: n === 1 ? 'Demain' : `Dans ${n} j`, color: '#1D4ED8', bg: '#DBEAFE' }; }
    if (now <= end) return { key: 'ONGOING', label: 'En cours', color: '#065F46', bg: '#D1FAE5' };
    return { key: 'PAST', label: 'Terminé', color: '#374151', bg: '#F3F4F6' };
}
export default function TripListScreen() {
    const router = useRouter();
    const [trips, setTrips] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const load = useCallback(async () => {
        try {
            const res = await tripsApi.list();
            setTrips(res.data.data);
        }
        catch (e) {
            Alert.alert('Chargement impossible', apiError(e));
        }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);
    // À chaque retour sur l'écran (après création/modification/suppression), la liste se met à jour.
    useFocusEffect(useCallback(() => { load(); }, [load]));
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('ALL');
    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return trips
            .filter((t) => (filter === 'ALL' ? t.status !== 'ARCHIVED' : phase(t).key === filter))
            .filter((t) => !q || `${t.title} ${t.destination}`.toLowerCase().includes(q))
            .sort((a, b) => (a.departureDate < b.departureDate ? -1 : 1));
    }, [trips, query, filter]);
    if (loading) {
        return (<View style={styles.centered}>
        <ActivityIndicator size="large" color="#1E3A5F"/>
      </View>);
    }
    return (<View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#1E3A5F"/>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Mes voyages</Text>
          <Text style={styles.headerSub}>{trips.length} voyage{trips.length !== 1 ? 's' : ''}</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => router.push('/trips/new')} activeOpacity={0.85}>
          <Ionicons name="add" size={24} color="#fff"/>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color="#9CA3AF"/>
        <TextInput style={styles.searchInput} value={query} onChangeText={setQuery} placeholder="Rechercher un voyage ou une destination" returnKeyType="search"/>
        {query ? <TouchableOpacity onPress={() => setQuery('')}><Ionicons name="close-circle" size={18} color="#9CA3AF"/></TouchableOpacity> : null}
      </View>
      <View style={{ height: 44 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map(([key, label]) => (<TouchableOpacity key={key} onPress={() => setFilter(key)} style={[styles.filter, filter === key && styles.filterActive]}>
              <Text style={[styles.filterText, filter === key && { color: '#fff' }]}>{label}</Text>
            </TouchableOpacity>))}
        </ScrollView>
      </View>

      <FlatList data={visible} keyExtractor={t => String(t.id)} contentContainerStyle={visible.length === 0 ? styles.emptyContainer : styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={['#1E3A5F']}/>} ListEmptyComponent={<View style={styles.emptyWrap}>
            <Ionicons name="airplane-outline" size={64} color="#D1D5DB"/>
            <Text style={styles.emptyTitle}>{trips.length === 0 ? 'Aucun voyage' : 'Aucun résultat'}</Text>
            <Text style={styles.emptyDesc}>{trips.length === 0 ? 'Créez votre premier voyage en appuyant sur +' : 'Essayez un autre filtre ou une autre recherche.'}</Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/trips/new')}>
              <Text style={styles.emptyBtnText}>Créer un voyage</Text>
            </TouchableOpacity>
          </View>} renderItem={({ item }) => {
            const s = phase(item);
            return (<TouchableOpacity style={styles.card} onPress={() => router.push(`/trips/${item.id}`)} activeOpacity={0.85}>
              <View style={styles.cardTop}>
                <View style={styles.cardIconWrap}>
                  <Ionicons name="airplane" size={22} color="#1E3A5F"/>
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
                  <View style={styles.cardRow}>
                    <Ionicons name="location-outline" size={13} color="#6B7280"/>
                    <Text style={styles.cardDest}>{item.destination}</Text>
                  </View>
                </View>
                <View style={[styles.badge, { backgroundColor: s.bg }]}>
                  <Text style={[styles.badgeText, { color: s.color }]}>{s.label}</Text>
                </View>
              </View>

              <View style={styles.cardBottom}>
                <View style={styles.cardMeta}>
                  <Ionicons name="calendar-outline" size={13} color="#9CA3AF"/>
                  <Text style={styles.cardMetaText}>{fmt(item.departureDate)} → {fmt(item.returnDate)} · {item.participantCount} 👤</Text>
                </View>
                {item.budget != null && (<View style={styles.cardMeta}>
                    <Ionicons name="wallet-outline" size={13} color="#9CA3AF"/>
                    <Text style={styles.cardMetaText}>{item.budget} {item.currency}</Text>
                  </View>)}
              </View>
            </TouchableOpacity>);
        }}/>
    </View>);
}
const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#F3F4F6' },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6' },
    header: { backgroundColor: '#1E3A5F', paddingTop: 52, paddingBottom: 20, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
    headerSub: { color: '#93C5FD', fontSize: 13, marginTop: 2 },
    addBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#3B82F6', justifyContent: 'center', alignItems: 'center' },
    searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', margin: 12, marginBottom: 6, borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: '#E5E7EB' },
    searchInput: { flex: 1, paddingVertical: 10 },
    filters: { paddingHorizontal: 12, gap: 8, alignItems: 'center' },
    filter: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, backgroundColor: '#E5E7EB' },
    filterActive: { backgroundColor: '#1E3A5F' },
    filterText: { color: '#374151', fontWeight: '600', fontSize: 13 },
    list: { padding: 16, paddingBottom: 32 },
    emptyContainer: { flex: 1 },
    emptyWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 },
    emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151', marginTop: 16 },
    emptyDesc: { fontSize: 14, color: '#9CA3AF', marginTop: 8, textAlign: 'center', paddingHorizontal: 40 },
    emptyBtn: { backgroundColor: '#1E3A5F', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12, marginTop: 24 },
    emptyBtnText: { color: '#fff', fontWeight: '700' },
    card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6 },
    cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    cardIconWrap: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEF2FF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    cardInfo: { flex: 1 },
    cardTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937' },
    cardRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3, gap: 3 },
    cardDest: { fontSize: 13, color: '#6B7280' },
    badge: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
    badgeText: { fontSize: 11, fontWeight: '700' },
    cardBottom: { flexDirection: 'row', gap: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
    cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    cardMetaText: { fontSize: 12, color: '#9CA3AF' },
});
