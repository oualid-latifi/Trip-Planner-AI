import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';
import { parseAmount } from '../../utils/validation';
import { Badge, Button, Card, Chip, CityImage, Notice, Page, TextField, cityKeyFor, font, palette, space, useResponsive } from '../../ui';

const CURRENCIES = ['MAD', 'EUR', 'USD', 'GBP'];
const PREFS = ['Culture', 'Nature', 'Plage', 'Gastronomie', 'Aventure', 'Détente'];

/** Suggestions de destinations selon le budget (§4.11) ; une suggestion préremplit la génération d'itinéraire. */
export default function SuggestScreen() {
  const router = useRouter();
  const { isTablet } = useResponsive();
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState('MAD');
  const [days, setDays] = useState('5');
  const [preferences, setPreferences] = useState([]);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [budgetError, setBudgetError] = useState(null);
  const [error, setError] = useState(null);

  const toggle = (p) => setPreferences((l) => (l.includes(p) ? l.filter((x) => x !== p) : [...l, p]));

  const search = async () => {
    const amount = parseAmount(budget);
    if (!(amount > 0)) { setBudgetError('Indiquez un budget supérieur à 0.'); return; }
    setBudgetError(null);
    setError(null);
    setLoading(true);
    try {
      setResults(await aiApi.suggestDestinations({ budget: amount, currency, days: parseInt(days, 10) || null, preferences }));
    } catch (e) {
      setError(aiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const plan = (d) => router.push({
    pathname: '/ai/generate',
    params: { destination: d.name, budget: String(parseAmount(budget) || ''), currency, days: String(parseInt(days, 10) || 3) },
  });

  return (
    <Page maxWidth={820}>
      <Stack.Screen options={{ headerShown: true, title: 'Idées selon mon budget' }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
        <TextField label="Budget total" value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="3000"
          error={budgetError} returnKeyType="done" />
        <View style={styles.wrap}>
          {CURRENCIES.map((c) => <Chip key={c} label={c} active={currency === c} onPress={() => setCurrency(c)} />)}
        </View>
        <TextField label="Durée (jours)" value={days} onChangeText={setDays} keyboardType="number-pad" style={{ marginTop: space.lg }} />
        <Text style={[font.caption, { color: palette.textMuted, marginBottom: space.sm }]}>Envies</Text>
        <View style={styles.wrap}>
          {PREFS.map((p) => <Chip key={p} label={p} active={preferences.includes(p)} onPress={() => toggle(p)} />)}
        </View>

        <Button title={loading ? 'Recherche en cours…' : 'Proposer des destinations'} icon="sparkles" variant="accent"
          onPress={search} loading={loading} style={{ marginTop: space.xl }} />

        {error ? (
          <Notice tone="danger" icon="alert-circle" actionLabel="Réessayer" onAction={search} style={{ marginTop: space.lg }}>{error}</Notice>
        ) : null}

        {results ? (
          <View style={{ marginTop: space.lg }}>
            <Text accessibilityRole="header" style={[font.heading, { marginBottom: space.md }]}>
              {results.length ? 'Destinations proposées' : 'Aucune destination proposée'}
            </Text>
            <View style={styles.results}>
              {results.map((d) => {
                const city = cityKeyFor(d.name);
                return (
                  <Card key={d.name} style={[styles.result, isTablet && { width: '48.5%' }]}>
                    {city ? <CityImage cityKey={city} height={120} style={{ marginBottom: space.md }} overlay={0.25} /> : null}
                    <Text style={[font.heading, { color: palette.primary }]}>{d.name}{d.country ? ` · ${d.country}` : ''}</Text>
                    {d.estimatedBudget != null ? <Badge tone="success" label={`≈ ${d.estimatedBudget} ${currency} (indicatif)`} style={{ marginTop: space.xs }} /> : null}
                    {d.reason ? <Text style={[font.body, { color: palette.text, marginTop: space.sm }]}>{d.reason}</Text> : null}
                    <Button title="Planifier ce voyage" icon="arrow-forward" onPress={() => plan(d)} hint={`Prépare l’itinéraire pour ${d.name}`} style={{ marginTop: space.md }} />
                  </Card>
                );
              })}
            </View>
          </View>
        ) : null}
        <Text style={[font.small, { color: palette.textMuted, textAlign: 'center', marginTop: space.lg }]}>
          Estimations indicatives issues de données ouvertes : à vérifier avant de réserver.
        </Text>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  results: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  result: { width: '100%' },
});
