import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { tripsApi } from '../../services/api/tripsApi';
import NotificationBell from '../../components/NotificationBell';
import { formatDate, todayIso } from '../../utils/format';
import { Badge, Button, Card, CityImage, CITY_IMAGES, CITY_KEYS, Page, cityKeyFor, font, palette, radius, space, useResponsive } from '../../ui';

// Raccourcis vers les vraies fonctionnalités de l'application.
const SHORTCUTS = [
  { icon: 'add-circle-outline', label: 'Nouveau voyage', route: '/trips/new' },
  { icon: 'sparkles-outline', label: 'Générer avec l’IA', route: '/ai/generate' },
  { icon: 'compass-outline', label: 'Idées selon budget', route: '/ai/suggest' },
  { icon: 'briefcase-outline', label: 'Mes voyages', route: '/(tabs)/trips' },
];

const TAGLINES = {
  marrakech: 'Médina, souks et jardins',
  chefchaouen: 'La ville bleue du Rif',
  essaouira: 'Remparts, port et plages',
  fes: 'Histoire et artisanat',
};

// Idées de voyage : un appui ouvre l'assistant avec destination et durée préremplies (aucun prix inventé).
const IDEAS = [
  { tag: 'WEEK-END', title: 'Escapade en bord de mer à Essaouira', city: 'essaouira', params: { destination: 'Essaouira', days: '3' } },
  { tag: 'CULTURE', title: 'Cinq jours entre médina et jardins à Marrakech', city: 'marrakech', params: { destination: 'Marrakech', days: '5' } },
  { tag: 'BUDGET', title: 'Pas d’idée ? Trouvez une destination selon votre budget', city: null, route: '/ai/suggest' },
];

/** Prochain voyage à venir (ou en cours), sinon null. */
function nextTrip(trips) {
  const today = todayIso();
  return [...trips]
    .filter((t) => (t.returnDate ?? t.departureDate ?? '9999') >= today)
    .sort((a, b) => String(a.departureDate ?? '9999').localeCompare(String(b.departureDate ?? '9999')))[0] ?? null;
}

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isTablet, isDesktop, width } = useResponsive();
  const [trip, setTrip] = useState(undefined);   // undefined = chargement, null = aucun voyage

  useFocusEffect(useCallback(() => {
    let alive = true;
    tripsApi.list().then((r) => alive && setTrip(nextTrip(r.data.data ?? []))).catch(() => alive && setTrip(null));
    return () => { alive = false; };
  }, []));

  const gap = space.md;
  const inner = Math.min(width, 1080) - space.lg * 2 - (isDesktop ? 220 : 0);
  const cols = isTablet ? 4 : 2;
  const cardW = Math.floor((inner - gap * (cols - 1)) / cols);
  const ideaCols = isTablet ? 3 : 1;
  const ideaW = ideaCols === 1 ? '100%' : Math.floor((inner - gap * (ideaCols - 1)) / ideaCols);

  const openTrip = () => router.push(`/trips/${trip.id}`);
  const cityOfTrip = trip ? cityKeyFor(trip.destination) : null;

  return (
    <Page>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.xxl }}>
        {/* En-tête */}
        <View style={[styles.header, { paddingTop: insets.top + space.lg }]}>
          <View style={{ flex: 1 }}>
            <Text style={[font.small, { color: palette.textMuted }]}>Bonjour, {user?.firstName ?? 'voyageur'}</Text>
            <Text accessibilityRole="header" style={[isTablet ? font.display : font.title, { color: palette.text }]}>Où partez-vous ?</Text>
          </View>
          <NotificationBell />
          <Pressable onPress={() => router.push('/(tabs)/profile')} accessibilityRole="button" accessibilityLabel="Ouvrir mon profil"
            style={({ focused }) => [styles.avatar, focused && styles.focus]}>
            <Text style={styles.avatarText}>{(user?.firstName?.[0] ?? '?').toUpperCase()}</Text>
          </Pressable>
        </View>

        <View style={{ paddingHorizontal: space.lg }}>
          {/* Recherche → création */}
          <Pressable onPress={() => router.push('/trips/new')} accessibilityRole="button" accessibilityLabel="Planifier un voyage"
            accessibilityHint="Ouvre le formulaire de création de voyage"
            style={({ focused }) => [styles.search, focused && styles.focus]}>
            <Ionicons name="search-outline" size={20} color={palette.accentStrong} />
            <Text style={[font.body, { color: palette.textMuted, flex: 1 }]} numberOfLines={1}>Destination, dates, voyageurs…</Text>
          </Pressable>

          {/* Prochaine action utile */}
          {trip === undefined ? null : trip ? (
            <Pressable onPress={openTrip} accessibilityRole="button" accessibilityLabel={`Prochain voyage : ${trip.title}, ${trip.destination}`}
              style={({ focused }) => [{ marginBottom: space.xl }, focused && styles.focus]}>
              <CityImage cityKey={cityOfTrip} height={isTablet ? 190 : 160} radiusSize={radius.xl}>
                <Badge label="PROCHAIN VOYAGE" tone="accent" style={{ marginBottom: space.xs }} />
                <Text style={[font.title, { color: '#fff' }]} numberOfLines={1}>{trip.title}</Text>
                <Text style={[font.small, { color: '#fff' }]} numberOfLines={1}>
                  {trip.destination}{trip.departureDate ? ` · ${formatDate(trip.departureDate)}` : ''}
                </Text>
              </CityImage>
            </Pressable>
          ) : (
            <Card style={styles.nextEmpty}>
              <Ionicons name="airplane-outline" size={28} color={palette.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[font.heading, { color: palette.text }]}>Aucun voyage à venir</Text>
                <Text style={[font.small, { color: palette.textMuted }]}>Créez-en un ou laissez l’assistant vous proposer un programme.</Text>
              </View>
              <Button title="Créer" compact onPress={() => router.push('/trips/new')} />
            </Card>
          )}

          {/* Raccourcis */}
          <View style={styles.shortcuts}>
            {SHORTCUTS.map((s) => (
              <Pressable key={s.label} onPress={() => router.push(s.route)} accessibilityRole="button" accessibilityLabel={s.label}
                style={({ pressed, focused }) => [styles.shortcut, pressed && { opacity: 0.85 }, focused && styles.focus]}>
                <View style={styles.shortcutIcon}><Ionicons name={s.icon} size={24} color={palette.primary} /></View>
                <Text style={[font.caption, { color: palette.text, textAlign: 'center' }]}>{s.label}</Text>
              </Pressable>
            ))}
          </View>

          {/* Inspirations (photos de villes) */}
          <View style={styles.sectionRow}>
            <Text accessibilityRole="header" style={[font.heading, { color: palette.text }]}>Inspirations</Text>
            <Pressable onPress={() => router.push('/ai/suggest')} accessibilityRole="link" accessibilityLabel="Voir plus d’idées" style={styles.linkTap}>
              <Text style={[font.bodyStrong, { color: palette.accentStrong }]}>Plus d’idées</Text>
            </Pressable>
          </View>
          <View style={styles.grid}>
            {CITY_KEYS.map((key) => (
              <Pressable key={key} onPress={() => router.push({ pathname: '/ai/generate', params: { destination: CITY_IMAGES[key].name } })}
                accessibilityRole="button" accessibilityLabel={`${CITY_IMAGES[key].name} : préparer un itinéraire avec l’assistant`}
                style={({ pressed, focused }) => [{ width: cardW }, pressed && { opacity: 0.9 }, focused && styles.focus]}>
                <CityImage cityKey={key} height={cardW * 1.05}>
                  <Text style={[font.heading, { color: '#fff' }]}>{CITY_IMAGES[key].name}</Text>
                  <Text style={[font.caption, { color: '#fff' }]} numberOfLines={2}>{TAGLINES[key]}</Text>
                </CityImage>
              </Pressable>
            ))}
          </View>

          {/* Idées du moment */}
          <Text accessibilityRole="header" style={[font.heading, { color: palette.text, marginTop: space.xl, marginBottom: space.md }]}>Idées du moment</Text>
          <View style={styles.grid}>
            {IDEAS.map((idea) => (
              <Pressable key={idea.title} onPress={() => router.push(idea.route ?? { pathname: '/ai/generate', params: idea.params })}
                accessibilityRole="button" accessibilityLabel={idea.title}
                style={({ pressed, focused }) => [{ width: ideaW }, pressed && { opacity: 0.9 }, focused && styles.focus]}>
                <CityImage cityKey={idea.city} height={110} plain overlay={idea.city ? 0.5 : 0.1}
                  style={!idea.city ? { backgroundColor: palette.primary } : null}>
                  <Text style={[font.caption, { color: '#FFD9CB', letterSpacing: 1 }]}>{idea.tag}</Text>
                  <Text style={[font.bodyStrong, { color: '#fff' }]} numberOfLines={2}>{idea.title}</Text>
                </CityImage>
              </Pressable>
            ))}
          </View>

          <Text style={[font.caption, { color: palette.textMuted, marginTop: space.xl }]}>
            Photos : Wikimedia Commons, CC BY-SA 4.0 — détail des auteurs dans Profil › Crédits photos.
          </Text>
        </View>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: palette.accentStrong, alignItems: 'center', justifyContent: 'center', marginLeft: space.xs },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: palette.surface, borderRadius: radius.lg, paddingHorizontal: space.lg, minHeight: 52, marginBottom: space.lg, borderWidth: 1, borderColor: palette.border },
  nextEmpty: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xl },
  shortcuts: { flexDirection: 'row', gap: space.sm, marginBottom: space.xl },
  shortcut: { flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.sm, minHeight: 88 },
  shortcutIcon: { width: 54, height: 54, borderRadius: radius.lg, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md },
  linkTap: { minHeight: 44, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  focus: { outlineWidth: 3, outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2 },
});
