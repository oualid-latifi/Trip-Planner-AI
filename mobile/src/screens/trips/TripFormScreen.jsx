import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { tripsApi } from '../../services/api/tripsApi';
import { apiError } from '../../services/api/apiError';
import { nightsBetween } from '../../utils/dates';
import { parseAmount, validateTripDates } from '../../utils/validation';
import { Button, Chip, DateField, ErrorState, Loading, Notice, Page, TextField, font, palette, radius, space } from '../../ui';

const CURRENCIES = ['MAD', 'EUR', 'USD', 'GBP'];
const POPULAR = ['Marrakech', 'Chefchaouen', 'Essaouira', 'Fès', 'Paris', 'Istanbul', 'Rome', 'Barcelone'];

export default function TripFormScreen() {
  const router = useRouter();
  const { editId } = useLocalSearchParams();
  const isEdit = !!editId;

  const [title, setTitle] = useState('');
  const [titleTouched, setTitleTouched] = useState(false);
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [participants, setParticipants] = useState(1);
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState('MAD');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState(null);
  const [booting, setBooting] = useState(isEdit);
  const [loadError, setLoadError] = useState(null);

  const loadTrip = async () => {
    setBooting(true); setLoadError(null);
    try {
      const t = (await tripsApi.get(Number(editId))).data.data;
      setTitle(t.title); setTitleTouched(true);
      setDestination(t.destination);
      setDepartureDate(t.departureDate); setReturnDate(t.returnDate);
      setParticipants(t.participantCount ?? 1);
      setBudget(t.budget != null ? String(t.budget) : '');
      setCurrency(t.currency ?? 'MAD');
      setDescription(t.description ?? '');
    } catch (e) {
      setLoadError(apiError(e, 'Impossible de charger le voyage.'));
    } finally { setBooting(false); }
  };
  useEffect(() => { if (isEdit) loadTrip(); }, [editId]);

  // Titre proposé automatiquement tant que l'utilisateur ne l'a pas modifié.
  useEffect(() => {
    if (!titleTouched && !isEdit) setTitle(destination.trim() ? `Voyage à ${destination.trim()}` : '');
  }, [destination, titleTouched, isEdit]);

  const nights = useMemo(() => nightsBetween(departureDate, returnDate), [departureDate, returnDate]);
  const amount = budget.trim() === '' ? null : parseAmount(budget);
  const perPerson = amount > 0 && participants > 0 ? Math.round((amount / participants) * 100) / 100 : null;

  const errors = {};
  if (!destination.trim()) errors.destination = 'Indiquez la destination.';
  if (!title.trim()) errors.title = 'Donnez un titre à votre voyage.';
  if (!departureDate) errors.departure = 'Choisissez la date de départ.';
  if (!returnDate) errors.return = 'Choisissez la date de retour.';
  else if (validateTripDates(departureDate, returnDate)) errors.return = validateTripDates(departureDate, returnDate);
  if (amount != null && (Number.isNaN(amount) || amount < 0)) errors.budget = 'Budget invalide (nombre positif attendu).';
  const show = (k) => (submitted ? errors[k] : null);

  const pickDeparture = (iso) => {
    setDepartureDate(iso);
    if (!returnDate || returnDate < iso) setReturnDate(iso);          // le retour suit automatiquement
  };

  const submit = async () => {
    setSubmitted(true);
    setFormError(null);
    if (Object.keys(errors).length) return;
    setLoading(true);
    const payload = {
      title: title.trim(), destination: destination.trim(), departureDate, returnDate,
      participantCount: participants, budget: amount ?? undefined, currency,
      description: description.trim() || undefined,
    };
    try {
      if (isEdit) {
        await tripsApi.update(Number(editId), payload);
        router.replace(`/trips/${editId}`);
      } else {
        const created = (await tripsApi.create(payload)).data.data;
        Alert.alert('Voyage créé', "Voulez-vous que l'assistant IA prépare l'itinéraire jour par jour ?", [
          { text: 'Plus tard', style: 'cancel', onPress: () => router.replace(`/trips/${created.id}`) },
          { text: "Générer avec l'IA", onPress: () => router.replace({ pathname: '/ai/generate', params: { tripId: String(created.id) } }) },
        ]);
      }
    } catch (e) {
      setFormError(apiError(e, 'Enregistrement impossible. Vérifiez les informations saisies.'));
    } finally { setLoading(false); }
  };

  if (booting) return <Loading label="Chargement du voyage…" style={{ flex: 1 }} />;
  if (loadError) return <Page><Stack.Screen options={{ headerShown: true, title: 'Modifier le voyage' }} /><ErrorState message={loadError} onRetry={loadTrip} /></Page>;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: true, title: isEdit ? 'Modifier le voyage' : 'Nouveau voyage' }} />
      <Page maxWidth={720}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {formError ? <Notice tone="danger" icon="alert-circle" style={{ marginBottom: space.md }}>{formError}</Notice> : null}

          <TextField label="Destination *" value={destination} onChangeText={setDestination} placeholder="Où partez-vous ?"
            autoCapitalize="words" error={show('destination')} returnKeyType="next" />
          {!isEdit && !destination ? (
            <View style={[styles.chips, { marginTop: -space.xs, marginBottom: space.md }]}>
              {POPULAR.map((p) => <Chip key={p} label={p} onPress={() => setDestination(p)} />)}
            </View>
          ) : null}

          <TextField label="Titre *" value={title} onChangeText={(t) => { setTitle(t); setTitleTouched(true); }}
            placeholder="Ex : Vacances d'été" error={show('title')} />

          <Text style={styles.sectionLabel}>Dates *</Text>
          <View style={styles.dates}>
            <DateField label="Départ" value={departureDate} onChange={pickDeparture} error={show('departure')} />
            <Ionicons name="arrow-forward" size={18} color={palette.textMuted} style={{ marginTop: 24 }} />
            <DateField label="Retour" value={returnDate} onChange={setReturnDate} min={departureDate || undefined} error={show('return')} />
          </View>
          {show('departure') || show('return') ? <Text accessibilityRole="alert" style={[font.small, { color: palette.danger, marginTop: space.xs }]}>{errors.departure ?? errors.return}</Text> : null}
          {nights != null ? (
            <Text style={[font.bodyStrong, { color: palette.success, marginTop: space.sm }]}>
              {nights + 1} jour{nights + 1 > 1 ? 's' : ''} · {nights} nuit{nights > 1 ? 's' : ''}
            </Text>
          ) : null}

          <Text style={styles.sectionLabel}>Voyageurs</Text>
          <View style={styles.stepper}>
            <Pressable style={[styles.stepBtn, participants <= 1 && { opacity: 0.35 }]} disabled={participants <= 1}
              onPress={() => setParticipants((n) => n - 1)} accessibilityRole="button" accessibilityLabel="Retirer un voyageur"
              accessibilityState={{ disabled: participants <= 1 }}>
              <Ionicons name="remove" size={22} color={palette.primary} />
            </Pressable>
            <Text accessibilityLabel={`${participants} voyageur${participants > 1 ? 's' : ''}`} style={styles.stepValue}>{participants}</Text>
            <Pressable style={[styles.stepBtn, participants >= 50 && { opacity: 0.35 }]} disabled={participants >= 50}
              onPress={() => setParticipants((n) => n + 1)} accessibilityRole="button" accessibilityLabel="Ajouter un voyageur"
              accessibilityState={{ disabled: participants >= 50 }}>
              <Ionicons name="add" size={22} color={palette.primary} />
            </Pressable>
            <Text style={[font.small, { color: palette.textMuted, flex: 1 }]}>{participants > 1 ? 'Dépenses partagées' : 'Voyage en solo'}</Text>
          </View>

          <TextField label="Budget total" value={budget} onChangeText={setBudget} keyboardType="decimal-pad"
            placeholder="Optionnel — ex : 3000" error={show('budget')} style={{ marginTop: space.lg }} />
          <View style={styles.chips}>
            {CURRENCIES.map((c) => <Chip key={c} label={c} active={currency === c} onPress={() => setCurrency(c)} />)}
          </View>
          {perPerson ? (
            <Text style={[font.bodyStrong, { color: palette.success, marginTop: space.sm }]}>
              ≈ {perPerson} {currency} par personne{nights != null ? ` · ${Math.round((amount / (nights + 1)) * 100) / 100} ${currency}/jour` : ''}
            </Text>
          ) : null}

          <TextField label="Notes" value={description} onChangeText={setDescription} multiline placeholder="Envies, contraintes, idées… (optionnel)"
            inputStyle={{ minHeight: 90, textAlignVertical: 'top' }} style={{ marginTop: space.lg }} />

          <Button title={isEdit ? 'Enregistrer les modifications' : 'Créer le voyage'} variant="accent" onPress={submit} loading={loading} style={{ marginTop: space.lg }} />
          <Button title="Annuler" variant="ghost" onPress={() => router.back()} style={{ marginTop: space.sm }} />
        </ScrollView>
      </Page>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: space.lg, paddingBottom: 48 },
  sectionLabel: { ...font.caption, color: palette.textMuted, marginTop: space.md, marginBottom: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  dates: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 22, fontWeight: '800', minWidth: 32, textAlign: 'center', color: palette.primary },
});
