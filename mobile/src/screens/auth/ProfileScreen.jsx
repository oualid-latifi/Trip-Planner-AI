import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../services/api/authApi';
import { apiError } from '../../services/api/apiError';
import { Button, Card, CITY_IMAGES, Notice, Page, TextField, font, palette, radius, space, useToast } from '../../ui';

function InfoRow({ icon, label, value }) {
  return (
    <View style={styles.info} accessible accessibilityLabel={`${label} : ${value}`}>
      <Ionicons name={icon} size={18} color={palette.textMuted} style={{ marginRight: space.md }} />
      <View style={{ flex: 1 }}>
        <Text style={[font.caption, { color: palette.textMuted }]}>{label}</Text>
        <Text style={[font.bodyStrong, { color: palette.text }]}>{value || '—'}</Text>
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const { user, logout, refreshUser, offlineSession } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [editing, setEditing] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [pwdErrors, setPwdErrors] = useState({});
  const initials = ((user?.firstName?.[0] ?? '') + (user?.lastName?.[0] ?? '')).toUpperCase() || '?';

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ? Les modifications hors ligne non synchronisées seront perdues.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: async () => { await logout(); router.replace('/(auth)/login'); } },
    ]);
  };

  const startEdit = () => { setFirstName(user?.firstName ?? ''); setLastName(user?.lastName ?? ''); setProfileError(null); setEditing(true); };

  const saveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) { setProfileError('Le prénom et le nom sont obligatoires.'); return; }
    setSavingProfile(true);
    setProfileError(null);
    try {
      await authApi.updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() });
      await refreshUser().catch(() => {});
      setEditing(false);
      toast.show('Profil mis à jour.', 'success');
    } catch (e) {
      setProfileError(apiError(e, 'Mise à jour impossible pour le moment.'));
    } finally { setSavingProfile(false); }
  };

  const changePassword = async () => {
    const errors = {};
    if (!currentPwd) errors.current = 'Saisissez votre mot de passe actuel.';
    if (!newPwd) errors.next = 'Choisissez un nouveau mot de passe.';
    else if (newPwd.length < 8) errors.next = 'Minimum 8 caractères.';
    setPwdErrors(errors);
    if (Object.keys(errors).length) return;
    setSavingPwd(true);
    try {
      await authApi.changePassword({ currentPassword: currentPwd, newPassword: newPwd });
      setCurrentPwd(''); setNewPwd('');
      toast.show('Mot de passe modifié.', 'success');
    } catch (e) {
      setPwdErrors({ form: apiError(e, 'Modification impossible. Vérifiez votre mot de passe actuel.') });
    } finally { setSavingPwd(false); }
  };

  const eye = (
    <Pressable onPress={() => setShowPwd(!showPwd)} accessibilityRole="button" hitSlop={8} style={styles.eye}
      accessibilityLabel={showPwd ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}>
      <Ionicons name={showPwd ? 'eye-off-outline' : 'eye-outline'} size={22} color={palette.textMuted} />
    </Pressable>
  );

  return (
    <Page>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { paddingTop: insets.top + space.xl }]}>
          <View style={styles.avatar} accessible accessibilityLabel={`Initiales ${initials}`}><Text style={styles.avatarText}>{initials}</Text></View>
          <Text accessibilityRole="header" style={[font.title, { color: '#fff' }]}>{user?.firstName} {user?.lastName}</Text>
          <Text style={[font.small, { color: '#DCE6F5', marginTop: 2 }]}>{user?.email}</Text>
        </View>

        <View style={{ padding: space.lg, gap: space.lg }}>
          {offlineSession ? <Notice tone="warning" icon="cloud-offline-outline">Session conservée hors ligne : les informations affichées datent de votre dernière connexion.</Notice> : null}

          <Card>
            <Text accessibilityRole="header" style={[font.heading, { marginBottom: space.md }]}>Informations personnelles</Text>
            {editing ? (
              <>
                {profileError ? <Notice tone="danger" icon="alert-circle" style={{ marginBottom: space.md }}>{profileError}</Notice> : null}
                <TextField label="Prénom" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
                <TextField label="Nom" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
                <View style={styles.actions}>
                  <Button title="Annuler" variant="secondary" onPress={() => setEditing(false)} style={{ flex: 1 }} />
                  <Button title="Enregistrer" onPress={saveProfile} loading={savingProfile} style={{ flex: 1 }} />
                </View>
              </>
            ) : (
              <>
                <InfoRow icon="person-outline" label="Prénom" value={user?.firstName} />
                <InfoRow icon="person-outline" label="Nom" value={user?.lastName} />
                <InfoRow icon="mail-outline" label="Email" value={user?.email} />
                <Button title="Modifier le profil" icon="create-outline" variant="secondary" onPress={startEdit} style={{ marginTop: space.md }} />
              </>
            )}
          </Card>

          <Card>
            <Text accessibilityRole="header" style={[font.heading, { marginBottom: space.md }]}>Changer le mot de passe</Text>
            {pwdErrors.form ? <Notice tone="danger" icon="alert-circle" style={{ marginBottom: space.md }}>{pwdErrors.form}</Notice> : null}
            <TextField label="Mot de passe actuel" value={currentPwd} onChangeText={setCurrentPwd} error={pwdErrors.current}
              secureTextEntry={!showPwd} autoComplete="current-password" right={eye} />
            <TextField label="Nouveau mot de passe" value={newPwd} onChangeText={setNewPwd} error={pwdErrors.next}
              hint="Minimum 8 caractères" secureTextEntry={!showPwd} autoComplete="new-password" />
            <Button title="Changer le mot de passe" onPress={changePassword} loading={savingPwd} />
          </Card>

          <Card>
            <Text accessibilityRole="header" style={[font.heading, { marginBottom: space.xs }]}>Crédits photos</Text>
            <Text style={[font.small, { color: palette.textMuted, marginBottom: space.sm }]}>
              Photos de destinations issues de Wikimedia Commons, licence CC BY-SA 4.0.
            </Text>
            {Object.values(CITY_IMAGES).map((c) => (
              <Text key={c.name} style={[font.small, { color: palette.text }]}>• {c.name} — {c.credit}</Text>
            ))}
            <Pressable onPress={() => Linking.openURL('https://creativecommons.org/licenses/by-sa/4.0/deed.fr')} accessibilityRole="link"
              accessibilityLabel="Lire la licence CC BY-SA 4.0" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={[font.bodyStrong, { color: palette.info, textDecorationLine: 'underline' }]}>Lire la licence</Text>
            </Pressable>
          </Card>

          <Card>
            <Text accessibilityRole="header" style={[font.heading, { marginBottom: space.xs }]}>Sources de l'assistant IA</Text>
            <Text style={[font.small, { color: palette.textMuted, marginBottom: space.sm }]}>
              L'assistant fonctionne avec notre propre moteur, sans service d'IA externe. Ses informations sur les villes viennent de données ouvertes ;
              budgets et horaires sont des estimations indicatives et peuvent être incomplets.
            </Text>
            <Text style={[font.small, { color: palette.text }]}>• Wikivoyage — CC BY-SA 4.0</Text>
            <Text style={[font.small, { color: palette.text }]}>• Wikidata — CC0</Text>
            <Text style={[font.small, { color: palette.text }]}>• OpenStreetMap — © contributeurs OpenStreetMap, ODbL</Text>
            <Text style={[font.small, { color: palette.text }]}>• Open-Meteo — CC BY 4.0 (climat)</Text>
          </Card>

          <Button title="Se déconnecter" icon="log-out-outline" variant="danger" onPress={handleLogout} />
        </View>
      </ScrollView>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: palette.primary, paddingBottom: space.xl, alignItems: 'center' },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: palette.accentStrong, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  avatarText: { color: '#fff', fontSize: 28, fontWeight: '800' },
  info: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
  actions: { flexDirection: 'row', gap: space.md },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
