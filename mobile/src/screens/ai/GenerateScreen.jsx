import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';
import { tripsApi } from '../../services/api/tripsApi';

const PRIMARY = '#1E3A5F';
const ACCENT = '#E8623A';
const TYPES = ['Solo', 'Couple', 'Famille', 'Amis', 'Affaires'];
const PREFS = ['Culture', 'Nature', 'Restaurants', 'Shopping', 'Sport', 'Détente'];
const CURRENCIES = ['MAD', 'EUR', 'USD', 'GBP'];

/** Formulaire de génération automatique d'un voyage (§4.3-A). */
export default function GenerateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [trips, setTrips] = useState([]);
  const [tripId, setTripId] = useState(null);
  const [destination, setDestination] = useState(params.destination ? String(params.destination) : '');
  const [days, setDays] = useState(params.days ? String(params.days) : '3');
  const [budget, setBudget] = useState(params.budget ? String(params.budget) : '');
  const [currency, setCurrency] = useState(params.currency ? String(params.currency) : 'MAD');
  const [travelers, setTravelers] = useState('1');
  const [tripType, setTripType] = useState('Amis');
  const [preferences, setPreferences] = useState([]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    tripsApi.list().then((res) => {
      const list = res.data.data;
      setTrips(list);
      const wanted = params.tripId ? list.find((t) => t.id === Number(params.tripId)) : null;
      if (wanted) pickTrip(wanted);                 // venant de « Créer le voyage » : tout est prérempli
    }).catch(() => {});
  }, []);

  const pickTrip = (trip) => {
    if (tripId === trip.id) { setTripId(null); return; }
    setTripId(trip.id);
    setDestination(trip.destination ?? '');
    setCurrency(trip.currency ?? 'MAD');
    if (trip.budget != null) setBudget(String(trip.budget));
    if (trip.participantCount) setTravelers(String(trip.participantCount));
    if (trip.departureDate && trip.returnDate) {
      const diff = Math.round((new Date(trip.returnDate) - new Date(trip.departureDate)) / 86400000) + 1;
      if (diff > 0) setDays(String(diff));
    }
  };

  const toggle = (p) => setPreferences((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));

  const submit = async () => {
    const nbDays = parseInt(days, 10);
    if (!destination.trim()) return Alert.alert('Destination requise', 'Indiquez où vous voulez aller.');
    if (!(nbDays >= 1 && nbDays <= 30)) return Alert.alert('Durée invalide', 'Entre 1 et 30 jours.');
    setLoading(true);
    try {
      const res = await aiApi.generate({
        tripId, destination: destination.trim(), days: nbDays,
        budget: budget ? Number(budget.replace(',', '.')) : null, currency,
        travelers: parseInt(travelers, 10) || 1, tripType, preferences, notes: notes.trim() || null,
      });
      if (!res?.conversationId) throw new Error('Réponse invalide du serveur');
      router.replace({ pathname: `/chat/${res.conversationId}`, params: tripId ? { tripId: String(tripId) } : {} });
    } catch (e) {
      Alert.alert('Génération impossible', aiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: 'Générer un voyage', headerShown: true }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {trips.length > 0 && (
          <>
            <Text style={styles.label}>Voyage où enregistrer le programme (nécessaire pour confirmer)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
              {trips.map((t) => (
                <Chip key={t.id} label={t.title} active={tripId === t.id} onPress={() => pickTrip(t)} />
              ))}
            </ScrollView>
          </>
        )}

        <Text style={styles.label}>Destination</Text>
        <TextInput style={styles.input} value={destination} onChangeText={setDestination} placeholder="Marrakech" />

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Jours</Text>
            <TextInput style={styles.input} value={days} onChangeText={setDays} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Voyageurs</Text>
            <TextInput style={styles.input} value={travelers} onChangeText={setTravelers} keyboardType="number-pad" />
          </View>
        </View>

        <Text style={styles.label}>Budget total</Text>
        <TextInput style={styles.input} value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="3000" />
        <View style={styles.wrap}>
          {CURRENCIES.map((c) => <Chip key={c} label={c} active={currency === c} onPress={() => setCurrency(c)} />)}
        </View>

        <Text style={styles.label}>Type de voyage</Text>
        <View style={styles.wrap}>
          {TYPES.map((t) => <Chip key={t} label={t} active={tripType === t} onPress={() => setTripType(t)} />)}
        </View>

        <Text style={styles.label}>Préférences</Text>
        <View style={styles.wrap}>
          {PREFS.map((p) => <Chip key={p} label={p} active={preferences.includes(p)} onPress={() => toggle(p)} />)}
        </View>

        <Text style={styles.label}>Précisions</Text>
        <TextInput style={[styles.input, { height: 80 }]} multiline value={notes} onChangeText={setNotes}
          placeholder="Ex : restaurants traditionnels, rythme calme…" />

        <TouchableOpacity style={[styles.submit, loading && { opacity: 0.6 }]} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Générer le programme</Text>}
        </TouchableOpacity>
        <Text style={styles.hint}>
          Les coûts sont des estimations indicatives. Rien n'est enregistré avant votre confirmation.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Chip({ label, active, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  label: { fontWeight: '600', color: '#374151', marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#E5E7EB', padding: 12 },
  row: { flexDirection: 'row', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#E5E7EB', marginRight: 8 },
  chipActive: { backgroundColor: PRIMARY },
  chipText: { color: '#374151', fontWeight: '500' },
  submit: { backgroundColor: ACCENT, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 24 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  hint: { color: '#6B7280', fontSize: 12, textAlign: 'center', marginTop: 10 },
});
