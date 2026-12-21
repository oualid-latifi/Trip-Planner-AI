import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tripsApi } from '../../services/api/tripsApi';
import { apiError } from '../../services/api/apiError';
import { Badge, Chip, CityImage, EmptyState, ErrorState, IconButton, Loading, Page, cityKeyFor, font, palette, radius, shadow, space, useResponsive } from '../../ui';

const FILTERS = [['ALL', 'Tous'], ['UPCOMING', 'À venir'], ['ONGOING', 'En cours'], ['PAST', 'Terminés'], ['ARCHIVED', 'Archivés']];
const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (iso) => parse(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

/** Phase réelle du voyage, calculée à partir des dates (le statut serveur n'évolue pas tout seul). */
function phase(t) {
  if (t.status === 'ARCHIVED') return { key: 'ARCHIVED', label: 'Archivé', tone: 'warning' };
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const start = parse(t.departureDate), end = parse(t.returnDate);
  if (now < start) { const n = Math.round((start - now) / 86400000); return { key: 'UPCOMING', label: n === 1 ? 'Demain' : `Dans ${n} j`, tone: 'info' }; }
  if (now <= end) return { key: 'ONGOING', label: 'En cours', tone: 'success' };
  return { key: 'PAST', label: 'Terminé', tone: 'neutral' };
}

export default function TripListScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { columns } = useResponsive();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');

  const load = useCallback(async () => {
    try {
      setError(null);
      setTrips((await tripsApi.list()).data.data);
    } catch (e) {
      setError(apiError(e, 'Impossible de charger vos voyages.'));
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  // À chaque retour sur l'écran (après création/modification/suppression), la liste se met à jour.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips
      .filter((t) => (filter === 'ALL' ? t.status !== 'ARCHIVED' : phase(t).key === filter))
      .filter((t) => !q || `${t.title} ${t.destination}`.toLowerCase().includes(q))
      .sort((a, b) => (a.departureDate < b.departureDate ? -1 : 1));
  }, [trips, query, filter]);

  const cols = Math.min(columns, 2);

  return (
    <Page>
      <View style={[styles.header, { paddingTop: insets.top + space.lg }]}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[font.title, { color: palette.text }]}>Mes voyages</Text>
          <Text style={[font.small, { color: palette.textMuted }]}>{trips.length} voyage{trips.length !== 1 ? 's' : ''}</Text>
        </View>
        <IconButton icon="add" label="Créer un voyage" color="#fff" onPress={() => router.push('/trips/new')} style={styles.add} />
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={18} color={palette.textMuted} />
        <TextInput style={styles.searchInput} value={query} onChangeText={setQuery} placeholder="Rechercher un voyage ou une destination"
          placeholderTextColor={palette.placeholder} returnKeyType="search" accessibilityLabel="Rechercher un voyage" />
        {query ? <IconButton icon="close-circle" label="Effacer la recherche" color={palette.textMuted} onPress={() => setQuery('')} /> : null}
      </View>
      <View style={{ minHeight: 48 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {FILTERS.map(([key, label]) => <Chip key={key} label={label} active={filter === key} onPress={() => setFilter(key)} />)}
        </ScrollView>
      </View>

      {loading ? <Loading label="Chargement de vos voyages…" style={{ flex: 1 }} /> : error && trips.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <FlatList
          key={cols}
          numColumns={cols}
          data={visible}
          keyExtractor={(t) => String(t.id)}
          columnWrapperStyle={cols > 1 ? { gap: space.md } : undefined}
          contentContainerStyle={visible.length === 0 ? { flexGrow: 1 } : styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} colors={[palette.primary]} />}
          ListHeaderComponent={error ? <Text accessibilityRole="alert" style={[font.small, { color: palette.danger, marginBottom: space.sm }]}>{error} Tirez pour réessayer.</Text> : null}
          ListEmptyComponent={trips.length === 0
            ? <EmptyState icon="airplane-outline" title="Aucun voyage" message="Créez votre premier voyage : dates, budget et participants, puis laissez l’assistant proposer un programme."
                actionLabel="Créer un voyage" onAction={() => router.push('/trips/new')} />
            : <EmptyState icon="search-outline" title="Aucun résultat" message="Essayez un autre filtre ou une autre recherche." />}
          renderItem={({ item }) => {
            const s = phase(item);
            return (
              <Pressable onPress={() => router.push(`/trips/${item.id}`)} accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${item.destination}, du ${fmt(item.departureDate)} au ${fmt(item.returnDate)}, ${s.label}`}
                style={({ pressed, focused }) => [styles.card, cols > 1 && { flex: 1 }, pressed && { opacity: 0.9 }, focused && styles.focus]}>
                <CityImage cityKey={cityKeyFor(item.destination)} height={96} radiusSize={0} overlay={0.28}>
                  <Badge label={s.label} tone={s.tone} />
                </CityImage>
                <View style={{ padding: space.md }}>
                  <Text style={[font.heading, { color: palette.text }]} numberOfLines={1}>{item.title}</Text>
                  <View style={styles.meta}>
                    <Ionicons name="location-outline" size={14} color={palette.textMuted} />
                    <Text style={[font.small, { color: palette.textMuted, flex: 1 }]} numberOfLines={1}>{item.destination}</Text>
                  </View>
                  <View style={styles.meta}>
                    <Ionicons name="calendar-outline" size={14} color={palette.textMuted} />
                    <Text style={[font.small, { color: palette.textMuted }]}>
                      {fmt(item.departureDate)} → {fmt(item.returnDate)} · {item.participantCount} pers.{item.budget != null ? ` · ${item.budget} ${item.currency}` : ''}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.md },
  add: { backgroundColor: palette.accentStrong, width: 48, height: 48, borderRadius: 24 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: palette.surface, marginHorizontal: space.lg, marginBottom: space.sm, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 48, borderWidth: 1, borderColor: palette.border },
  searchInput: { flex: 1, ...font.body, color: palette.text, minHeight: 44, outlineStyle: 'none' },
  filters: { paddingHorizontal: space.lg, gap: space.sm, alignItems: 'center', paddingVertical: 4 },
  list: { padding: space.lg, paddingBottom: space.xxl, gap: space.md },
  card: { backgroundColor: palette.surface, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  focus: { outlineWidth: 3, outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2 },
});
