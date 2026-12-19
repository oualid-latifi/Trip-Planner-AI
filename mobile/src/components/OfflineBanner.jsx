import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useOfflineState } from '../hooks/useOfflineState';
import { checkConnection, syncNow } from '../services/sync/syncService';

/** Bandeau global : hors ligne, modifications en attente, conflits à résoudre. */
export default function OfflineBanner() {
  const router = useRouter();
  const { online, syncing, pending, conflicts, failed } = useOfflineState();
  const needsAttention = conflicts + failed > 0;
  if (online && pending === 0 && !needsAttention && !syncing) return null;

  let text;
  let color = '#92400E';
  if (!online) text = `Hors ligne — consultation des données enregistrées${pending ? ` · ${pending} modification(s) en attente` : ''}`;
  else if (syncing) { text = 'Synchronisation…'; color = '#1D4ED8'; }
  else if (needsAttention) { text = `${conflicts + failed} modification(s) à vérifier`; color = '#B91C1C'; }
  else text = `${pending} modification(s) en attente de synchronisation`;

  return (
    <View style={[styles.bar, { backgroundColor: color }]}>
      <Text style={styles.text} numberOfLines={1}>{text}</Text>
      {!online && (<TouchableOpacity onPress={checkConnection}><Text style={styles.action}>Réessayer</Text></TouchableOpacity>)}
      {online && !syncing && (needsAttention ? (
        <TouchableOpacity onPress={() => router.push('/sync')}><Text style={styles.action}>Résoudre</Text></TouchableOpacity>
      ) : pending > 0 ? (
        <TouchableOpacity onPress={syncNow}><Text style={styles.action}>Synchroniser</Text></TouchableOpacity>
      ) : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 36, paddingBottom: 6, paddingHorizontal: 12 },
  text: { color: '#fff', fontSize: 12, flex: 1 },
  action: { color: '#fff', fontWeight: '700', fontSize: 12, marginLeft: 10, textDecorationLine: 'underline' },
});
