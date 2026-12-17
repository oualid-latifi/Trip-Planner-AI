import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator, } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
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
    return (<ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 32 }}>
      <Text style={styles.title}>{trip.title}</Text>
      <Text style={styles.destination}>📍 {trip.destination}</Text>

      <View style={styles.section}>
        <Row label="Départ" value={trip.departureDate}/>
        <Row label="Retour" value={trip.returnDate}/>
        <Row label="Participants" value={String(trip.participantCount)}/>
        {trip.budget != null && <Row label="Budget" value={`${trip.budget} ${trip.currency}`}/>}
        <Row label="Statut" value={trip.status}/>
      </View>

      {trip.description ? (<View style={styles.section}>
          <Text style={styles.sectionTitle}>Description</Text>
          <Text style={styles.desc}>{trip.description}</Text>
        </View>) : null}

      {/* Navigation vers les modules des autres membres */}
      <View style={styles.nav}>
        <NavButton label="🗓 Itinéraire" onPress={() => router.push(`/trips/${id}/itinerary`)}/>
        <NavButton label="🗺 Carte" onPress={() => router.push(`/trips/${id}/map`)}/>
        <NavButton label="💰 Budget" onPress={() => router.push(`/trips/${id}/budget`)}/>
        <NavButton label="✨ Assistant IA" onPress={() => router.push({ pathname: '/chat/new', params: { tripId: id } })}/>
        <NavButton label="👥 Participants" onPress={() => router.push(`/trips/${id}/members`)}/>
        <NavButton label="💸 Remboursements" onPress={() => router.push(`/trips/${id}/settlements`)}/>
      </View>

      {/* Actions */}
      <TouchableOpacity style={styles.editBtn} onPress={() => router.push({ pathname: '/trips/new', params: { editId: id } })}>
        <Text style={styles.editBtnText}>✏️ Modifier</Text>
      </TouchableOpacity>

      {trip.status !== 'ARCHIVED' && (<TouchableOpacity style={styles.archiveBtn} onPress={handleArchive}>
          <Text style={styles.editBtnText}>📦 Archiver</Text>
        </TouchableOpacity>)}

      <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
        <Text style={styles.editBtnText}>🗑 Supprimer</Text>
      </TouchableOpacity>
    </ScrollView>);
}
function Row({ label, value }) {
    return (<View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>);
}
function NavButton({ label, onPress }) {
    return (<TouchableOpacity style={styles.navBtn} onPress={onPress}>
      <Text style={styles.navBtnText}>{label}</Text>
    </TouchableOpacity>);
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f5f5f5', padding: 20 },
    center: { flex: 1, justifyContent: 'center' },
    title: { fontSize: 22, fontWeight: 'bold', color: '#1E3A5F', marginBottom: 4 },
    destination: { fontSize: 16, color: '#555', marginBottom: 20 },
    section: { backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, elevation: 1 },
    sectionTitle: { fontSize: 15, fontWeight: '600', color: '#1E3A5F', marginBottom: 8 },
    desc: { fontSize: 14, color: '#444', lineHeight: 20 },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: '#f0f0f0' },
    rowLabel: { fontSize: 14, color: '#888' },
    rowValue: { fontSize: 14, color: '#333', fontWeight: '500' },
    nav: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
    navBtn: { backgroundColor: '#E8F0FE', borderRadius: 8, padding: 10, minWidth: '45%', alignItems: 'center' },
    navBtnText: { color: '#1E3A5F', fontWeight: '600', fontSize: 13 },
    editBtn: { backgroundColor: '#1E3A5F', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 10 },
    archiveBtn: { backgroundColor: '#FF9800', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 10 },
    deleteBtn: { backgroundColor: '#c0392b', borderRadius: 8, padding: 14, alignItems: 'center' },
    editBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
