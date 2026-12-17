import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { budgetApi, errorMessage } from '../../services/api/itineraryBudgetApi';
import { colors, formatMoney } from '../../utils/format';
import { useTripEvents } from '../../hooks/useTripEvents';
import LiveEventBanner from '../../components/LiveEventBanner';
/**
 * Remboursements : Solde = Total payé − Part personnelle.
 * Positif : doit recevoir ; négatif : doit payer ; nul : ne doit rien.
 */
export default function SettlementsScreen() {
    const { id } = useLocalSearchParams();
    const tripId = Number(id);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);
    const load = useCallback(async () => {
        try {
            setError(null);
            setData(await budgetApi.settlements(tripId));
        }
        catch (e) {
            setError(errorMessage(e));
        }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [tripId]);
    useEffect(() => {
        load();
    }, [load]);
    const liveEvent = useTripEvents(tripId, () => { load(); });
    if (loading) {
        return (<View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary}/>
      </View>);
    }
    const currency = data?.currency ?? 'MAD';
    const settled = data != null && data.transfers.length === 0;
    return (<ScrollView style={styles.container} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }}/>}>
      <Stack.Screen options={{ headerShown: true, title: 'Remboursements' }}/>
      <LiveEventBanner event={liveEvent}/>

      {error && (<Pressable style={styles.errorBanner} onPress={load}>
          <Text style={styles.errorText}>{error} — Toucher pour réessayer</Text>
        </Pressable>)}

      {data && (<>
          <View style={styles.card}>
            <Text style={styles.muted}>Total des dépenses du groupe</Text>
            <Text style={styles.total}>{formatMoney(data.totalExpenses, currency)}</Text>
            <Text style={styles.muted}>{data.balances.length} participant(s)</Text>
          </View>

          {/* Virements à effectuer */}
          <Text style={styles.sectionTitle}>Qui doit payer qui ?</Text>
          {settled ? (<View style={[styles.card, styles.settled]}>
              <Text style={styles.settledText}>✓ Les comptes sont équilibrés, personne ne doit rien.</Text>
            </View>) : (data.transfers.map((t, index) => (<View key={`${t.fromUserId}-${t.toUserId}-${index}`} style={styles.transfer}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.transferText}>
                    <Text style={styles.debtor}>{t.fromName ?? `#${t.fromUserId}`}</Text>
                    {'  doit rembourser  '}
                    <Text style={styles.creditor}>{t.toName ?? `#${t.toUserId}`}</Text>
                  </Text>
                </View>
                <Text style={styles.transferAmount}>{formatMoney(t.amount, currency)}</Text>
              </View>)))}

          {/* Soldes */}
          <Text style={styles.sectionTitle}>Soldes par participant</Text>
          <View style={styles.table}>
            <View style={[styles.tableRow, styles.tableHeader]}>
              <Text style={[styles.cellName, styles.headerText]}>Participant</Text>
              <Text style={[styles.cell, styles.headerText]}>Payé</Text>
              <Text style={[styles.cell, styles.headerText]}>Part</Text>
              <Text style={[styles.cell, styles.headerText]}>Solde</Text>
            </View>
            {data.balances.map((b) => (<BalanceRow key={b.userId} balance={b} currency={currency}/>))}
          </View>

          <View style={styles.legend}>
            <Text style={styles.legendText}>Solde = Total payé − Part personnelle des dépenses.</Text>
            <Text style={[styles.legendText, { color: colors.success }]}>Positif : doit recevoir de l'argent.</Text>
            <Text style={[styles.legendText, { color: colors.danger }]}>Négatif : doit payer.</Text>
            <Text style={styles.legendText}>Nul : ne doit rien.</Text>
          </View>
        </>)}
    </ScrollView>);
}
function BalanceRow({ balance: b, currency }) {
    const color = b.balance > 0 ? colors.success : b.balance < 0 ? colors.danger : colors.muted;
    const sign = b.balance > 0 ? '+' : '';
    return (<View style={styles.tableRow}>
      <Text style={styles.cellName} numberOfLines={1}>{b.name ?? `#${b.userId}`}</Text>
      <Text style={styles.cell}>{formatMoney(b.totalPaid, '')}</Text>
      <Text style={styles.cell}>{formatMoney(b.share, '')}</Text>
      <Text style={[styles.cell, { color, fontWeight: '700' }]}>
        {sign}
        {formatMoney(b.balance, '')}
      </Text>
    </View>);
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16, paddingBottom: 48 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    muted: { color: colors.muted, fontSize: 13 },
    errorBanner: { backgroundColor: '#FDECEA', padding: 10, borderRadius: 10, marginBottom: 12 },
    errorText: { color: colors.danger, textAlign: 'center' },
    card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, marginBottom: 16 },
    total: { fontSize: 28, fontWeight: '800', color: colors.text, marginVertical: 4 },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 8 },
    settled: { backgroundColor: '#E8F6EF' },
    settledText: { color: colors.success, fontWeight: '600' },
    transfer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.card,
        borderRadius: 12,
        padding: 14,
        marginBottom: 8,
        borderLeftWidth: 4,
        borderLeftColor: colors.accent,
    },
    transferText: { color: colors.muted },
    debtor: { color: colors.danger, fontWeight: '700' },
    creditor: { color: colors.success, fontWeight: '700' },
    transferAmount: { fontWeight: '800', color: colors.text, fontSize: 15, marginLeft: 8 },
    table: { backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden', marginTop: 8 },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
    },
    tableHeader: { backgroundColor: colors.primary },
    headerText: { color: '#fff', fontWeight: '700' },
    cellName: { flex: 1.4, color: colors.text },
    cell: { flex: 1, textAlign: 'right', color: colors.text, fontSize: 13 },
    legend: { marginTop: 16, gap: 2 },
    legendText: { color: colors.muted, fontSize: 12 },
});
