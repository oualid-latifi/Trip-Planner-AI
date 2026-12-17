import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';

const PRIMARY = '#1E3A5F';
const ACCENT = '#E8623A';
const CURRENCIES = ['MAD', 'EUR', 'USD', 'GBP'];
const PREFS = ['Culture', 'Nature', 'Plage', 'Gastronomie', 'Aventure', 'Détente'];

/** Suggestions de destinations selon le budget (§4.11) ; une suggestion préremplit la génération d'itinéraire. */
export default function SuggestScreen() {
  const router = useRouter();
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState('MAD');
  const [days, setDays] = useState('5');
  const [preferences, setPreferences] = useState([]);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);

  const toggle = (p) => setPreferences((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));

  const search = async () => {
    const amount = Number(budget.replace(',', '.'));
    if (!(amount > 0)) return Alert.alert('Budget requis', 'Indiquez un budget supérieur à 0.');
    setLoading(true);
    try {
      setResults(await aiApi.suggestDestinations({
        budget: amount, currency, days: parseInt(days, 10) || null, preferences,
      }));
    } catch (e) {
      Alert.alert('Suggestions indisponibles', aiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const plan = (d) => router.push({
    pathname: '/ai/generate',
    params: { destination: d.name, budget: String(budget), currency, days: String(parseInt(days, 10) || 3) },
  });

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ headerShown: true, title: 'Idées selon mon budget' }} />
      <Text style={styles.label}>Budget total</Text>
      <TextInput style={styles.input} value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="3000" />
      <View style={styles.wrap}>
        {CURRENCIES.map((c) => <Chip key={c} label={c} active={currency === c} onPress={() => setCurrency(c)} />)}
      </View>
      <Text style={styles.label}>Durée (jours)</Text>
      <TextInput style={styles.input} value={days} onChangeText={setDays} keyboardType="number-pad" />
      <Text style={styles.label}>Envies</Text>
      <View style={styles.wrap}>
        {PREFS.map((p) => <Chip key={p} label={p} active={preferences.includes(p)} onPress={() => toggle(p)} />)}
      </View>

      <TouchableOpacity style={[styles.submit, loading && { opacity: 0.6 }]} onPress={search} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Proposer des destinations</Text>}
      </TouchableOpacity>

      {results && results.map((d) => (
        <View key={d.name} style={styles.card}>
          <Text style={styles.cardTitle}>{d.name}{d.country ? ` · ${d.country}` : ''}</Text>
          {d.estimatedBudget != null && <Text style={styles.cardBudget}>≈ {d.estimatedBudget} {currency} (indicatif)</Text>}
          {d.reason ? <Text style={styles.cardReason}>{d.reason}</Text> : null}
          <TouchableOpacity style={styles.planBtn} onPress={() => plan(d)}>
            <Text style={styles.planText}>Planifier ce voyage</Text>
          </TouchableOpacity>
        </View>
      ))}
      <Text style={styles.hint}>Estimations générées par l'IA : à vérifier avant de réserver.</Text>
    </ScrollView>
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
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#E5E7EB' },
  chipActive: { backgroundColor: PRIMARY },
  chipText: { color: '#374151', fontWeight: '500' },
  submit: { backgroundColor: ACCENT, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 22, marginBottom: 12 },
  submitText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  cardTitle: { fontWeight: '700', fontSize: 16, color: PRIMARY },
  cardBudget: { color: '#0F766E', fontWeight: '600', marginTop: 4 },
  cardReason: { color: '#374151', marginTop: 6, lineHeight: 20 },
  planBtn: { marginTop: 10, backgroundColor: PRIMARY, borderRadius: 10, padding: 11, alignItems: 'center' },
  planText: { color: '#fff', fontWeight: '600' },
  hint: { color: '#6B7280', fontSize: 12, textAlign: 'center', marginTop: 14 },
});
