import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { aiApi, aiErrorMessage } from '../../services/api/aiApi';
import { tripsApi } from '../../services/api/tripsApi';
import { Badge, Page, font, palette, radius, shadow, space, useReducedMotion } from '../../ui';

const STARTERS = [
  { icon: 'sparkles-outline', label: 'Planifier un voyage', text: 'Planifie 3 jours à Marrakech avec un budget de 2000 MAD' },
  { icon: 'compass-outline', label: 'Trouver une destination', text: 'Où partir en mai avec 3000 MAD ?' },
  { icon: 'restaurant-outline', label: 'Où manger', text: 'Où manger à Casablanca ?' },
  { icon: 'partly-sunny-outline', label: 'Météo et saison', text: 'Quel temps fait-il à Fès en juillet ?' },
];
const FALLBACK_REPLIES = ['Que puis-je visiter ?', 'Propose-moi des activités moins chères', 'Ajoute une journée de détente'];

const hhmm = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
};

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
  const [quickReplies, setQuickReplies] = useState([]);   // suggestions renvoyées par le moteur pour le dernier échange
  const [loading, setLoading] = useState(!isNew);
  const [pickerOpen, setPickerOpen] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    tripsApi.list().then((r) => setTrips(r.data.data)).catch(() => {});
    if (!isNew) {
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
    setQuickReplies([]);
    setMessages((l) => [...l, { id: `tmp-${Date.now()}`, role: 'USER', content: message, createdAt: new Date().toISOString() }]);
    scrollDown();
    try {
      const res = await aiApi.chat({ conversationId, tripId, message });
      setConversationId(res.conversationId);
      setMessages((l) => [...l, res.message]);
      setQuickReplies(Array.isArray(res.suggestions) ? res.suggestions : []);
    } catch (e) {
      setMessages((l) => [...l, { id: `err-${Date.now()}`, role: 'ASSISTANT', content: aiErrorMessage(e), error: true }]);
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

  const confirm = (message, replace) => {
    if (!replace) return doConfirm(message, false);
    Alert.alert('Remplacer le programme ?', "Les activités actuelles de ce voyage seront supprimées et remplacées par cette proposition.", [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Remplacer', style: 'destructive', onPress: () => doConfirm(message, true) },
    ]);
  };

  const doConfirm = async (message, replace) => {
    let target = tripId;
    try {
      await aiApi.confirm(message.id, replace, target);
      updateStatus(message.id, 'CONFIRMED');
      let created = false;
      if (!target && conversationId) {
        // Aucun voyage n'était choisi : le serveur en a créé un automatiquement, on retrouve son identifiant.
        try {
          const found = (await aiApi.conversations()).find((c) => c.id === conversationId);
          if (found?.tripId) { target = found.tripId; created = true; setTripId(found.tripId); tripsApi.list().then((r) => setTrips(r.data.data)).catch(() => {}); }
        } catch { /* l'enregistrement a réussi : on ne bloque pas sur la relecture */ }
      }
      const msg = created ? 'Un nouveau voyage a été créé dans « Mes voyages » avec ce programme. Pensez à ajuster ses dates.'
        : replace ? 'Votre itinéraire a été remplacé par cette proposition.' : 'Les activités ont été ajoutées à votre itinéraire.';
      Alert.alert(created ? 'Voyage créé' : 'Programme enregistré', msg, [
        { text: 'Plus tard' },
        ...(created ? [{ text: 'Mes voyages', onPress: () => router.push('/(tabs)/trips') }] : []),
        ...(target ? [{ text: "Voir l'itinéraire", onPress: () => router.push(`/trips/${target}/itinerary`) }] : []),
      ]);
    } catch (e) {
      Alert.alert('Enregistrement impossible', aiErrorMessage(e));
    }
  };

  const dismiss = (message) => Alert.alert('Refuser cette proposition ?', "Elle restera dans la conversation mais ne sera pas enregistrée.", [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Refuser', style: 'destructive', onPress: () => doDismiss(message) },
  ]);

  const doDismiss = async (message) => {
    try { await aiApi.dismiss(message.id); updateStatus(message.id, 'DISMISSED'); }
    catch (e) { Alert.alert('Erreur', aiErrorMessage(e)); }
  };

  const currentTrip = trips.find((t) => t.id === tripId) ?? null;
  const canSend = !!text.trim() && !sending;
  const chips = quickReplies.length ? quickReplies : FALLBACK_REPLIES;

  return (
    <Page maxWidth={820}>
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{
        headerShown: true,
        headerTitle: () => (
          <View style={styles.headerTitle} accessibilityRole="header">
            <View style={styles.headerAvatar}><Ionicons name="sparkles" size={16} color="#fff" /></View>
            <View>
              <Text style={styles.headerName}>Assistant Trip Planner</Text>
              <Text style={styles.headerSub}>{sending ? 'écrit…' : 'en ligne'}</Text>
            </View>
          </View>
        ),
      }} />

      <Pressable style={styles.tripPill} onPress={() => setPickerOpen(true)} accessibilityRole="button"
        accessibilityLabel={currentTrip ? `Voyage lié : ${currentTrip.title}. Changer` : 'Aucun voyage lié. Choisir un voyage'}>
        <Ionicons name={currentTrip ? 'airplane' : 'link-outline'} size={16} color={currentTrip ? palette.primary : palette.accentStrong} />
        <Text style={[styles.tripPillText, !currentTrip && { color: palette.accentStrong }]} numberOfLines={1}>
          {currentTrip ? currentTrip.title : 'Lier cette discussion à un voyage'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={palette.textMuted} />
      </Pressable>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={palette.primary} /> : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={{ padding: space.md, paddingBottom: space.sm, flexGrow: 1 }}
          ListEmptyComponent={<Welcome onPick={send} />}
          renderItem={({ item }) => <Bubble message={item} onConfirm={confirm} onDismiss={dismiss} canSave={!!tripId} onPickTrip={() => setPickerOpen(true)} onRetry={retry} />}
          onContentSizeChange={scrollDown}
        />
      )}

      {sending && <TypingDots />}
      {messages.length > 0 && !sending && (
        <View style={styles.quickWrap}>
          {chips.slice(0, 4).map((item) => (
            <Pressable key={item} style={styles.quick} accessibilityRole="button" accessibilityLabel={item} onPress={() => send(item)}>
              <Ionicons name="flash-outline" size={14} color={palette.accentStrong} />
              <Text style={styles.quickText} numberOfLines={2}>{item}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={styles.inputBar}>
        <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Posez votre question…" placeholderTextColor={palette.placeholder}
          accessibilityLabel="Votre message à l'assistant" multiline maxLength={2000} onSubmitEditing={() => send()} />
        <Pressable style={[styles.sendBtn, !canSend && { opacity: 0.4 }]} accessibilityRole="button" accessibilityLabel="Envoyer le message"
          accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={() => send()}>
          <Ionicons name="arrow-up" size={22} color="#fff" />
        </Pressable>
      </View>
      <TripPicker visible={pickerOpen} trips={trips} selectedId={tripId} onClose={() => setPickerOpen(false)}
        onSelect={(id) => { setTripId(id); setPickerOpen(false); }}
        onCreate={() => { setPickerOpen(false); router.push('/trips/new'); }} />
    </KeyboardAvoidingView>
    </Page>
  );
}

function TripPicker({ visible, trips, selectedId, onClose, onSelect, onCreate }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle}>Enregistrer dans quel voyage ?</Text>
        <Text style={styles.sheetSub}>Les programmes que vous confirmez seront ajoutés à ce voyage.</Text>
        <FlatList data={trips} keyExtractor={(t) => String(t.id)} style={{ maxHeight: 320 }}
          ListEmptyComponent={<Text style={styles.sheetEmpty}>Vous n'avez pas encore de voyage. Créez-en un pour y enregistrer vos programmes.</Text>}
          renderItem={({ item }) => {
            const active = item.id === selectedId;
            return (
              <Pressable style={[styles.sheetRow, active && styles.sheetRowActive]} onPress={() => onSelect(active ? null : item.id)}
                accessibilityRole="button" accessibilityState={{ selected: active }}>
                <View style={styles.sheetIcon}><Ionicons name="airplane" size={18} color={palette.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sheetRowTitle} numberOfLines={1}>{item.title}</Text>
                  {!!item.destination && <Text style={styles.sheetRowSub} numberOfLines={1}>{item.destination}</Text>}
                </View>
                {active && <Ionicons name="checkmark-circle" size={22} color={palette.success} />}
              </Pressable>
            );
          }} />
        <Pressable style={styles.sheetCreate} onPress={onCreate} accessibilityRole="button">
          <Ionicons name="add-circle-outline" size={20} color={palette.accentStrong} />
          <Text style={styles.sheetCreateText}>Créer un nouveau voyage</Text>
        </Pressable>
        <Pressable style={styles.sheetClose} onPress={onClose} accessibilityRole="button"><Text style={styles.btnGhostText}>Fermer</Text></Pressable>
      </View>
    </Modal>
  );
}

function Welcome({ onPick }) {
  return (
    <View style={styles.welcome}>
      <View style={styles.welcomeIcon}><Ionicons name="sparkles" size={30} color="#fff" /></View>
      <Text style={styles.welcomeTitle}>Bonjour, je suis votre assistant de voyage</Text>
      <Text style={styles.welcomeText}>Je peux planifier un programme jour par jour, comparer des villes, estimer un budget et adapter votre itinéraire.</Text>
      <View style={styles.starters}>
        {STARTERS.map((s) => (
          <Pressable key={s.label} style={styles.starter} accessibilityRole="button" accessibilityLabel={s.label} onPress={() => onPick(s.text)}>
            <View style={styles.starterIcon}><Ionicons name={s.icon} size={20} color={palette.accentStrong} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.starterLabel}>{s.label}</Text>
              <Text style={styles.starterText} numberOfLines={2}>{s.text}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
          </Pressable>
        ))}
      </View>
      <Text style={styles.disclaimer}>Les budgets et horaires sont des estimations indicatives. Une information absente est signalée comme inconnue.</Text>
    </View>
  );
}

function TypingDots() {
  const reduced = useReducedMotion();
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    if (reduced) { dots.forEach((v) => v.setValue(0.8)); return undefined; }
    const loops = dots.map((v, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 160),
      Animated.timing(v, { toValue: 1, duration: 360, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.3, duration: 360, useNativeDriver: true }),
    ])));
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots, reduced]);
  return (
    <View style={styles.typingRow} accessibilityRole="progressbar" accessibilityLabel="L'assistant prépare une réponse" accessibilityLiveRegion="polite">
      <View style={styles.avatar}><Ionicons name="sparkles" size={14} color="#fff" /></View>
      <View style={styles.typingBubble}>
        {dots.map((v, i) => <Animated.View key={i} style={[styles.dot, { opacity: v }]} />)}
      </View>
    </View>
  );
}

const money = (v) => (v == null ? null : `${Math.round(Number(v)).toLocaleString('fr-FR')} DH`);   // tous les montants de l'assistant sont en dirhams

function Bubble({ message, onConfirm, onDismiss, canSave, onPickTrip, onRetry }) {
  const mine = message.role === 'USER';
  const [replace, setReplace] = useState(false);
  const proposal = message.proposal;
  const status = message.proposalStatus;
  const time = hhmm(message.createdAt);
  return (
    <View style={[styles.row, mine ? styles.rowMine : styles.rowTheirs]}>
      {!mine && <View style={[styles.avatar, message.error && { backgroundColor: palette.danger }]}>
        <Ionicons name={message.error ? 'cloud-offline-outline' : 'sparkles'} size={14} color="#fff" />
      </View>}
      <View style={{ flexShrink: 1, maxWidth: proposal ? '100%' : '84%', alignItems: mine ? 'flex-end' : 'flex-start' }}>
        <View style={[styles.bubble, mine ? styles.mine : styles.theirs, message.error && styles.error]}>
          <Text selectable style={[styles.bubbleText, mine && { color: '#fff' }, message.error && { color: palette.danger }]}>{message.content}</Text>
        </View>
        {!!time && !message.error && <Text style={styles.time}>{time}</Text>}
        {message.error && onRetry ? (
          <Pressable onPress={() => onRetry(message)} style={styles.retry} accessibilityRole="button" accessibilityLabel="Réessayer l'envoi">
            <Ionicons name="refresh" size={15} color={palette.accentStrong} /><Text style={styles.retryText}>Réessayer</Text>
          </Pressable>
        ) : null}

        {proposal && (
          <View style={styles.proposal}>
            <View style={styles.proposalHead}>
              <Badge tone={status === 'CONFIRMED' ? 'success' : status === 'DISMISSED' ? 'neutral' : 'accent'} icon="sparkles"
                label={status === 'CONFIRMED' ? 'Enregistré' : status === 'DISMISSED' ? 'Refusé' : 'Proposition — non enregistrée'} />
              <Text style={styles.proposalTitle}>{proposal.title ?? 'Programme proposé'}</Text>
              <View style={styles.metaRow}>
                {!!proposal.destination && <Meta icon="location-outline" text={proposal.destination} />}
                <Meta icon="calendar-outline" text={`${proposal.days.length} jour${proposal.days.length > 1 ? 's' : ''}`} />
                {proposal.estimatedBudget != null && <Meta icon="wallet-outline" text={`≈ ${money(proposal.estimatedBudget)}`} />}
              </View>
            </View>

            {proposal.days.map((d) => (
              <View key={d.dayNumber} style={styles.day}>
                <View style={styles.dayHead}>
                  <View style={styles.dayNum}><Text style={styles.dayNumText}>{d.dayNumber}</Text></View>
                  <Text style={styles.dayTitle} numberOfLines={2}>{d.title || `Jour ${d.dayNumber}`}</Text>
                </View>
                {(d.activities ?? []).map((a, i) => (
                  <View key={i} style={styles.act}>
                    <Text style={styles.actTime}>{a.startTime ? String(a.startTime).slice(0, 5) : '·'}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.actName}>{a.name}</Text>
                      {!!a.description && <Text style={styles.actDesc} numberOfLines={2}>{a.description}</Text>}
                    </View>
                    {a.estimatedCost != null && <Text style={styles.actCost}>{Number(a.estimatedCost) === 0 ? 'Gratuit' : money(a.estimatedCost)}</Text>}
                  </View>
                ))}
              </View>
            ))}

            {status === 'PENDING' ? (
              <View style={styles.proposalFoot}>
                {canSave ? (
                  <View style={styles.replaceRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.replaceTitle}>Remplacer le programme existant</Text>
                      <Text style={styles.replaceHint}>{replace ? 'Les activités actuelles seront supprimées.' : 'Sinon, ces activités sont ajoutées à celles déjà prévues.'}</Text>
                    </View>
                    <Switch value={replace} onValueChange={setReplace} accessibilityLabel="Remplacer le programme existant" />
                  </View>
                ) : (
                  <View style={styles.linkTrip}>
                    <Ionicons name="sparkles-outline" size={18} color={palette.accentStrong} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.linkTripTitle}>Un voyage sera créé automatiquement</Text>
                      <Text style={styles.replaceHint}>Il apparaîtra dans « Mes voyages » avec ce programme.</Text>
                      <Pressable onPress={onPickTrip} accessibilityRole="button" accessibilityLabel="Choisir un voyage existant" style={{ paddingVertical: 6 }}>
                        <Text style={styles.linkTripAction}>Ou choisir un voyage existant</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
                <View style={styles.actions}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Refuser la proposition" style={[styles.btn, styles.btnGhost]} onPress={() => onDismiss(message)}>
                    <Text style={styles.btnGhostText}>Refuser</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={replace ? "Confirmer et remplacer l'itinéraire" : "Confirmer et ajouter à l'itinéraire"}
                    style={[styles.btn, styles.btnPrimary]}
                    onPress={() => onConfirm(message, canSave && replace)}>
                    <Ionicons name="checkmark" size={18} color="#fff" />
                    <Text style={styles.btnPrimaryText}>{!canSave ? 'Créer le voyage' : replace ? 'Remplacer' : 'Ajouter à l’itinéraire'}</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <Text style={[styles.status, status === 'CONFIRMED' ? { color: palette.success } : { color: palette.textMuted }]}>
                {status === 'CONFIRMED' ? '✓ Enregistré dans l’itinéraire' : 'Proposition refusée'}
              </Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

function Meta({ icon, text }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={14} color={palette.textMuted} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  headerAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: palette.accentStrong, alignItems: 'center', justifyContent: 'center' },
  headerName: { ...font.bodyStrong, color: palette.primary },
  headerSub: { ...font.caption, color: palette.success },

  tripPill: { flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', marginHorizontal: space.md, marginTop: space.sm, paddingHorizontal: space.md, minHeight: 36, borderRadius: radius.pill, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, maxWidth: '92%' },
  tripPillText: { ...font.small, fontWeight: '700', color: palette.primary, flexShrink: 1 },
  tripBar: { paddingVertical: space.sm, paddingLeft: space.md, backgroundColor: palette.surface, borderBottomWidth: 1, borderColor: palette.border },
  tripBarLabel: { ...font.caption, color: palette.textMuted, marginBottom: space.xs, textTransform: 'uppercase' },
  tripChip: { maxWidth: 200, paddingHorizontal: space.md, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: palette.primarySoft, marginRight: space.sm },
  tripChipActive: { backgroundColor: palette.primary },
  tripChipText: { ...font.small, fontWeight: '600', color: palette.primary },

  welcome: { alignItems: 'center', paddingTop: space.xl, paddingHorizontal: space.sm },
  welcomeIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: palette.accentStrong, alignItems: 'center', justifyContent: 'center', ...shadow.raised },
  welcomeTitle: { ...font.title, fontSize: 20, textAlign: 'center', color: palette.primary, marginTop: space.lg },
  welcomeText: { ...font.body, textAlign: 'center', color: palette.textMuted, marginTop: space.sm, marginBottom: space.xl },
  starters: { alignSelf: 'stretch', gap: space.sm },
  starter: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: palette.surface, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: palette.border, minHeight: 64, ...shadow.card },
  starterIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  starterLabel: { ...font.bodyStrong, color: palette.text },
  starterText: { ...font.small, color: palette.textMuted, marginTop: 2 },
  disclaimer: { ...font.small, color: palette.textMuted, textAlign: 'center', marginTop: space.xl, paddingHorizontal: space.md },

  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginBottom: space.md },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  avatar: { width: 28, height: 28, borderRadius: 14, backgroundColor: palette.accentStrong, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  bubble: { borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 10 },
  mine: { backgroundColor: palette.primary, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: palette.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: palette.border },
  error: { backgroundColor: palette.dangerSoft, borderColor: '#F2B8B5' },
  bubbleText: { ...font.body, color: palette.text },
  time: { ...font.caption, fontWeight: '400', color: palette.textMuted, marginTop: 3, marginHorizontal: 4 },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, paddingVertical: 6, paddingHorizontal: space.sm },
  retryText: { ...font.bodyStrong, color: palette.accentStrong },

  proposal: { alignSelf: 'stretch', backgroundColor: palette.surface, borderRadius: radius.lg, marginTop: space.sm, borderWidth: 1, borderColor: palette.border, overflow: 'hidden', ...shadow.card },
  proposalHead: { padding: space.md, backgroundColor: palette.primarySoft, gap: space.sm, alignItems: 'flex-start' },
  proposalTitle: { ...font.heading, color: palette.primary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { ...font.small, color: palette.textMuted, fontWeight: '600' },
  day: { paddingHorizontal: space.md, paddingTop: space.md, borderTopWidth: 1, borderColor: palette.border },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.xs },
  dayNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: palette.accentStrong, alignItems: 'center', justifyContent: 'center' },
  dayNumText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  dayTitle: { ...font.bodyStrong, color: palette.text, flex: 1 },
  act: { flexDirection: 'row', gap: space.sm, paddingVertical: 7, alignItems: 'flex-start' },
  actTime: { ...font.small, fontWeight: '700', color: palette.primary, width: 42, fontVariant: ['tabular-nums'] },
  actName: { ...font.body, color: palette.text },
  actDesc: { ...font.small, color: palette.textMuted, marginTop: 1 },
  actCost: { ...font.small, fontWeight: '700', color: palette.textMuted },
  proposalFoot: { padding: space.md, borderTopWidth: 1, borderColor: palette.border, marginTop: space.sm },
  replaceRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  replaceTitle: { ...font.bodyStrong, color: palette.text },
  replaceHint: { ...font.small, color: palette.textMuted },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  btn: { flex: 1, minHeight: 46, borderRadius: radius.md, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  btnGhost: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.borderStrong, flex: 0.6 },
  btnGhostText: { ...font.bodyStrong, color: palette.text },
  btnPrimary: { backgroundColor: palette.accentStrong },
  btnPrimaryText: { ...font.bodyStrong, color: '#fff' },
  status: { ...font.bodyStrong, padding: space.md, borderTopWidth: 1, borderColor: palette.border, marginTop: space.sm },

  typingRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  typingBubble: { flexDirection: 'row', gap: 5, backgroundColor: palette.surface, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 14, borderWidth: 1, borderColor: palette.border },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.primary },

  quickWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: space.xs },
  quick: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: palette.accentSoft, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 9, maxWidth: '100%' },
  quickText: { ...font.small, color: palette.accentStrong, fontWeight: '700', flexShrink: 1 },
  linkTrip: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: palette.accentSoft },
  linkTripTitle: { ...font.bodyStrong, color: palette.text },
  linkTripAction: { ...font.bodyStrong, color: palette.accentStrong, textDecorationLine: 'underline' },
  backdrop: { flex: 1, backgroundColor: palette.overlay },
  sheet: { backgroundColor: palette.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, paddingBottom: space.xl },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: palette.border, marginBottom: space.md },
  sheetTitle: { ...font.heading, color: palette.primary },
  sheetSub: { ...font.small, color: palette.textMuted, marginTop: 2, marginBottom: space.md },
  sheetEmpty: { ...font.body, color: palette.textMuted, paddingVertical: space.lg },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: palette.border, marginBottom: space.sm, minHeight: 56 },
  sheetRowActive: { borderColor: palette.success, backgroundColor: palette.successSoft },
  sheetIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' },
  sheetRowTitle: { ...font.bodyStrong, color: palette.text },
  sheetRowSub: { ...font.small, color: palette.textMuted },
  sheetCreate: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  sheetCreateText: { ...font.bodyStrong, color: palette.accentStrong },
  sheetClose: { minHeight: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.borderStrong, marginTop: space.xs },

  inputBar: { flexDirection: 'row', alignItems: 'flex-end', padding: space.sm, paddingHorizontal: space.md, gap: space.sm, backgroundColor: palette.surface, borderTopWidth: 1, borderColor: palette.border },
  input: { flex: 1, maxHeight: 120, minHeight: 44, backgroundColor: palette.background, borderRadius: 22, borderWidth: 1, borderColor: palette.border, paddingHorizontal: space.lg, paddingTop: 11, paddingBottom: 11, ...font.body, color: palette.text },
  sendBtn: { backgroundColor: palette.accentStrong, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
