import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator, } from 'react-native';
import { Stack, useRouter, useLocalSearchParams } from 'expo-router';
import { tripsApi } from '../../services/api/tripsApi';
export default function TripDetailScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [trip, setTrip] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        (async () => {
            try {
                const res = await tripsApi.get(Number(id));
                setTrip(res.data.data);
            }
            catch {
                Alert.alert('Erreur', 'Voyage introuvable.');
                router.back();
            }
            finally {
                setLoading(false);
            }
        })();
    }, [id]);
    const handleDelete = () => {
        Alert.alert('Supprimer', 'Confirmer la suppression de ce voyage ?', [
            { text: 'Annuler', style: 'cancel' },
            {
                text: 'Supprimer', style: 'destructive',
                onPress: async () => {
                    try {
                        await tripsApi.delete(Number(id));
                        router.replace('/(tabs)/trips');
                    }
                    catch {
                        Alert.alert('Erreur', 'Suppression échouée.');
                    }
                },
            },
        ]);
    };
    const handleArchive = async () => {
        try {
            await tripsApi.archive(Number(id));
            const res = await tripsApi.get(Number(id));
            setTrip(res.data.data);
            Alert.alert('Archivé', 'Le voyage a été archivé.');
        }
        catch {
            Alert.alert('Erreur', 'Archivage échoué.');
        }
    };
    if (loading || !trip)
        return <ActivityIndicator style={styles.center} size="large" color="#1E3A5F"/>;
    const info = describeTrip(trip);
    return (<ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      <Stack.Screen options={{ headerShown: true, title: trip.title }}/>
      <View style={styles.hero}>
        <Text style={styles.heroDest}>📍 {trip.destination}</Text>
        <Text style={styles.heroTitle}>{trip.title}</Text>
        <View style={[styles.badge, { backgroundColor: info.color }]}><Text style={styles.badgeText}>{info.label}</Text></View>
        <Text style={styles.heroDates}>{formatDate(trip.departureDate)}  →  {formatDate(trip.returnDate)}</Text>
        <Text style={styles.heroMeta}>{info.days} jour{info.days > 1 ? 's' : ''} · {trip.participantCount} voyageur{trip.participantCount > 1 ? 's' : ''}{trip.budget != null ? ` · ${trip.budget} ${trip.currency}` : ''}</Text>
      </View>

      {trip.description ? (<View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <Text style={styles.desc}>{trip.description}</Text>
        </View>) : null}

      <Text style={styles.groupTitle}>Organiser</Text>
      <View style={styles.nav}>
        <NavButton icon="🗓" label="Itinéraire" onPress={() => router.push(`/trips/${id}/itinerary`)}/>
        <NavButton icon="🗺" label="Carte" onPress={() => router.push(`/trips/${id}/map`)}/>
        <NavButton icon="✨" label="Assistant IA" onPress={() => router.push({ pathname: '/chat/new', params: { tripId: id } })}/>
        <NavButton icon="👥" label="Participants" onPress={() => router.push(`/trips/${id}/members`)}/>
      </View>
      <Text style={styles.groupTitle}>Argent</Text>
      <View style={styles.nav}>
        <NavButton icon="💰" label="Budget" onPress={() => router.push(`/trips/${id}/budget`)}/>
        <NavButton icon="💸" label="Remboursements" onPress={() => router.push(`/trips/${id}/settlements`)}/>
      </View>

      <TouchableOpacity style={styles.editBtn} onPress={() => router.push({ pathname: '/trips/new', params: { editId: id } })}>
        <Text style={styles.editBtnText}>✏️ Modifier le voyage</Text>
      </TouchableOpacity>
      <View style={styles.secondaryRow}>
        {trip.status !== 'ARCHIVED' && (<TouchableOpacity style={styles.archiveBtn} onPress={handleArchive}>
            <Text style={styles.secondaryText}>📦 Archiver</Text>
          </TouchableOpacity>)}
        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Text style={[styles.secondaryText, { color: '#B91C1C' }]}>🗑 Supprimer</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>);
}
const parse = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const formatDate = (iso) => parse(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
function describeTrip(trip) {
    const start = parse(trip.departureDate), end = parse(trip.returnDate);
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const days = Math.round((end - start) / 86400000) + 1;
    if (trip.status === 'ARCHIVED') return { days, label: 'Archivé', color: '#6B7280' };
    if (now < start) { const n = Math.round((start - now) / 86400000); return { days, label: n === 1 ? 'Départ demain' : `Départ dans ${n} jours`, color: '#2563EB' }; }
    if (now <= end) return { days, label: 'En cours', color: '#059669' };
    return { days, label: 'Terminé', color: '#6B7280' };
}
function NavButton({ icon, label, onPress }) {
    return (<TouchableOpacity style={styles.navBtn} onPress={onPress}>
      <Text style={styles.navIcon}>{icon}</Text>
      <Text style={styles.navBtnText}>{label}</Text>
    </TouchableOpacity>);
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F5F6F8' },
    center: { flex: 1, justifyContent: 'center' },
    hero: { backgroundColor: '#1E3A5F', padding: 22, paddingTop: 18, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, marginBottom: 16 },
    heroDest: { color: '#BFD3EA', fontSize: 14, fontWeight: '600' },
    heroTitle: { color: '#fff', fontSize: 25, fontWeight: '800', marginTop: 4, marginBottom: 10 },
    badge: { alignSelf: 'flex-start', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, marginBottom: 12 },
    badgeText: { color: '#fff', fontWeight: '700', fontSize: 12 },
    heroDates: { color: '#fff', fontSize: 15, fontWeight: '600' },
    heroMeta: { color: '#BFD3EA', marginTop: 4 },
    section: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginHorizontal: 16, marginBottom: 12 },
    sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1E3A5F', marginBottom: 6 },
    desc: { fontSize: 14, color: '#444', lineHeight: 20 },
    groupTitle: { marginHorizontal: 20, marginTop: 8, marginBottom: 8, color: '#6B7280', fontWeight: '700', fontSize: 12, textTransform: 'uppercase' },
    nav: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16, marginBottom: 8 },
    navBtn: { backgroundColor: '#fff', borderRadius: 14, paddingVertical: 16, width: '47.8%', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
    navIcon: { fontSize: 24, marginBottom: 6 },
    navBtnText: { color: '#1E3A5F', fontWeight: '700', fontSize: 13 },
    editBtn: { backgroundColor: '#E8623A', borderRadius: 14, padding: 15, alignItems: 'center', marginHorizontal: 16, marginTop: 14 },
    editBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
    secondaryRow: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 10 },
    archiveBtn: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 13, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
    deleteBtn: { flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 13, alignItems: 'center', borderWidth: 1, borderColor: '#FCA5A5' },
    secondaryText: { color: '#374151', fontWeight: '600' },
});
