import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack } from 'expo-router';
import { listChanges } from '../../database/pendingChanges';
import { useOfflineState } from '../../hooks/useOfflineState';
import { discardFailed, resolveKeepMine, resolveKeepServer, syncNow } from '../../services/sync/syncService';

const ENTITY = { ACTIVITY: 'Activité', EXPENSE: 'Dépense' };
const OP = { CREATE: 'Ajout', UPDATE: 'Modification', DELETE: 'Suppression' };

/** Modifications hors ligne : en attente, conflits (garder ma version / celle du serveur) et échecs. */
export default function SyncScreen() {
  const state = useOfflineState();
  const [items, setItems] = useState([]);

  const load = useCallback(async () => setItems(await listChanges()), []);
  useEffect(() => { load(); }, [load, state.pending, state.conflicts, state.failed]);

  const label = (c) => `${OP[c.op]} · ${ENTITY[c.entity]}${c.payload?.name || c.payload?.title ? ` « ${c.payload.name ?? c.payload.title} »` : ''}`;

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ headerShown: true, title: 'Synchronisation' }} />
      <View style={styles.status}>
        <Text style={styles.statusText}>{state.online ? '🟢 En ligne' : '🔴 Hors ligne'}
          {state.lastSync ? ` · dernière synchro ${new Date(state.lastSync).toLocaleTimeString('fr-FR')}` : ''}</Text>
        <TouchableOpacity disabled={!state.online || state.syncing} onPress={syncNow}>
          <Text style={[styles.syncBtn, (!state.online || state.syncing) && { opacity: 0.4 }]}>
            {state.syncing ? 'Synchronisation…' : 'Synchroniser'}
          </Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={items}
        keyExtractor={(c) => c.clientId}
        contentContainerStyle={items.length === 0 ? styles.emptyWrap : { padding: 12 }}
        ListEmptyComponent={<Text style={styles.empty}>Tout est synchronisé ✓</Text>}
        renderItem={({ item }) => (
          <View style={[styles.card, item.status === 'CONFLICT' && styles.conflict, item.status === 'FAILED' && styles.failed]}>
            <Text style={styles.title}>{label(item)}</Text>
            {item.status === 'PENDING' && <Text style={styles.sub}>En attente de connexion…</Text>}
            {item.status === 'CONFLICT' && (
              <>
                <Text style={styles.sub}>Modifié par un autre participant depuis votre dernière synchronisation.</Text>
                {item.serverState && (
                  <Text style={styles.server}>Version du serveur : {item.serverState.name ?? item.serverState.title}</Text>
                )}
                <View style={styles.actions}>
                  <TouchableOpacity style={[styles.btn, { backgroundColor: '#E5E7EB' }]} onPress={() => resolveKeepServer(item.clientId).then(load)}>
                    <Text style={{ fontWeight: '600', color: '#374151' }}>Garder le serveur</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btn, { backgroundColor: '#E8623A' }]} onPress={() => resolveKeepMine(item.clientId).then(load)}>
                    <Text style={{ fontWeight: '600', color: '#fff' }}>Garder la mienne</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
            {item.status === 'FAILED' && (
              <>
                <Text style={styles.sub}>{item.message ?? 'Modification refusée par le serveur.'}</Text>
                <TouchableOpacity style={[styles.btn, { backgroundColor: '#E5E7EB', marginTop: 8 }]}
                  onPress={() => Alert.alert('Abandonner', 'Cette modification sera supprimée.', [
                    { text: 'Annuler', style: 'cancel' },
                    { text: 'Abandonner', style: 'destructive', onPress: () => discardFailed(item.clientId).then(load) },
                  ])}>
                  <Text style={{ fontWeight: '600', color: '#374151' }}>Abandonner</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  status: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, backgroundColor: '#fff' },
  statusText: { color: '#374151', flex: 1 },
  syncBtn: { color: '#E8623A', fontWeight: '700' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { color: '#6B7280' },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderLeftWidth: 4, borderLeftColor: '#9CA3AF' },
  conflict: { borderLeftColor: '#F59E0B' },
  failed: { borderLeftColor: '#B91C1C' },
  title: { fontWeight: '700', color: '#111827' },
  sub: { color: '#6B7280', marginTop: 4 },
  server: { color: '#374151', marginTop: 4, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  btn: { flex: 1, borderRadius: 10, padding: 11, alignItems: 'center' },
});
