import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { tripsApi } from '../../services/api/tripsApi';

const PRIMARY = '#1E3A5F';
const ACCENT = '#E8623A';
const CURRENCIES = ['MAD', 'EUR', 'USD', 'GBP'];
const POPULAR = ['Marrakech', 'Paris', 'Istanbul', 'Rome', 'Barcelone', 'Dubaï', 'Essaouira', 'Londres'];
const DAY = 86400000;

// Les dates voyagent au format AAAA-MM-JJ (heure locale, jamais UTC : sinon un décalage d'un jour apparaît).
const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const pretty = (s) => (s ? fromIso(s).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : 'Choisir une date');
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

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
  const [picker, setPicker] = useState(null);           // 'departure' | 'return' | null
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(isEdit);

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const t = (await tripsApi.get(Number(editId))).data.data;
        setTitle(t.title); setTitleTouched(true);
        setDestination(t.destination);
        setDepartureDate(t.departureDate); setReturnDate(t.returnDate);
        setParticipants(t.participantCount ?? 1);
        setBudget(t.budget != null ? String(t.budget) : '');
        setCurrency(t.currency ?? 'MAD');
        setDescription(t.description ?? '');
      } catch {
        Alert.alert('Erreur', 'Impossible de charger le voyage.', [{ text: 'OK', onPress: () => router.back() }]);
      } finally {
        setBooting(false);
      }
    })();
  }, [editId]);

  // Titre proposé automatiquement tant que l'utilisateur ne l'a pas modifié.
  useEffect(() => {
    if (!titleTouched && !isEdit) setTitle(destination.trim() ? `Voyage à ${destination.trim()}` : '');
  }, [destination, titleTouched, isEdit]);

  const nights = useMemo(() => (departureDate && returnDate ? Math.round((fromIso(returnDate) - fromIso(departureDate)) / DAY) : null), [departureDate, returnDate]);
  const amount = budget.trim() === '' ? null : Number(budget.replace(',', '.'));
  const perPerson = amount > 0 && participants > 0 ? Math.round((amount / participants) * 100) / 100 : null;

  const errors = {};
  if (!destination.trim()) errors.destination = 'Indiquez la destination.';
  if (!title.trim()) errors.title = 'Donnez un titre à votre voyage.';
  if (!departureDate) errors.departure = 'Choisissez la date de départ.';
  if (!returnDate) errors.return = 'Choisissez la date de retour.';
  else if (departureDate && returnDate < departureDate) errors.return = 'Le retour doit être après le départ.';
  if (amount != null && (Number.isNaN(amount) || amount < 0)) errors.budget = 'Budget invalide.';
  const show = (k) => (submitted ? errors[k] : null);

  const onPick = (event, date) => {
    const kind = picker;
    setPicker(null);                                   // Android ferme le sélecteur à chaque choix
    if (event.type === 'dismissed' || !date) return;
    const iso = toIso(date);
    if (kind === 'departure') {
      setDepartureDate(iso);
      if (!returnDate || returnDate < iso) setReturnDate(iso);   // le retour suit automatiquement
    } else {
      setReturnDate(iso);
    }
  };

  const submit = async () => {
    setSubmitted(true);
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
        Alert.alert('Voyage créé 🎉', "Voulez-vous que l'assistant IA prépare l'itinéraire jour par jour ?", [
          { text: 'Plus tard', style: 'cancel', onPress: () => router.replace(`/trips/${created.id}`) },
          { text: "Générer avec l'IA ✨", onPress: () => router.replace({ pathname: '/ai/generate', params: { tripId: String(created.id) } }) },
        ]);
      }
    } catch (e) {
      Alert.alert('Enregistrement impossible', e?.response?.data?.message ?? (e?.response ? 'Une erreur est survenue.' : 'Serveur injoignable. Vérifiez votre connexion.'));
    } finally {
      setLoading(false);
    }
  };

  if (booting) return <ActivityIndicator style={{ flex: 1 }} color={PRIMARY} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ headerShown: true, title: isEdit ? 'Modifier le voyage' : 'Nouveau voyage' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Destination *</Text>
        <TextInput style={[styles.input, show('destination') && styles.inputError]} value={destination} onChangeText={setDestination}
          placeholder="Où partez-vous ?" autoCapitalize="words" />
        {show('destination') ? <Text style={styles.error}>{errors.destination}</Text> : null}
        {!isEdit && !destination ? (
          <View style={styles.chips}>
            {POPULAR.map((p) => <TouchableOpacity key={p} style={styles.chip} onPress={() => setDestination(p)}><Text style={styles.chipText}>{p}</Text></TouchableOpacity>)}
          </View>
        ) : null}

        <Text style={styles.label}>Titre *</Text>
        <TextInput style={[styles.input, show('title') && styles.inputError]} value={title}
          onChangeText={(t) => { setTitle(t); setTitleTouched(true); }} placeholder="Ex : Vacances d'été" />
        {show('title') ? <Text style={styles.error}>{errors.title}</Text> : null}

        <Text style={styles.label}>Dates *</Text>
        <View style={styles.dates}>
          <DateButton label="Départ" value={departureDate} error={show('departure')} onPress={() => setPicker('departure')} />
          <Ionicons name="arrow-forward" size={18} color="#9CA3AF" />
          <DateButton label="Retour" value={returnDate} error={show('return')} onPress={() => setPicker('return')} />
        </View>
        {show('departure') || show('return') ? <Text style={styles.error}>{errors.departure ?? errors.return}</Text> : null}
        {nights != null && nights >= 0 ? (
          <Text style={styles.duration}>🗓 {nights + 1} jour{nights + 1 > 1 ? 's' : ''} · {nights} nuit{nights > 1 ? 's' : ''}</Text>
        ) : null}
        {picker ? (
          <DateTimePicker
            value={picker === 'departure' ? (departureDate ? fromIso(departureDate) : today()) : (returnDate ? fromIso(returnDate) : (departureDate ? fromIso(departureDate) : today()))}
            mode="date" display="default" onChange={onPick}
            minimumDate={picker === 'return' && departureDate ? fromIso(departureDate) : undefined} />
        ) : null}

        <Text style={styles.label}>Voyageurs</Text>
        <View style={styles.stepper}>
          <Pressable style={[styles.stepBtn, participants <= 1 && { opacity: 0.35 }]} disabled={participants <= 1} onPress={() => setParticipants((n) => n - 1)}>
            <Ionicons name="remove" size={22} color={PRIMARY} />
          </Pressable>
          <Text style={styles.stepValue}>{participants}</Text>
          <Pressable style={[styles.stepBtn, participants >= 50 && { opacity: 0.35 }]} disabled={participants >= 50} onPress={() => setParticipants((n) => n + 1)}>
            <Ionicons name="add" size={22} color={PRIMARY} />
          </Pressable>
          <Text style={styles.stepHint}>{participants > 1 ? 'Dépenses partagées' : 'Voyage en solo'}</Text>
        </View>

        <Text style={styles.label}>Budget total</Text>
        <TextInput style={[styles.input, show('budget') && styles.inputError]} value={budget} onChangeText={setBudget}
          keyboardType="decimal-pad" placeholder="Optionnel — ex : 3000" />
        {show('budget') ? <Text style={styles.error}>{errors.budget}</Text> : null}
        <View style={styles.chips}>
          {CURRENCIES.map((c) => (
            <TouchableOpacity key={c} style={[styles.chip, currency === c && styles.chipActive]} onPress={() => setCurrency(c)}>
              <Text style={[styles.chipText, currency === c && { color: '#fff' }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {perPerson ? <Text style={styles.duration}>≈ {perPerson} {currency} par personne{nights != null && nights >= 0 ? ` · ${Math.round((amount / (nights + 1)) * 100) / 100} ${currency}/jour` : ''}</Text> : null}

        <Text style={styles.label}>Notes</Text>
        <TextInput style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription}
          placeholder="Envies, contraintes, idées… (optionnel)" multiline />

        <TouchableOpacity style={[styles.button, loading && { opacity: 0.6 }]} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{isEdit ? 'Enregistrer les modifications' : 'Créer le voyage'}</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}><Text style={styles.cancelText}>Annuler</Text></TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function DateButton({ label, value, error, onPress }) {
  return (
    <Pressable onPress={onPress} style={[styles.dateBtn, error && styles.inputError]}>
      <Text style={styles.dateLabel}>{label}</Text>
      <Text style={[styles.dateValue, !value && { color: '#9CA3AF' }]} numberOfLines={2}>{pretty(value)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 48, backgroundColor: '#F5F6F8', flexGrow: 1 },
  label: { fontSize: 13, color: '#4B5563', marginTop: 16, marginBottom: 6, fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, padding: 13, fontSize: 15, backgroundColor: '#fff' },
  inputError: { borderColor: '#DC2626' },
  error: { color: '#DC2626', fontSize: 12, marginTop: 4 },
  multiline: { height: 90, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#E5E7EB' },
  chipActive: { backgroundColor: PRIMARY },
  chipText: { color: '#374151', fontWeight: '600' },
  dates: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateBtn: { flex: 1, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, padding: 12, backgroundColor: '#fff' },
  dateLabel: { fontSize: 11, color: '#6B7280', textTransform: 'uppercase', fontWeight: '700' },
  dateValue: { marginTop: 4, color: '#111827', fontWeight: '600' },
  duration: { marginTop: 8, color: '#0F766E', fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#E5E7EB', alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontSize: 20, fontWeight: '700', minWidth: 28, textAlign: 'center', color: PRIMARY },
  stepHint: { color: '#6B7280', marginLeft: 4 },
  button: { backgroundColor: ACCENT, borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 28 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cancelBtn: { padding: 14, alignItems: 'center' },
  cancelText: { color: '#6B7280', fontSize: 15 },
});
