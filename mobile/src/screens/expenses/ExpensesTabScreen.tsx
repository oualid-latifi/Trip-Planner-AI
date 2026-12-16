import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { budgetApi, errorMessage } from '../../services/api/itineraryBudgetApi';
import type { TripBudgetSummary } from '../../types/itineraryBudget';
import { alertColors, colors, formatDate, formatMoney } from '../../utils/format';

/** Onglet Dépenses : synthèse budgétaire de tous les voyages de l'utilisateur. */
export default function ExpensesTabScreen() {
  const router = useRouter();
  const [trips, setTrips] = useState<TripBudgetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setTrips(await budgetApi.overview());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Recharge à chaque retour sur l'onglet (dépenses ajoutées entre-temps)
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={trips}
      keyExtractor={(t) => String(t.tripId)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      ListHeaderComponent={
        <>
          <Text style={styles.title}>Mes dépenses</Text>
          <Text style={styles.subtitle}>Budget, dépenses et soldes de chacun de vos voyages.</Text>
          {error && (
            <Pressable style={styles.errorBanner} onPress={load}>
              <Text style={styles.errorText}>{error} — Toucher pour réessayer</Text>
            </Pressable>
          )}
        </>
      }
      ListEmptyComponent={
        !error ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Aucun voyage</Text>
            <Text style={styles.subtitle}>Créez un voyage pour commencer à suivre vos dépenses.</Text>
          </View>
        ) : undefined
      }
      renderItem={({ item }) => <TripBudgetCard trip={item} onPress={() => router.push(`/trips/${item.tripId}/budget`)} onSettlements={() => router.push(`/trips/${item.tripId}/settlements`)} />}
    />
  );
}

function TripBudgetCard({
  trip,
  onPress,
  onSettlements,
}: {
  trip: TripBudgetSummary;
  onPress: () => void;
  onSettlements: () => void;
}) {
  const levelColor = alertColors[trip.alertLevel];
  const progress = Math.min(trip.percentUsed, 100);
  const balanceColor = trip.myBalance > 0 ? colors.success : trip.myBalance < 0 ? colors.danger : colors.muted;
  const balanceLabel =
    trip.myBalance > 0 ? 'On vous doit' : trip.myBalance < 0 ? 'Vous devez' : 'Vous êtes à jour';

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.tripTitle} numberOfLines={1}>{trip.title ?? trip.destination ?? `Voyage #${trip.tripId}`}</Text>
          <Text style={styles.muted}>
            {trip.destination}
            {trip.startDate ? ` · ${formatDate(trip.startDate)}` : ''}
          </Text>
        </View>
        {trip.alertLevel !== 'OK' && (
          <View style={[styles.badge, { backgroundColor: levelColor }]}>
            <Text style={styles.badgeText}>{trip.alertLevel === 'EXCEEDED' ? 'Dépassé' : 'Attention'}</Text>
          </View>
        )}
      </View>

      <View style={styles.amounts}>
        <View>
          <Text style={styles.muted}>Dépensé</Text>
          <Text style={styles.amount}>{formatMoney(trip.totalSpent, trip.currency)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.muted}>Restant</Text>
          <Text style={[styles.amount, trip.remaining < 0 && { color: colors.danger }]}>
            {formatMoney(trip.remaining, trip.currency)}
          </Text>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: levelColor }]} />
      </View>
      <Text style={styles.muted}>
        {trip.percentUsed.toFixed(0)} % du budget de {formatMoney(trip.initialBudget, trip.currency)}
      </Text>

      <Pressable style={styles.balanceRow} onPress={onSettlements}>
        <Text style={styles.muted}>{balanceLabel}</Text>
        <Text style={[styles.balance, { color: balanceColor }]}>
          {trip.myBalance !== 0 ? formatMoney(Math.abs(trip.myBalance), trip.currency) : ''} ›
        </Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  subtitle: { color: colors.muted, marginTop: 4, marginBottom: 16 },
  muted: { color: colors.muted, fontSize: 13 },
  errorBanner: { backgroundColor: '#FDECEA', padding: 10, borderRadius: 10, marginBottom: 12 },
  errorText: { color: colors.danger, textAlign: 'center' },
  empty: { alignItems: 'center', marginTop: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.text },

  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  tripTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  amounts: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  amount: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 2 },
  progressTrack: { height: 8, backgroundColor: colors.primaryLight, borderRadius: 4, overflow: 'hidden', marginVertical: 8 },
  progressFill: { height: '100%', borderRadius: 4 },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  balance: { fontWeight: '700' },
});
