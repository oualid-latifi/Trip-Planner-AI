import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, KeyboardAvoidingView, Platform, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';
import { tripsApi } from '../../services/api/tripsApi';

const PRIMARY = '#1E3A5F';
const ACCENT = '#E8623A';
const SUGGESTIONS = [
  'Que puis-je visiter ?',
  'Propose-moi des activités moins chères',
  'Ajoute une journée de détente',
  'Réduis le budget du voyage',
  'Organise les activités pour éviter les déplacements inutiles',
];

/** Conversation avec l'assistant. conversationId = "new" pour une nouvelle discussion. */
export default function ChatScreen() {
  const { conversationId: param, tripId: tripParam } = useLocalSearchParams();
  const router = useRouter();
  const isNew = param === 'new';
  const [conversationId, setConversationId] = useState(isNew ? null : Number(param));
  const [tripId, setTripId] = useState(tripParam ? Number(tripParam) : null);
  const [trips, setTrips] = useState([]);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(!isNew);
  const listRef = useRef(null);

  useEffect(() => {
    if (isNew) tripsApi.list().then((r) => setTrips(r.data.data)).catch(() => {});
    else {
      aiApi.history(Number(param))
        .then(setMessages)
        .catch((e) => Alert.alert('Erreur', aiErrorMessage(e)))
        .finally(() => setLoading(false));
      // Retrouve le voyage lié à la conversation : sans lui, « Confirmer » reste désactivé.
      aiApi.conversations()
        .then((list) => {
          const found = list.find((c) => c.id === Number(param));
          if (found?.tripId) setTripId((t) => t ?? found.tripId);
        })
        .catch(() => {});
    }
  }, [param, isNew]);

  const scrollDown = () => setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);

  const send = useCallback(async (content) => {
    const message = (content ?? text).trim();
    if (!message || sending) return;
    setText('');
    setSending(true);
    setMessages((l) => [...l, { id: `tmp-${Date.now()}`, role: 'USER', content: message }]);
    scrollDown();
    try {
      const res = await aiApi.chat({ conversationId, tripId, message });
      setConversationId(res.conversationId);
      setMessages((l) => [...l, res.message]);
    } catch (e) {
      setMessages((l) => [...l, { id: `err-${Date.now()}`, role: 'ASSISTANT', content: `⚠️ ${aiErrorMessage(e)}`, error: true }]);
    } finally {
      setSending(false);
      scrollDown();
    }
  }, [text, sending, conversationId, tripId]);

  // Réessayer : retire le message d'erreur et renvoie la dernière question de l'utilisateur.
  const retry = (errMsg) => {
    const idx = messages.findIndex((m) => m.id === errMsg.id);
    const last = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'USER');
    if (!last) return;
    setMessages((l) => l.filter((m) => m.id !== errMsg.id && m.id !== last.id));
    send(last.content);
  };

  const updateStatus = (id, proposalStatus) =>
    setMessages((l) => l.map((m) => (m.id === id ? { ...m, proposalStatus } : m)));

  const confirm = async (message, replace) => {
    const target = tripId;
    try {
      await aiApi.confirm(message.id, replace);
      updateStatus(message.id, 'CONFIRMED');
      Alert.alert('Programme enregistré', 'Les activités ont été ajoutées à votre itinéraire.', [
        { text: 'Plus tard' },
        ...(target ? [{ text: "Voir l'itinéraire", onPress: () => router.push(`/trips/${target}/itinerary`) }] : []),
      ]);
    } catch (e) {
      Alert.alert('Enregistrement impossible', aiErrorMessage(e));
    }
  };

  const dismiss = async (message) => {
    try { await aiApi.dismiss(message.id); updateStatus(message.id, 'DISMISSED'); }
    catch (e) { Alert.alert('Erreur', aiErrorMessage(e)); }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: 'Assistant IA', headerShown: true }} />
      {isNew && messages.length === 0 && trips.length > 0 && (
        <View style={styles.tripBar}>
          <Text style={styles.tripBarLabel}>Voyage concerné :</Text>
          <FlatList horizontal data={trips} keyExtractor={(t) => String(t.id)} showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => (
              <TouchableOpacity onPress={() => setTripId(tripId === item.id ? null : item.id)}
                style={[styles.chip, tripId === item.id && styles.chipActive]}>
                <Text style={[styles.chipText, tripId === item.id && { color: '#fff' }]}>{item.title}</Text>
              </TouchableOpacity>
            )} />
        </View>
      )}

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={PRIMARY} /> : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: 12, paddingBottom: 8 }}
          ListEmptyComponent={
            <View style={{ padding: 8 }}>
              <Text style={styles.welcome}>Que puis-je faire pour votre voyage ?</Text>
              {SUGGESTIONS.map((s) => (
                <TouchableOpacity key={s} style={styles.suggestion} onPress={() => send(s)}>
                  <Text style={styles.suggestionText}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          }
          renderItem={({ item }) => <Bubble message={item} onConfirm={confirm} onDismiss={dismiss} canSave={!!tripId} onRetry={retry} />}
          onContentSizeChange={scrollDown}
        />
      )}

      {sending && <TypingDots />}
      {messages.length > 0 && !sending && (
        <FlatList horizontal data={SUGGESTIONS} keyExtractor={(x) => x} showsHorizontalScrollIndicator={false}
          style={styles.quickBar} contentContainerStyle={{ paddingHorizontal: 10, gap: 8 }}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.quick} onPress={() => send(item)}><Text style={styles.quickText}>{item}</Text></TouchableOpacity>
          )} />
      )}
      <View style={styles.inputBar}>
        <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Écrivez votre demande…"
          multiline maxLength={2000} onSubmitEditing={() => send()} />
        <TouchableOpacity style={[styles.sendBtn, (!text.trim() || sending) && { opacity: 0.5 }]}
          disabled={!text.trim() || sending} onPress={() => send()}>
          <Ionicons name="send" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

function TypingDots() {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = dots.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 160),
      Animated.timing(v, { toValue: 1, duration: 360, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.3, duration: 360, useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);
  return (
    <View style={styles.typingRow}>
      <View style={styles.typingBubble}>
        {dots.map((v, i) => <Animated.View key={i} style={[styles.dot, { opacity: v }]} />)}
      </View>
      <Text style={styles.typing}>L'assistant prépare une réponse…</Text>
    </View>
  );
}

function Bubble({ message, onConfirm, onDismiss, canSave, onRetry }) {
  const mine = message.role === 'USER';
  const [replace, setReplace] = useState(false);
  const proposal = message.proposal;
  return (
    <View style={[styles.bubbleWrap, mine ? { alignItems: 'flex-end' } : { alignItems: 'flex-start' }]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs, message.error && styles.error]}>
        <Text selectable style={[styles.bubbleText, mine && { color: '#fff' }]}>{message.content}</Text>
      </View>
      {message.error && onRetry ? (
        <TouchableOpacity onPress={() => onRetry(message)} style={styles.retry}>
          <Ionicons name="refresh" size={14} color={ACCENT} /><Text style={{ color: ACCENT, fontWeight: '600' }}> Réessayer</Text>
        </TouchableOpacity>
      ) : null}
      {proposal && (
        <View style={styles.proposal}>
          <Text style={styles.proposalTitle}>{proposal.title ?? 'Programme proposé'}</Text>
          {proposal.estimatedBudget != null && (
            <Text style={styles.proposalMeta}>Budget estimé (indicatif) : {proposal.estimatedBudget} {proposal.currency ?? ''}</Text>
          )}
          {proposal.days.map((d) => (
            <View key={d.dayNumber} style={{ marginTop: 8 }}>
              <Text style={styles.dayTitle}>Jour {d.dayNumber}{d.title ? ` – ${d.title}` : ''}</Text>
              {(d.activities ?? []).map((a, i) => (
                <Text key={i} style={styles.activity}>
                  • {a.startTime ? `${String(a.startTime).slice(0, 5)} ` : ''}{a.name}
                  {a.estimatedCost != null ? ` (${a.estimatedCost})` : ''}
                </Text>
              ))}
            </View>
          ))}
          {message.proposalStatus === 'PENDING' ? (
            <>
              {canSave ? (
                <View style={styles.replaceRow}>
                  <Text style={{ flex: 1, color: '#374151' }}>Remplacer le programme existant</Text>
                  <Switch value={replace} onValueChange={setReplace} />
                </View>
              ) : (
                <Text style={styles.proposalMeta}>Cette discussion n'est liée à aucun voyage : lancez « Générer un voyage » en choisissant un voyage pour pouvoir enregistrer.</Text>
              )}
              <View style={styles.proposalActions}>
                <TouchableOpacity style={[styles.btn, { backgroundColor: '#E5E7EB' }]} onPress={() => onDismiss(message)}>
                  <Text style={{ color: '#374151', fontWeight: '600' }}>Refuser</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, { backgroundColor: ACCENT }, !canSave && { opacity: 0.4 }]}
                  disabled={!canSave} onPress={() => onConfirm(message, replace)}>
                  <Text style={{ color: '#fff', fontWeight: '600' }}>Confirmer</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <Text style={[styles.status, message.proposalStatus === 'CONFIRMED' ? { color: '#047857' } : { color: '#6B7280' }]}>
              {message.proposalStatus === 'CONFIRMED' ? '✓ Enregistré dans l’itinéraire' : 'Proposition refusée'}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F9FAFB' },
  tripBar: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#E5E7EB' },
  tripBarLabel: { fontWeight: '600', marginRight: 8, color: '#374151' },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#E5E7EB', marginRight: 6 },
  chipActive: { backgroundColor: PRIMARY },
  chipText: { color: '#374151' },
  welcome: { fontWeight: '700', fontSize: 16, color: '#111827', marginBottom: 12 },
  suggestion: { backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  suggestionText: { color: PRIMARY },
  bubbleWrap: { marginBottom: 10 },
  bubble: { maxWidth: '85%', borderRadius: 16, padding: 12 },
  mine: { backgroundColor: PRIMARY, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: '#fff', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#E5E7EB' },
  error: { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5' },
  bubbleText: { color: '#111827', lineHeight: 20 },
  proposal: { width: '92%', backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 8, borderWidth: 1, borderColor: ACCENT },
  proposalTitle: { fontWeight: '700', fontSize: 16, color: PRIMARY },
  proposalMeta: { color: '#6B7280', marginTop: 4, fontSize: 12 },
  dayTitle: { fontWeight: '700', color: '#111827' },
  activity: { color: '#374151', marginTop: 2 },
  replaceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  proposalActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  btn: { flex: 1, borderRadius: 10, padding: 12, alignItems: 'center' },
  retry: { flexDirection: 'row', alignItems: 'center', marginTop: 4, marginLeft: 4 },
  status: { marginTop: 12, fontWeight: '600' },
  typingRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6, gap: 8 },
  typingBubble: { flexDirection: 'row', gap: 4, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: '#E5E7EB' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: PRIMARY },
  quickBar: { maxHeight: 44, flexGrow: 0, paddingVertical: 4 },
  quick: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: '#D1D5DB' },
  quickText: { color: PRIMARY, fontSize: 13 },
  typing: { paddingHorizontal: 16, paddingBottom: 4, color: '#6B7280', fontStyle: 'italic' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', padding: 10, gap: 8, backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#E5E7EB' },
  input: { flex: 1, maxHeight: 110, backgroundColor: '#F3F4F6', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  sendBtn: { backgroundColor: ACCENT, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
