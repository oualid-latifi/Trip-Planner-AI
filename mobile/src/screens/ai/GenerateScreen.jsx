import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';
import { tripsApi } from '../../services/api/tripsApi';
import { nightsBetween } from '../../utils/dates';
import { parseAmount } from '../../utils/validation';
import { Button, Chip, Notice, Page, TextField, font, palette, space } from '../../ui';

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
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);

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
    const nights = nightsBetween(trip.departureDate, trip.returnDate);
    if (nights != null) setDays(String(nights + 1));
  };

  const toggle = (p) => setPreferences((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));

  const submit = async () => {
    const nbDays = parseInt(days, 10);
    const found = {};
    if (!destination.trim()) found.destination = 'Indiquez où vous voulez aller.';
    if (!(nbDays >= 1 && nbDays <= 30)) found.days = 'Entre 1 et 30 jours.';
    if (budget.trim() && !(parseAmount(budget) >= 0)) found.budget = 'Budget invalide.';
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      const res = await aiApi.generate({
        tripId, destination: destination.trim(), days: nbDays,
        budget: budget.trim() ? parseAmount(budget) : null, currency,
        travelers: parseInt(travelers, 10) || 1, tripType, preferences, notes: notes.trim() || null,
      });
      if (!res?.conversationId) throw new Error('Réponse invalide du serveur');
      router.replace({ pathname: `/chat/${res.conversationId}`, params: tripId ? { tripId: String(tripId) } : {} });
    } catch (e) {
      setFormError(aiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: 'Générer un voyage', headerShown: true }} />
      <Page maxWidth={720}>
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {formError ? <Notice tone="danger" icon="alert-circle" actionLabel="Réessayer" onAction={submit} style={{ marginBottom: space.md }}>{formError}</Notice> : null}

          {trips.length > 0 && (
            <>
              <Text style={styles.label}>Voyage où enregistrer le programme (vous pourrez aussi le choisir plus tard)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                {trips.map((t) => <Chip key={t.id} label={t.title} active={tripId === t.id} onPress={() => pickTrip(t)} />)}
              </ScrollView>
            </>
          )}

          <TextField label="Destination" value={destination} onChangeText={setDestination} placeholder="Marrakech" error={errors.destination} style={{ marginTop: space.md }} />

          <View style={styles.row}>
            <TextField style={{ flex: 1 }} label="Jours" value={days} onChangeText={setDays} keyboardType="number-pad" error={errors.days} />
            <TextField style={{ flex: 1 }} label="Voyageurs" value={travelers} onChangeText={setTravelers} keyboardType="number-pad" />
          </View>

          <TextField label="Budget total" value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="3000" error={errors.budget} />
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

          <TextField label="Précisions" value={notes} onChangeText={setNotes} multiline placeholder="Ex : restaurants traditionnels, rythme calme…"
            inputStyle={{ minHeight: 80, textAlignVertical: 'top' }} style={{ marginTop: space.lg }} />

          <Button title={loading ? 'Génération en cours…' : 'Générer le programme'} icon="sparkles" variant="accent" onPress={submit} loading={loading} />
          <Text style={[font.small, { color: palette.textMuted, textAlign: 'center', marginTop: space.md }]}>
            Les coûts sont des estimations indicatives. Rien n’est enregistré avant votre confirmation.
          </Text>
        </ScrollView>
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  label: { ...font.caption, color: palette.textMuted, marginTop: space.md, marginBottom: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chipRow: { gap: space.sm, paddingBottom: space.xs },
});
