import { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { tripsApi, TripRequest } from '../../services/api/tripsApi';

const CURRENCIES = ['MAD', 'EUR', 'USD', 'GBP'];

export default function TripFormScreen() {
  const router  = useRouter();
  const { editId } = useLocalSearchParams<{ editId?: string }>();
  const isEdit  = !!editId;

  const [title, setTitle]                   = useState('');
  const [destination, setDestination]       = useState('');
  const [departureDate, setDepartureDate]   = useState('');
  const [returnDate, setReturnDate]         = useState('');
  const [participantCount, setParticipantCount] = useState('1');
  const [budget, setBudget]                 = useState('');
  const [currency, setCurrency]             = useState('MAD');
  const [description, setDescription]       = useState('');
  const [loading, setLoading]               = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const res = await tripsApi.get(Number(editId));
        const t = res.data.data;
        setTitle(t.title);
        setDestination(t.destination);
        setDepartureDate(t.departureDate);
        setReturnDate(t.returnDate);
        setParticipantCount(String(t.participantCount));
        setBudget(t.budget != null ? String(t.budget) : '');
        setCurrency(t.currency);
        setDescription(t.description ?? '');
      } catch {
        Alert.alert('Erreur', 'Impossible de charger le voyage.');
      }
    })();
  }, [editId]);

  const validate = () => {
    if (!title.trim() || !destination.trim() || !departureDate || !returnDate) {
      Alert.alert('Erreur', 'Titre, destination et dates sont obligatoires.'); return false;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(departureDate) || !/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
      Alert.alert('Erreur', 'Format de date invalide. Utilisez AAAA-MM-JJ.'); return false;
    }
    if (departureDate > returnDate) {
      Alert.alert('Erreur', 'La date de retour doit être après le départ.'); return false;
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    const payload: TripRequest = {
      title:            title.trim(),
      destination:      destination.trim(),
      departureDate,
      returnDate,
      participantCount: parseInt(participantCount, 10) || 1,
      budget:           budget ? parseFloat(budget) : undefined,
      currency,
      description:      description.trim() || undefined,
    };
    try {
      if (isEdit) {
        await tripsApi.update(Number(editId), payload);
        Alert.alert('Succès', 'Voyage modifié.');
        router.push(`/trips/${editId}`);
      } else {
        const res = await tripsApi.create(payload);
        Alert.alert('Succès', 'Voyage créé !');
        router.push(`/trips/${res.data.data.id}`);
      }
    } catch (e: any) {
      Alert.alert('Erreur', e?.response?.data?.message ?? 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{isEdit ? 'Modifier le voyage' : 'Nouveau voyage'}</Text>

        <Field label="Titre *" value={title} onChangeText={setTitle} placeholder="Ex: Vacances à Marrakech" />
        <Field label="Destination *" value={destination} onChangeText={setDestination} placeholder="Ex: Marrakech" />
        <Field label="Date de départ * (AAAA-MM-JJ)" value={departureDate} onChangeText={setDepartureDate} placeholder="2025-07-01" />
        <Field label="Date de retour * (AAAA-MM-JJ)" value={returnDate} onChangeText={setReturnDate} placeholder="2025-07-07" />
        <Field label="Nombre de participants" value={participantCount} onChangeText={setParticipantCount} keyboardType="numeric" />
        <Field label="Budget" value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="Ex: 3000" />

        <Text style={styles.label}>Devise</Text>
        <View style={styles.currencies}>
          {CURRENCIES.map(c => (
            <TouchableOpacity
              key={c} style={[styles.currencyBtn, currency === c && styles.currencyBtnActive]}
              onPress={() => setCurrency(c)}>
              <Text style={[styles.currencyText, currency === c && styles.currencyTextActive]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={description} onChangeText={setDescription}
          placeholder="Description optionnelle…" multiline numberOfLines={4}
        />

        <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
          <Text style={styles.buttonText}>{loading ? 'Enregistrement…' : (isEdit ? 'Enregistrer' : 'Créer le voyage')}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.cancelBtn} onPress={() => router.back()}>
          <Text style={styles.cancelText}>Annuler</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label, value, onChangeText, placeholder, keyboardType,
}: {
  label: string; value: string; onChangeText: (t: string) => void;
  placeholder?: string; keyboardType?: any;
}) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input} value={value} onChangeText={onChangeText}
        placeholder={placeholder} keyboardType={keyboardType ?? 'default'}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container:          { padding: 20, backgroundColor: '#f5f5f5', flexGrow: 1 },
  title:              { fontSize: 22, fontWeight: 'bold', color: '#1E3A5F', marginBottom: 20 },
  label:              { fontSize: 13, color: '#555', marginBottom: 4, fontWeight: '500' },
  input:              { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, marginBottom: 16, fontSize: 15, backgroundColor: '#fff' },
  multiline:          { height: 90, textAlignVertical: 'top' },
  currencies:         { flexDirection: 'row', gap: 8, marginBottom: 16 },
  currencyBtn:        { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' },
  currencyBtnActive:  { borderColor: '#1E3A5F', backgroundColor: '#1E3A5F' },
  currencyText:       { color: '#333', fontWeight: '600' },
  currencyTextActive: { color: '#fff' },
  button:             { backgroundColor: '#1E3A5F', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 10 },
  buttonText:         { color: '#fff', fontSize: 16, fontWeight: '600' },
  cancelBtn:          { borderRadius: 8, padding: 14, alignItems: 'center' },
  cancelText:         { color: '#888', fontSize: 15 },
});
