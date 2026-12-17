import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { collabApi, collabErrorMessage } from '../../services/api/collabApi';
import { useTripEvents } from '../../hooks/useTripEvents';
import LiveEventBanner from '../../components/LiveEventBanner';

const ROLES = { OWNER: 'Organisateur', EDITOR: 'Éditeur', VIEWER: 'Lecteur' };

/** Participants, rôles et invitations d'un voyage (par email ou par code). Mise à jour en temps réel. */
export default function MembersScreen() {
  const { id } = useLocalSearchParams();
  const tripId = Number(id);
  const { user } = useAuth();
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('VIEWER');
  const [busy, setBusy] = useState(false);

  const me = members.find((m) => m.userId === user?.id);
  const isOwner = me?.role === 'OWNER';

  const load = useCallback(async () => {
    try {
      const list = await collabApi.members(tripId);
      setMembers(list);
      if (list.find((m) => m.userId === user?.id)?.role === 'OWNER') {
        setInvitations((await collabApi.tripInvitations(tripId)).filter((i) => i.status === 'PENDING'));
      }
    } catch (e) {
      Alert.alert('Erreur', collabErrorMessage(e));
    } finally { setLoading(false); }
  }, [tripId, user?.id]);

  useEffect(() => { load(); }, [load]);
  const liveEvent = useTripEvents(tripId, (e) => { if (e.entity === 'MEMBER') load(); });

  const run = async (fn) => {
    setBusy(true);
    try { await fn(); await load(); }
    catch (e) { Alert.alert('Erreur', collabErrorMessage(e)); }
    finally { setBusy(false); }
  };

  const invite = () => run(async () => {
    const inv = await collabApi.invite(tripId, email.trim(), role);
    setEmail('');
    if (!inv.email) {
      Alert.alert('Code de partage', `Code : ${inv.code}\nValable 7 jours.`, [
        { text: 'Fermer' },
        { text: 'Partager', onPress: () => Share.share({ message: `Rejoins mon voyage sur Trip Planner AI avec le code ${inv.code}` }) },
      ]);
    } else {
      Alert.alert('Invitation envoyée', `${inv.email} verra l'invitation dans l'application.`);
    }
  });

  const changeRole = (m) => Alert.alert(m.name, 'Changer le rôle', [
    { text: 'Éditeur', onPress: () => run(() => collabApi.changeRole(tripId, m.userId, 'EDITOR')) },
    { text: 'Lecteur', onPress: () => run(() => collabApi.changeRole(tripId, m.userId, 'VIEWER')) },
    { text: 'Retirer du voyage', style: 'destructive', onPress: () => run(() => collabApi.removeMember(tripId, m.userId)) },
    { text: 'Annuler', style: 'cancel' },
  ]);

  const leave = () => Alert.alert('Quitter le voyage', 'Vous ne verrez plus ce voyage.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Quitter', style: 'destructive', onPress: () => run(() => collabApi.removeMember(tripId, user.id)) },
  ]);

  if (loading) return <ActivityIndicator style={{ marginTop: 40 }} color="#1E3A5F" />;

  return (
    <View style={{ flex: 1, backgroundColor: '#F9FAFB' }}>
      <Stack.Screen options={{ headerShown: true, title: 'Participants' }} />
      <LiveEventBanner event={liveEvent} />
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>
        <Text style={styles.section}>Participants ({members.length})</Text>
        {members.map((m) => (
          <TouchableOpacity key={m.userId} style={styles.card} disabled={!isOwner || m.role === 'OWNER'} onPress={() => changeRole(m)}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{m.name[0]?.toUpperCase()}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{m.name}{m.userId === user?.id ? ' (vous)' : ''}</Text>
              <Text style={styles.email}>{m.email}</Text>
            </View>
            <Text style={[styles.badge, m.role === 'OWNER' && styles.badgeOwner]}>{ROLES[m.role]}</Text>
          </TouchableOpacity>
        ))}
        {isOwner && <Text style={styles.hint}>Touchez un participant pour changer son rôle ou le retirer.</Text>}
        {me && !isOwner && (
          <TouchableOpacity style={styles.leave} onPress={leave}><Text style={styles.leaveText}>Quitter ce voyage</Text></TouchableOpacity>
        )}

        {isOwner && (
          <>
            <Text style={styles.section}>Inviter</Text>
            <View style={styles.card2}>
              <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email (vide = code de partage)"
                autoCapitalize="none" keyboardType="email-address" />
              <View style={styles.roleRow}>
                {['VIEWER', 'EDITOR'].map((r) => (
                  <TouchableOpacity key={r} style={[styles.roleChip, role === r && styles.roleChipActive]} onPress={() => setRole(r)}>
                    <Text style={[styles.roleText, role === r && { color: '#fff' }]}>{ROLES[r]}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={[styles.invite, busy && { opacity: 0.6 }]} disabled={busy} onPress={invite}>
                <Text style={styles.inviteText}>{email.trim() ? "Envoyer l'invitation" : 'Générer un code'}</Text>
              </TouchableOpacity>
            </View>

            {invitations.length > 0 && <Text style={styles.section}>Invitations en attente</Text>}
            {invitations.map((i) => (
              <View key={i.id} style={styles.card}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{i.email ?? `Code ${i.code}`}</Text>
                  <Text style={styles.email}>{ROLES[i.role]} · expire le {new Date(i.expiresAt).toLocaleDateString('fr-FR')}</Text>
                </View>
                <TouchableOpacity onPress={() => run(() => collabApi.cancelInvitation(tripId, i.id))}>
                  <Text style={{ color: '#B91C1C', fontWeight: '600' }}>Annuler</Text>
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontWeight: '700', fontSize: 16, color: '#1E3A5F', marginTop: 16, marginBottom: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 12, padding: 12, marginBottom: 8 },
  card2: { backgroundColor: '#fff', borderRadius: 12, padding: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#1E3A5F', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700' },
  name: { fontWeight: '600', color: '#111827' },
  email: { color: '#6B7280', fontSize: 12 },
  badge: { backgroundColor: '#E5E7EB', color: '#374151', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, fontSize: 12, overflow: 'hidden' },
  badgeOwner: { backgroundColor: '#E8623A', color: '#fff' },
  hint: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  input: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 12 },
  roleRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  roleChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: '#E5E7EB' },
  roleChipActive: { backgroundColor: '#1E3A5F' },
  roleText: { color: '#374151' },
  invite: { backgroundColor: '#E8623A', borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 12 },
  inviteText: { color: '#fff', fontWeight: '700' },
  leave: { marginTop: 16, padding: 14, alignItems: 'center', borderRadius: 10, backgroundColor: '#FEE2E2' },
  leaveText: { color: '#B91C1C', fontWeight: '700' },
});
