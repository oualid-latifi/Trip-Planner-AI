import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { tripsApi } from '../../services/api/tripsApi';
import { apiError } from '../../services/api/apiError';
import { Badge, Button, Card, CityImage, ErrorState, Loading, Page, cityKeyFor, font, palette, space, useResponsive, useToast } from '../../ui';

const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const formatDate = (iso) => parse(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

function describeTrip(trip) {
  const start = parse(trip.departureDate), end = parse(trip.returnDate);
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const days = Math.round((end - start) / 86400000) + 1;
  if (trip.status === 'ARCHIVED') return { days, label: 'Archivé', tone: 'neutral' };
  if (now < start) { const n = Math.round((start - now) / 86400000); return { days, label: n === 1 ? 'Départ demain' : `Départ dans ${n} jours`, tone: 'info' }; }
  if (now <= end) return { days, label: 'En cours', tone: 'success' };
  return { days, label: 'Terminé', tone: 'neutral' };
}

const GROUPS = (id) => [
  { title: 'Organiser', items: [
    { icon: 'calendar-outline', label: 'Itinéraire', hint: 'Jours et activités', route: `/trips/${id}/itinerary` },
    { icon: 'map-outline', label: 'Carte', hint: 'Lieux sur la carte', route: `/trips/${id}/map` },
    { icon: 'sparkles-outline', label: 'Assistant IA', hint: 'Proposer ou modifier le programme', route: { pathname: '/chat/new', params: { tripId: id } } },
    { icon: 'people-outline', label: 'Participants', hint: 'Invitations et rôles', route: `/trips/${id}/members` },
  ] },
  { title: 'Argent', items: [
    { icon: 'wallet-outline', label: 'Budget', hint: 'Dépenses et répartition', route: `/trips/${id}/budget` },
    { icon: 'swap-horizontal-outline', label: 'Remboursements', hint: 'Qui doit quoi', route: `/trips/${id}/settlements` },
  ] },
];

export default function TripDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { isTablet } = useResponsive();
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTrip((await tripsApi.get(Number(id))).data.data);
    } catch (e) {
      setError(e?.response?.status === 404 ? 'Ce voyage est introuvable ou vous n’y avez plus accès.' : apiError(e, 'Impossible de charger ce voyage.'));
    } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const handleDelete = () => Alert.alert('Supprimer ce voyage ?', 'Le voyage, son itinéraire et ses dépenses seront supprimés pour tous les participants. Cette action est définitive.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: async () => {
      try { await tripsApi.delete(Number(id)); router.replace('/(tabs)/trips'); }
      catch (e) { toast.show(apiError(e, 'Suppression impossible.'), 'error'); }
    } },
  ]);

  const handleArchive = () => Alert.alert('Archiver ce voyage ?', 'Il sera rangé avec les voyages terminés. Vous pourrez toujours le consulter.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Archiver', onPress: async () => {
      setBusy(true);
      try {
        await tripsApi.archive(Number(id));
        setTrip((await tripsApi.get(Number(id))).data.data);
        toast.show('Voyage archivé.', 'success');
      } catch (e) { toast.show(apiError(e, 'Archivage impossible.'), 'error'); }
      finally { setBusy(false); }
    } },
  ]);

  if (loading) return <Loading label="Chargement du voyage…" style={{ flex: 1 }} />;
  if (error || !trip) {
    return (
      <Page>
        <Stack.Screen options={{ headerShown: true, title: 'Voyage' }} />
        <ErrorState message={error ?? 'Voyage introuvable.'} onRetry={load} />
      </Page>
    );
  }
  const info = describeTrip(trip);

  return (
    <Page maxWidth={900}>
      <Stack.Screen options={{ headerShown: true, title: trip.title }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}>
        <CityImage cityKey={cityKeyFor(trip.destination)} height={isTablet ? 240 : 200} overlay={0.5}>
          <Badge label={info.label} tone={info.tone} style={{ marginBottom: space.sm }} />
          <Text style={[font.title, { color: '#fff' }]} numberOfLines={2}>{trip.title}</Text>
          <Text style={[font.bodyStrong, { color: '#fff' }]}>{trip.destination}</Text>
          <Text style={[font.small, { color: '#fff', marginTop: 2 }]}>
            {formatDate(trip.departureDate)} → {formatDate(trip.returnDate)} · {info.days} jour{info.days > 1 ? 's' : ''} · {trip.participantCount} voyageur{trip.participantCount > 1 ? 's' : ''}{trip.budget != null ? ` · ${trip.budget} ${trip.currency}` : ''}
          </Text>
        </CityImage>

        {trip.description ? (
          <Card style={{ marginTop: space.lg }}>
            <Text accessibilityRole="header" style={[font.heading, { marginBottom: space.xs }]}>Notes</Text>
            <Text style={[font.body, { color: palette.text }]}>{trip.description}</Text>
          </Card>
        ) : null}

        {GROUPS(id).map((g) => (
          <View key={g.title}>
            <Text accessibilityRole="header" style={styles.group}>{g.title}</Text>
            <View style={styles.nav}>
              {g.items.map((it) => (
                <Pressable key={it.label} onPress={() => router.push(it.route)} accessibilityRole="button" accessibilityLabel={it.label}
                  accessibilityHint={it.hint}
                  style={({ pressed, focused }) => [styles.navBtn, isTablet && { width: '31.5%' }, pressed && { opacity: 0.85 }, focused && styles.focus]}>
                  <View style={styles.navIcon}><Ionicons name={it.icon} size={24} color={palette.primary} /></View>
                  <Text style={[font.bodyStrong, { color: palette.primary, textAlign: 'center' }]}>{it.label}</Text>
                  <Text style={[font.caption, { color: palette.textMuted, textAlign: 'center', fontWeight: '400' }]}>{it.hint}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}

        <Button title="Modifier le voyage" icon="create-outline" variant="accent" style={{ marginTop: space.xl }}
          onPress={() => router.push({ pathname: '/trips/new', params: { editId: id } })} />
        <View style={styles.row}>
          {trip.status !== 'ARCHIVED' ? <Button title="Archiver" icon="archive-outline" variant="secondary" onPress={handleArchive} loading={busy} style={{ flex: 1 }} /> : null}
          <Button title="Supprimer" icon="trash-outline" variant="danger" onPress={handleDelete} style={{ flex: 1 }} />
        </View>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  group: { ...font.caption, color: palette.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: space.xl, marginBottom: space.sm },
  nav: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  navBtn: { width: '47.8%', backgroundColor: palette.surface, borderRadius: 16, paddingVertical: space.lg, paddingHorizontal: space.sm, alignItems: 'center', gap: 4, borderWidth: 1, borderColor: palette.border, minHeight: 112 },
  navIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  row: { flexDirection: 'row', gap: space.md, marginTop: space.md },
  focus: { outlineWidth: 3, outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2 },
});
