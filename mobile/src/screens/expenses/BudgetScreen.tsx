import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { PieChart } from 'react-native-chart-kit';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { budgetApi, errorMessage, expenseApi } from '../../services/api/itineraryBudgetApi';
import type {
  Budget,
  Currency,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  Participant,
  SplitType,
} from '../../types/itineraryBudget';
import { alertColors, colors, expenseCategories, formatDate, formatMoney, todayIso } from '../../utils/format';

const CURRENCIES: Currency[] = ['MAD', 'EUR', 'USD', 'GBP'];
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export default function BudgetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tripId = Number(id);
  const router = useRouter();
  const { width } = useWindowDimensions();

  const [budget, setBudget] = useState<Budget | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [filter, setFilter] = useState<ExpenseCategory | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [b, e, p] = await Promise.all([
        budgetApi.get(tripId),
        expenseApi.list(tripId),
        expenseApi.participants(tripId),
      ]);
      setBudget(b);
      setExpenses(e);
      setParticipants(p);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [tripId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => (filter ? expenses.filter((e) => e.category === filter) : expenses),
    [expenses, filter],
  );

  const pieData = useMemo(
    () =>
      (budget?.byCategory ?? []).map((c) => ({
        name: expenseCategories[c.category].label,
        population: Number(c.total),
        color: expenseCategories[c.category].color,
        legendFontColor: colors.text,
        legendFontSize: 12,
      })),
    [budget],
  );

  const openForm = (expense: Expense | null) => {
    setEditing(expense);
    setFormVisible(true);
  };

  const save = async (input: ExpenseInput) => {
    if (editing) {
      await expenseApi.update(editing.id, input);
    } else {
      await expenseApi.create(tripId, input);
    }
    setFormVisible(false);
    await load();
  };

  const confirmDelete = (expense: Expense) =>
    Alert.alert('Supprimer cette dépense ?', `${expense.title} · ${formatMoney(expense.amount, expense.currency)}`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await expenseApi.remove(expense.id);
            await load();
          } catch (e) {
            Alert.alert('Erreur', errorMessage(e));
          }
        },
      },
    ]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const currency = budget?.currency ?? 'MAD';
  const levelColor = budget ? alertColors[budget.alertLevel] : colors.success;
  const progress = Math.min(budget?.percentUsed ?? 0, 100);

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Budget et dépenses',
          headerRight: () => (
            <Pressable onPress={() => router.push(`/trips/${tripId}/settlements`)} hitSlop={10}>
              <Text style={styles.headerLink}>Remboursements</Text>
            </Pressable>
          ),
        }}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        {error && (
          <Pressable style={styles.errorBanner} onPress={load}>
            <Text style={styles.errorText}>{error} — Toucher pour réessayer</Text>
          </Pressable>
        )}

        {budget && (
          <>
            {/* Synthèse */}
            <View style={styles.card}>
              <Text style={styles.cardLabel}>Budget restant</Text>
              <Text style={[styles.remaining, { color: budget.remaining < 0 ? colors.danger : colors.text }]}>
                {formatMoney(budget.remaining, currency)}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: levelColor }]} />
              </View>
              <Text style={styles.muted}>
                {formatMoney(budget.totalSpent, currency)} dépensés sur {formatMoney(budget.initialBudget, currency)} (
                {budget.percentUsed.toFixed(0)} %)
              </Text>
            </View>

            {budget.alertMessage && (
              <View style={[styles.alert, { backgroundColor: budget.exceeded ? '#FDECEA' : '#FFF4E0' }]}>
                <Text style={[styles.alertText, { color: levelColor }]}>
                  {budget.exceeded ? '⚠️ ' : '🔔 '}
                  {budget.alertMessage}
                </Text>
              </View>
            )}

            {/* Prévisionnel vs réel */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Prévisionnel / réel</Text>
              <CompareBar label="Budget prévisionnel" value={budget.initialBudget} max={maxOf(budget)} color={colors.primary} currency={currency} />
              <CompareBar label="Coût estimé des activités" value={budget.estimatedActivitiesCost} max={maxOf(budget)} color={colors.accent} currency={currency} />
              <CompareBar label="Dépenses réelles" value={budget.totalSpent} max={maxOf(budget)} color={levelColor} currency={currency} />
            </View>

            {/* Répartition par catégorie */}
            {pieData.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Dépenses par catégorie</Text>
                <PieChart
                  data={pieData}
                  width={width - 64}
                  height={190}
                  accessor="population"
                  backgroundColor="transparent"
                  paddingLeft="8"
                  chartConfig={{ color: () => colors.primary, labelColor: () => colors.text }}
                />
                {budget.byCategory.map((c) => (
                  <View key={c.category} style={styles.categoryRow}>
                    <View style={[styles.dot, { backgroundColor: expenseCategories[c.category].color }]} />
                    <Text style={styles.categoryLabel}>{expenseCategories[c.category].label}</Text>
                    <Text style={styles.muted}>{c.percent.toFixed(0)} %</Text>
                    <Text style={styles.categoryAmount}>{formatMoney(c.total, currency)}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {/* Liste des dépenses */}
        <View style={styles.listHeader}>
          <Text style={styles.sectionTitle}>Dépenses ({expenses.length})</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Toutes" active={filter == null} onPress={() => setFilter(null)} />
          {(Object.keys(expenseCategories) as ExpenseCategory[]).map((key) => (
            <Chip
              key={key}
              label={expenseCategories[key].label}
              color={expenseCategories[key].color}
              active={filter === key}
              onPress={() => setFilter(key)}
            />
          ))}
        </ScrollView>

        {filtered.length === 0 && <Text style={styles.empty}>Aucune dépense enregistrée.</Text>}

        {filtered.map((e) => (
          <Pressable key={e.id} style={styles.expenseRow} onPress={() => openForm(e)} onLongPress={() => confirmDelete(e)}>
            <View style={[styles.categoryIcon, { backgroundColor: expenseCategories[e.category].color }]}>
              <Text style={styles.categoryIconText}>{expenseCategories[e.category].label.charAt(0)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.expenseTitle}>{e.title}</Text>
              <Text style={styles.muted}>
                {formatDate(e.expenseDate)} · payé par {e.paidByName ?? '—'} · {e.shares.length} pers.
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.expenseAmount}>{formatMoney(e.amount, e.currency)}</Text>
              {e.currency !== e.tripCurrency && (
                <Text style={styles.muted}>≈ {formatMoney(e.amountInTripCurrency, e.tripCurrency)}</Text>
              )}
            </View>
          </Pressable>
        ))}
        {filtered.length > 0 && <Text style={styles.hint}>Appui long sur une dépense pour la supprimer.</Text>}
      </ScrollView>

      <Pressable style={styles.fab} onPress={() => openForm(null)}>
        <Text style={styles.fabText}>＋</Text>
      </Pressable>

      <ExpenseFormModal
        visible={formVisible}
        expense={editing}
        participants={participants}
        tripCurrency={currency}
        onClose={() => setFormVisible(false)}
        onSubmit={save}
      />
    </View>
  );
}

function maxOf(budget: Budget): number {
  return Math.max(budget.initialBudget, budget.estimatedActivitiesCost, budget.totalSpent, 1);
}

function CompareBar({ label, value, max, color, currency }: { label: string; value: number; max: number; color: string; currency: string }) {
  return (
    <View style={styles.compareRow}>
      <View style={styles.compareHeader}>
        <Text style={styles.compareLabel}>{label}</Text>
        <Text style={styles.compareValue}>{formatMoney(value, currency)}</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.min((value / max) * 100, 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function Chip({ label, active, color = colors.primary, onPress }: { label: string; active: boolean; color?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && { backgroundColor: color, borderColor: color }]}>
      <Text style={[styles.chipText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

// ------------------------------------------------------------------ Formulaire de dépense

interface ExpenseFormProps {
  visible: boolean;
  expense: Expense | null;
  participants: Participant[];
  tripCurrency: Currency;
  onClose: () => void;
  onSubmit: (input: ExpenseInput) => Promise<void>;
}

function ExpenseFormModal({ visible, expense, participants, tripCurrency, onClose, onSubmit }: ExpenseFormProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(tripCurrency);
  const [category, setCategory] = useState<ExpenseCategory>('FOOD');
  const [date, setDate] = useState(todayIso());
  const [paidBy, setPaidBy] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [splitType, setSplitType] = useState<SplitType>('EQUAL');
  const [selected, setSelected] = useState<number[]>([]);
  const [customShares, setCustomShares] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setTitle(expense?.title ?? '');
    setAmount(expense ? String(expense.amount) : '');
    setCurrency(expense?.currency ?? tripCurrency);
    setCategory(expense?.category ?? 'FOOD');
    setDate(expense?.expenseDate ?? todayIso());
    setPaidBy(expense?.paidBy ?? null);
    setDescription(expense?.description ?? '');
    setSplitType(expense?.splitType ?? 'EQUAL');
    setSelected(expense ? expense.shares.map((s) => s.userId) : participants.map((p) => p.userId));
    setCustomShares(
      expense ? Object.fromEntries(expense.shares.map((s) => [s.userId, String(s.amount)])) : {},
    );
  }, [visible, expense, participants, tripCurrency]);

  const toggleParticipant = (userId: number) =>
    setSelected((prev) => (prev.includes(userId) ? prev.filter((idValue) => idValue !== userId) : [...prev, userId]));

  const parsedAmount = Number(amount.replace(',', '.'));
  const customTotal = Object.values(customShares).reduce((sum, v) => sum + (Number(v.replace(',', '.')) || 0), 0);

  const submit = async () => {
    if (!title.trim()) return Alert.alert('Champ obligatoire', 'Le titre est obligatoire.');
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) return Alert.alert('Montant invalide', 'Saisissez un montant positif.');
    if (!DATE_REGEX.test(date)) return Alert.alert('Date invalide', 'Format attendu : AAAA-MM-JJ.');

    const input: ExpenseInput = {
      title: title.trim(),
      amount: Math.round(parsedAmount * 100) / 100,
      currency,
      category,
      expenseDate: date,
      paidBy: paidBy ?? undefined,
      description: description.trim() || null,
      splitType,
    };
    if (splitType === 'EQUAL') {
      if (selected.length === 0) return Alert.alert('Répartition', 'Sélectionnez au moins un participant.');
      input.participantIds = selected;
    } else {
      const shares = Object.entries(customShares)
        .map(([userId, value]) => ({ userId: Number(userId), amount: Number(value.replace(',', '.')) || 0 }))
        .filter((s) => s.amount > 0);
      if (shares.length === 0) return Alert.alert('Répartition', 'Saisissez la part d’au moins un participant.');
      input.shares = shares;
    }

    setSaving(true);
    try {
      await onSubmit(input);
    } catch (e) {
      Alert.alert('Erreur', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.modalHeader}>
          <Pressable onPress={onClose}><Text style={styles.headerLink}>Annuler</Text></Pressable>
          <Text style={styles.modalTitle}>{expense ? 'Modifier la dépense' : 'Nouvelle dépense'}</Text>
          <Pressable onPress={submit} disabled={saving}>
            <Text style={[styles.headerLink, saving && { opacity: 0.4 }]}>Enregistrer</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <Field label="Titre *" value={title} onChangeText={setTitle} placeholder="Dîner place Jemaa el-Fna" />
          <View style={styles.formRow}>
            <Field style={{ flex: 1 }} label="Montant *" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="250" />
            <Field style={{ flex: 1 }} label="Date" value={date} onChangeText={setDate} placeholder="2026-12-20" />
          </View>

          <Text style={styles.label}>Devise</Text>
          <View style={styles.wrap}>
            {CURRENCIES.map((c) => (
              <Chip key={c} label={c} active={currency === c} onPress={() => setCurrency(c)} />
            ))}
          </View>
          {currency !== tripCurrency && (
            <Text style={styles.hint}>Le montant sera converti en {tripCurrency} (taux indicatif).</Text>
          )}

          <Text style={styles.label}>Catégorie</Text>
          <View style={styles.wrap}>
            {(Object.keys(expenseCategories) as ExpenseCategory[]).map((key) => (
              <Chip
                key={key}
                label={expenseCategories[key].label}
                color={expenseCategories[key].color}
                active={category === key}
                onPress={() => setCategory(key)}
              />
            ))}
          </View>

          <Text style={styles.label}>Payé par</Text>
          <View style={styles.wrap}>
            <Chip label="Moi" active={paidBy == null} onPress={() => setPaidBy(null)} />
            {participants.map((p) => (
              <Chip key={p.userId} label={p.name} active={paidBy === p.userId} onPress={() => setPaidBy(p.userId)} />
            ))}
          </View>

          <Text style={styles.label}>Répartition</Text>
          <View style={styles.wrap}>
            <Chip label="Parts égales" active={splitType === 'EQUAL'} onPress={() => setSplitType('EQUAL')} />
            <Chip label="Personnalisée" active={splitType === 'CUSTOM'} onPress={() => setSplitType('CUSTOM')} />
          </View>

          {splitType === 'EQUAL' ? (
            <View style={styles.wrap}>
              {participants.map((p) => (
                <Chip key={p.userId} label={p.name} active={selected.includes(p.userId)} color={colors.success} onPress={() => toggleParticipant(p.userId)} />
              ))}
              {selected.length > 0 && parsedAmount > 0 && (
                <Text style={[styles.hint, { width: '100%' }]}>
                  ≈ {formatMoney(parsedAmount / selected.length, currency)} par personne
                </Text>
              )}
            </View>
          ) : (
            <View>
              {participants.map((p) => (
                <View key={p.userId} style={styles.shareRow}>
                  <Text style={{ flex: 1, color: colors.text }}>{p.name}</Text>
                  <TextInput
                    style={[styles.input, { width: 120, textAlign: 'right' }]}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={colors.muted}
                    value={customShares[p.userId] ?? ''}
                    onChangeText={(v) => setCustomShares((prev) => ({ ...prev, [p.userId]: v }))}
                  />
                </View>
              ))}
              <Text style={styles.hint}>
                Total des parts : {formatMoney(customTotal, tripCurrency)} — doit égaler le montant en {tripCurrency}.
              </Text>
            </View>
          )}

          <Field label="Description" value={description} onChangeText={setDescription} multiline />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({ label, style, multiline, ...props }: ComponentProps<typeof TextInput> & { label: string }) {
  return (
    <View style={[{ marginBottom: 12 }, style]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor={colors.muted}
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 16, paddingBottom: 100 },
  headerLink: { color: colors.accent, fontSize: 15, fontWeight: '600' },
  muted: { color: colors.muted, fontSize: 13 },
  hint: { color: colors.muted, fontSize: 12, fontStyle: 'italic', marginTop: 4, marginBottom: 8 },

  errorBanner: { backgroundColor: '#FDECEA', padding: 10, borderRadius: 10, marginBottom: 12 },
  errorText: { color: colors.danger, textAlign: 'center' },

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
  cardLabel: { color: colors.muted, fontSize: 13 },
  remaining: { fontSize: 30, fontWeight: '800', marginVertical: 6 },
  progressTrack: { height: 10, backgroundColor: colors.primaryLight, borderRadius: 5, overflow: 'hidden', marginVertical: 6 },
  progressFill: { height: '100%', borderRadius: 5 },
  alert: { borderRadius: 12, padding: 12, marginBottom: 12 },
  alertText: { fontWeight: '600' },

  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 8 },
  compareRow: { marginBottom: 8 },
  compareHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  compareLabel: { color: colors.text, fontSize: 13 },
  compareValue: { color: colors.text, fontSize: 13, fontWeight: '600' },

  categoryRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  categoryLabel: { flex: 1, color: colors.text },
  categoryAmount: { fontWeight: '600', color: colors.text, minWidth: 110, textAlign: 'right' },

  listHeader: { marginTop: 8 },
  chips: { gap: 8, paddingBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.card },
  chipText: { color: colors.text, fontSize: 13 },
  empty: { color: colors.muted, textAlign: 'center', marginVertical: 24 },

  expenseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  categoryIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  categoryIconText: { color: '#fff', fontWeight: '700' },
  expenseTitle: { fontWeight: '600', color: colors.text, fontSize: 15 },
  expenseAmount: { fontWeight: '700', color: colors.text },

  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  fabText: { color: '#fff', fontSize: 28, lineHeight: 30 },

  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 54 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.card,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  form: { padding: 16, paddingBottom: 48 },
  formRow: { flexDirection: 'row', gap: 8 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
});
