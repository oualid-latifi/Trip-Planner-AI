import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';

const PRIMARY = '#1E3A5F';
const ACCENT = '#E8623A';

/** Onglet Assistant IA : accès à la génération, nouvelle conversation et historique (§4.11). */
export default function AiChatTabScreen() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await aiApi.conversations());
    } catch (e) {
      Alert.alert('Erreur', aiErrorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const remove = (item) =>
    Alert.alert('Supprimer', `Supprimer « ${item.title} » ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive',
        onPress: async () => {
          try { await aiApi.removeConversation(item.id); setItems((l) => l.filter((c) => c.id !== item.id)); }
          catch (e) { Alert.alert('Erreur', aiErrorMessage(e)); }
        },
      },
    ]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Assistant IA</Text>
        <Text style={styles.sub}>Générez et modifiez vos voyages en discutant</Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={[styles.action, { backgroundColor: ACCENT }]} onPress={() => router.push('/ai/generate')}>
          <Ionicons name="sparkles" size={20} color="#fff" />
          <Text style={styles.actionText}>Générer un voyage</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.action, { backgroundColor: '#0F766E' }]} onPress={() => router.push('/ai/suggest')}>
          <Ionicons name="compass" size={20} color="#fff" />
          <Text style={styles.actionText}>Idées selon budget</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.action, { backgroundColor: PRIMARY }]} onPress={() => router.push('/chat/new')}>
          <Ionicons name="chatbubbles" size={20} color="#fff" />
          <Text style={styles.actionText}>Nouvelle discussion</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.section}>Historique des conversations</Text>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 32 }} color={PRIMARY} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={items.length === 0 ? styles.emptyWrap : { paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={<Text style={styles.empty}>Aucune conversation pour le moment.</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.row} onPress={() => router.push(`/chat/${item.id}`)} onLongPress={() => remove(item)}>
              <Ionicons name="chatbubble-ellipses-outline" size={22} color={PRIMARY} />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.rowSub}>{new Date(item.updatedAt).toLocaleString('fr-FR')}</Text>
              </View>
              <TouchableOpacity onPress={() => remove(item)} hitSlop={10}>
                <Ionicons name="trash-outline" size={20} color="#9CA3AF" />
              </TouchableOpacity>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  header: { backgroundColor: PRIMARY, paddingTop: 56, paddingBottom: 20, paddingHorizontal: 20 },
  title: { color: '#fff', fontSize: 24, fontWeight: '700' },
  sub: { color: '#CBD5E1', marginTop: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, padding: 16 },
  action: { flexBasis: '30%', flexGrow: 1, borderRadius: 12, padding: 14, alignItems: 'center', gap: 6 },
  actionText: { color: '#fff', fontWeight: '600' },
  section: { marginHorizontal: 16, marginBottom: 8, fontWeight: '700', color: '#374151' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 12 },
  rowTitle: { fontWeight: '600', color: '#111827' },
  rowSub: { color: '#6B7280', fontSize: 12, marginTop: 2 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { color: '#9CA3AF' },
});
