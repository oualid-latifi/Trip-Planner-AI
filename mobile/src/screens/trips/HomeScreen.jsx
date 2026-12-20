import { View, Text, TouchableOpacity, StyleSheet, ScrollView, StatusBar, Dimensions, } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import NotificationBell from '../../components/NotificationBell';
const { width } = Dimensions.get('window');
const CARD_W = width * 0.55;
// Raccourcis vers les vraies fonctionnalités de l'application.
const CATEGORIES = [
    { icon: 'add-circle-outline', label: 'Nouveau', color: '#E8623A', bg: '#FEE2E2', route: '/trips/new' },
    { icon: 'sparkles-outline', label: 'IA', color: '#7C3AED', bg: '#EDE9FE', route: '/ai/generate' },
    { icon: 'compass-outline', label: 'Idées', color: '#0F766E', bg: '#CCFBF1', route: '/ai/suggest' },
    { icon: 'briefcase-outline', label: 'Mes voyages', color: '#2563EB', bg: '#DBEAFE', route: '/(tabs)/trips' },
];
// Inspirations : un appui prépare l'itinéraire de cette destination avec l'assistant (aucun prix inventé).
const DESTINATIONS = [
    { name: 'Marrakech', tag: 'Médina, souks, jardins', color: '#B45309', accent: '#E8623A' },
    { name: 'Chefchaouen', tag: 'La ville bleue', color: '#1E3A5F', accent: '#3B82F6' },
    { name: 'Essaouira', tag: 'Plage et remparts', color: '#065F46', accent: '#10B981' },
    { name: 'Fès', tag: 'Histoire et artisanat', color: '#5B21B6', accent: '#8B5CF6' },
];
// Idées de voyages : un appui ouvre l'assistant avec destination et durée préremplies.
const IDEAS = [
    { tag: 'WEEK-END', title: 'Escapade en bord de mer à Essaouira', bg: '#1F2937', params: { destination: 'Essaouira', days: '3' } },
    { tag: 'CULTURE', title: 'Cinq jours entre médina et désert depuis Marrakech', bg: '#5B21B6', params: { destination: 'Marrakech', days: '5' } },
    { tag: 'BUDGET', title: 'Pas d\'idée ? Trouvez une destination selon votre budget', bg: '#0F766E', params: null, route: '/ai/suggest' },
];
export default function HomeScreen() {
    const { user } = useAuth();
    const router = useRouter();
    return (<View style={s.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAF9F6"/>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        {/* ── En-tête ── */}
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <Text style={s.sub}>Bonjour, {user?.firstName ?? 'voyageur'}</Text>
            <Text style={s.title}>Où partez-vous ?</Text>
          </View>
          <NotificationBell />
          <TouchableOpacity style={s.avatar} onPress={() => router.push('/(tabs)/profile')} activeOpacity={0.85}>
            <Text style={s.avatarTxt}>
              {(user?.firstName?.[0] ?? '?').toUpperCase()}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Barre de recherche ── */}
        <TouchableOpacity style={s.searchBar} onPress={() => router.push('/trips/new')} activeOpacity={0.8}>
          <Ionicons name="search-outline" size={18} color="#E8623A" style={{ marginRight: 10 }}/>
          <Text style={s.searchPlaceholder}>Où partez-vous ? Destination, dates, voyageurs</Text>
        </TouchableOpacity>

        {/* ── Catégories ── */}
        <View style={s.categories}>
          {CATEGORIES.map((c) => (<TouchableOpacity key={c.label} style={s.catItem} onPress={() => router.push(c.route)} activeOpacity={0.8}>
              <View style={[s.catIcon, { backgroundColor: c.bg }]}>
                <Ionicons name={c.icon} size={22} color={c.color}/>
              </View>
              <Text style={s.catLabel}>{c.label}</Text>
            </TouchableOpacity>))}
        </View>

        {/* ── Destinations populaires ── */}
        <View style={s.sectionRow}>
          <Text style={s.sectionTitle}>Inspirations</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/trips')}>
            <Text style={s.seeAll}>Mes voyages</Text>
          </TouchableOpacity>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.destRow}>
          {DESTINATIONS.map((d) => (<TouchableOpacity key={d.name} style={[s.destCard, { width: CARD_W, backgroundColor: d.color }]} onPress={() => router.push({ pathname: '/ai/generate', params: { destination: d.name } })} activeOpacity={0.88}>
              {/* Cercle décoratif */}
              <View style={[s.destCircle, { backgroundColor: d.accent }]}/>

              {/* Texte en bas */}
              <View style={s.destTextWrap}>
                <Text style={s.destName}>{d.name}</Text>
                <Text style={s.destPrice}>{d.tag}</Text>
              </View>
            </TouchableOpacity>))}
        </ScrollView>

        {/* ── Planifier ── */}
        <Text style={[s.sectionTitle, { paddingHorizontal: 20, marginBottom: 12 }]}>
          Planifier maintenant
        </Text>

        <TouchableOpacity style={s.actionCard} onPress={() => router.push('/trips/new')} activeOpacity={0.85}>
          <View style={[s.actionIcon, { backgroundColor: '#FEE2E2' }]}>
            <Ionicons name="add-circle" size={26} color="#E8623A"/>
          </View>
          <View style={s.actionText}>
            <Text style={s.actionTitle}>Nouveau voyage</Text>
            <Text style={s.actionDesc}>Créez votre itinéraire personnalisé</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#D1D5DB"/>
        </TouchableOpacity>

        <TouchableOpacity style={s.actionCard} onPress={() => router.push('/(tabs)/ai')} activeOpacity={0.85}>
          <View style={[s.actionIcon, { backgroundColor: '#EDE9FE' }]}>
            <Ionicons name="sparkles" size={24} color="#7C3AED"/>
          </View>
          <View style={s.actionText}>
            <Text style={s.actionTitle}>Assistant IA</Text>
            <Text style={s.actionDesc}>Générez un itinéraire avec Gemini</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#D1D5DB"/>
        </TouchableOpacity>

        {/* ── Idées du moment (chaque carte ouvre la génération IA préremplie) ── */}
        <Text style={[s.sectionTitle, { paddingHorizontal: 20, marginBottom: 12, marginTop: 8 }]}>
          Idées du moment
        </Text>

        {IDEAS.map((i) => (<TouchableOpacity key={i.title} style={[s.offerCard, { backgroundColor: i.bg }]} activeOpacity={0.88} onPress={() => router.push(i.route ? i.route : { pathname: '/ai/generate', params: i.params })}>
            <Text style={s.offerTag}>{i.tag}</Text>
            <Text style={s.offerTitle}>{i.title}</Text>
            <View style={s.offerArrowWrap}>
              <Ionicons name="arrow-forward" size={15} color="#fff"/>
            </View>
          </TouchableOpacity>))}

        <View style={{ height: 24 }}/>
      </ScrollView>
    </View>);
}
const s = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#FAF9F6' },
    content: { paddingBottom: 16 },
    // Header
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 52, paddingBottom: 16 },
    sub: { fontSize: 13, color: '#6B7280', fontWeight: '500' },
    title: { fontSize: 26, fontWeight: '800', color: '#111827', marginTop: 2 },
    avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E8623A', justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
    avatarTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
    // Search
    searchBar: { marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 50, marginBottom: 24, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
    searchPlaceholder: { color: '#9CA3AF', fontSize: 14 },
    // Categories
    categories: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 28 },
    catItem: { alignItems: 'center', flex: 1 },
    catIcon: { width: 54, height: 54, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 7 },
    catLabel: { fontSize: 12, fontWeight: '600', color: '#374151' },
    // Section
    sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 },
    sectionTitle: { fontSize: 17, fontWeight: '800', color: '#111827' },
    seeAll: { fontSize: 13, fontWeight: '600', color: '#E8623A' },
    // Destinations
    destRow: { paddingLeft: 20, paddingRight: 8, paddingBottom: 4, marginBottom: 24 },
    destCard: { height: 140, borderRadius: 20, marginRight: 12, overflow: 'hidden', justifyContent: 'flex-end' },
    destCircle: { position: 'absolute', width: 90, height: 90, borderRadius: 45, top: 10, right: 10, opacity: 0.4 },
    destTextWrap: { padding: 14, backgroundColor: 'rgba(255,255,255,0.85)', borderTopLeftRadius: 14, borderTopRightRadius: 14 },
    destName: { color: '#111827', fontSize: 15, fontWeight: '800' },
    destPrice: { color: '#6B7280', fontSize: 12, marginTop: 2 },
    // Action cards
    actionCard: { marginHorizontal: 20, backgroundColor: '#fff', borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', marginBottom: 10, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
    actionIcon: { width: 46, height: 46, borderRadius: 13, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    actionText: { flex: 1 },
    actionTitle: { fontSize: 14, fontWeight: '700', color: '#111827' },
    actionDesc: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
    // Offers
    offerCard: { marginHorizontal: 20, borderRadius: 18, padding: 18, marginBottom: 10 },
    offerTag: { color: '#E8623A', fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginBottom: 8 },
    offerTitle: { color: '#fff', fontSize: 16, fontWeight: '700', lineHeight: 22, marginBottom: 14 },
    offerArrowWrap: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
});
