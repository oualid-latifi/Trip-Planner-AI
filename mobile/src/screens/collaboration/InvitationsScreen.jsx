import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { collabApi, collabErrorMessage } from '../../services/api/collabApi';

const ROLE_LABEL = { EDITOR: 'Éditeur (peut modifier)', VIEWER: 'Lecteur (consultation)' };

/** Invitations reçues : accepter, refuser ou rejoindre avec un code (§4.7). */
export default function InvitationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setItems(await collabApi.myInvitations()); }
    catch (e) { Alert.alert('Erreur', collabErrorMessage(e)); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const respond = async (inv, accept) => {
    setBusy(true);
    try {
      if (accept) {
        await collabApi.accept(inv.id);
        Alert.alert('Bienvenue !', `Vous participez à « ${inv.tripTitle} ».`, [
          { text: 'Plus tard' }, { text: 'Ouvrir', onPress: () => router.push(`/trips/${inv.tripId}`) },
        ]);
      } else {
        await collabApi.decline(inv.id);
      }
      setItems((l) => l.filter((i) => i.id !== inv.id));
    } catch (e) {
      Alert.alert('Erreur', collabErrorMessage(e));
    } finally { setBusy(false); }
  };

  const join = async () => {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const member = await collabApi.join(code.trim());
      setCode('');
      Alert.alert('Voyage rejoint', `Votre rôle : ${ROLE_LABEL[member.role] ?? member.role}`);
      load();
    } catch (e) {
      Alert.alert('Code invalide', collabErrorMessage(e));
    } finally { setBusy(false); }
  };

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: true, title: 'Invitations' }} />
      <View style={styles.joinBox}>
        <Text style={styles.label}>Rejoindre avec un code</Text>
        <View style={styles.joinRow}>
          <TextInput style={styles.input} value={code} onChangeText={(t) => setCode(t.toUpperCase())}
            placeholder="CODE" autoCapitalize="characters" maxLength={16} />
          <TouchableOpacity style={[styles.joinBtn, busy && { opacity: 0.6 }]} disabled={busy} onPress={join}>
            <Text style={styles.joinText}>Rejoindre</Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 30 }} color="#1E3A5F" /> : (
        <FlatList
          data={items}
          keyExtractor={(i) => String(i.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={items.length === 0 ? styles.emptyWrap : { padding: 12 }}
          ListEmptyComponent={<Text style={styles.empty}>Aucune invitation en attente</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{item.tripTitle}</Text>
              <Text style={styles.cardSub}>Invité par {item.invitedByName ?? 'un participant'} · {ROLE_LABEL[item.role] ?? item.role}</Text>
              <Text style={styles.cardSub}>Expire le {new Date(item.expiresAt).toLocaleDateString('fr-FR')}</Text>
              <View style={styles.actions}>
                <TouchableOpacity style={[styles.btn, styles.decline]} disabled={busy} onPress={() => respond(item, false)}>
                  <Text style={styles.declineText}>Refuser</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, styles.accept]} disabled={busy} onPress={() => respond(item, true)}>
                  <Text style={styles.acceptText}>Accepter</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  joinBox: { backgroundColor: '#fff', padding: 14, margin: 12, borderRadius: 12 },
  label: { fontWeight: '600', color: '#374151', marginBottom: 8 },
  joinRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 12, letterSpacing: 2 },
  joinBtn: { backgroundColor: '#1E3A5F', borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' },
  joinText: { color: '#fff', fontWeight: '600' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { color: '#9CA3AF' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10 },
  cardTitle: { fontWeight: '700', fontSize: 16, color: '#111827' },
  cardSub: { color: '#6B7280', marginTop: 3 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, borderRadius: 10, padding: 12, alignItems: 'center' },
  decline: { backgroundColor: '#E5E7EB' }, declineText: { color: '#374151', fontWeight: '600' },
  accept: { backgroundColor: '#E8623A' }, acceptText: { color: '#fff', fontWeight: '600' },
});
