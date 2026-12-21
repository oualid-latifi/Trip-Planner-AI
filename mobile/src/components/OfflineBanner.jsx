import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOfflineState } from '../hooks/useOfflineState';
import { checkConnection, syncNow } from '../services/sync/syncService';
import { font, palette, space } from '../ui';

/**
 * Bandeau global qui distingue clairement :
 *  – hors ligne (données en cache) ; – modifications en attente (file locale) ;
 *  – conflits / échecs à résoudre (jamais supprimés sans action de l'utilisateur) ; – synchronisation en cours.
 */
export default function OfflineBanner() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { online, syncing, pending, conflicts, failed } = useOfflineState();
  const needsAttention = conflicts + failed > 0;
  if (online && pending === 0 && !needsAttention && !syncing) return null;

  let text; let bg = palette.warning; let icon = 'cloud-offline-outline'; let action = null;
  if (!online) {
    text = `Hors ligne : vous voyez les données déjà chargées${pending ? ` · ${pending} modification(s) en attente d’envoi` : ''}`;
    action = { label: 'Réessayer', run: checkConnection, hint: 'Teste la connexion au serveur' };
  } else if (syncing) {
    text = 'Synchronisation de vos modifications…'; bg = palette.info; icon = 'sync-outline';
  } else if (needsAttention) {
    const parts = [conflicts ? `${conflicts} conflit(s)` : null, failed ? `${failed} échec(s)` : null].filter(Boolean).join(' · ');
    text = `${parts} : vos modifications sont conservées, à vérifier`; bg = palette.danger; icon = 'warning-outline';
    action = { label: 'Résoudre', run: () => router.push('/sync'), hint: 'Ouvre l’écran de synchronisation' };
  } else {
    text = `${pending} modification(s) enregistrée(s) sur cet appareil, en attente d’envoi`; bg = palette.info; icon = 'time-outline';
    action = { label: 'Synchroniser', run: syncNow, hint: 'Envoie les modifications au serveur' };
  }

  return (
    <View style={[styles.bar, { backgroundColor: bg, paddingTop: Platform.OS === 'web' ? space.sm : insets.top + space.xs }]}
      accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name={icon} size={16} color="#fff" />
      <Text style={styles.text}>{text}</Text>
      {action ? (
        <Pressable onPress={action.run} accessibilityRole="button" accessibilityLabel={action.label} accessibilityHint={action.hint}
          style={({ focused }) => [styles.action, focused && styles.focus]}>
          <Text style={styles.actionText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.sm, paddingHorizontal: space.md },
  text: { ...font.small, color: '#fff', flex: 1, fontWeight: '600' },
  action: { minHeight: 36, minWidth: 44, justifyContent: 'center', paddingHorizontal: space.sm },
  actionText: { ...font.caption, color: '#fff', textDecorationLine: 'underline', fontSize: 13 },
  focus: Platform.select({ web: { outlineWidth: 2, outlineColor: '#fff', outlineStyle: 'solid' }, default: {} }),
});
