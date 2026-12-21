import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert } from 'react-native';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';
import { Button, EmptyState, ErrorState, IconButton, Loading, Page, font, palette, radius, shadow, space } from '../../ui';

/** Onglet Assistant IA : accès à la génération, nouvelle discussion et historique (§4.11). */
export default function AiChatTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems(await aiApi.conversations());
    } catch (e) {
      setError(aiErrorMessage(e));
    } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const remove = (item) =>
    Alert.alert('Supprimer la conversation ?', `« ${item.title} » sera supprimée définitivement.`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try { await aiApi.removeConversation(item.id); setItems((l) => l.filter((c) => c.id !== item.id)); }
        catch (e) { Alert.alert('Suppression impossible', aiErrorMessage(e)); }
      } },
    ]);

  const header = (
    <View>
      <View style={styles.actions}>
        <Button title="Générer un voyage" icon="sparkles" variant="accent" onPress={() => router.push('/ai/generate')} style={styles.action}
          hint="Crée un programme jour par jour à partir de vos critères" />
        <Button title="Idées selon budget" icon="compass" variant="secondary" onPress={() => router.push('/ai/suggest')} style={styles.action}
          hint="Propose des destinations adaptées à votre budget" />
        <Button title="Nouvelle discussion" icon="chatbubbles" onPress={() => router.push('/chat/new')} style={styles.action}
          hint="Posez une question libre à l’assistant" />
      </View>
      <Text accessibilityRole="header" style={[font.heading, { color: palette.text, marginHorizontal: space.lg, marginBottom: space.sm }]}>Historique</Text>
    </View>
  );

  return (
    <Page>
      <View style={[styles.header, { paddingTop: insets.top + space.lg }]}>
        <Text accessibilityRole="header" style={[font.title, { color: '#fff' }]}>Assistant IA</Text>
        <Text style={[font.small, { color: '#DCE6F5', marginTop: 2 }]}>Générez et modifiez vos voyages en discutant</Text>
      </View>

      {loading ? <Loading style={{ flex: 1 }} label="Chargement des conversations…" /> : error && items.length === 0 ? (
        <View style={{ flex: 1 }}>{header}<ErrorState message={error} onRetry={load} /></View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(c) => String(c.id)}
          ListHeaderComponent={header}
          contentContainerStyle={{ paddingBottom: space.xxl }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          ListEmptyComponent={<EmptyState icon="chatbubble-ellipses-outline" title="Aucune conversation" message="Vos échanges avec l’assistant apparaîtront ici. Lancez une génération pour commencer." />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable onPress={() => router.push(`/chat/${item.id}`)} accessibilityRole="button"
                accessibilityLabel={`Ouvrir la conversation ${item.title}`} accessibilityHint="Appui long pour supprimer"
                onLongPress={() => remove(item)} style={({ focused }) => [styles.rowMain, focused && styles.focus]}>
                <Ionicons name="chatbubble-ellipses-outline" size={22} color={palette.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[font.bodyStrong, { color: palette.text }]} numberOfLines={1}>{item.title}</Text>
                  <Text style={[font.small, { color: palette.textMuted }]}>{new Date(item.updatedAt).toLocaleString('fr-FR')}</Text>
                </View>
              </Pressable>
              <IconButton icon="trash-outline" label={`Supprimer la conversation ${item.title}`} color={palette.textMuted} onPress={() => remove(item)} />
            </View>
          )}
        />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: palette.primary, paddingBottom: space.lg, paddingHorizontal: space.lg },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, padding: space.lg },
  action: { flexGrow: 1, flexBasis: 200 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.surface, marginHorizontal: space.lg, marginBottom: space.sm, borderRadius: radius.md, paddingRight: space.xs, ...shadow.card },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 56 },
  focus: { outlineWidth: 3, outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2 },
});
