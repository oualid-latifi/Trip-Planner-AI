import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, ScrollView, StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../services/api/authApi';

export default function ProfileScreen() {
  const { user, logout, refreshUser } = useAuth();
  const router = useRouter();

  const [firstName, setFirstName]         = useState(user?.firstName ?? '');
  const [lastName, setLastName]           = useState(user?.lastName ?? '');
  const [editing, setEditing]             = useState(false);
  const [currentPwd, setCurrentPwd]       = useState('');
  const [newPwd, setNewPwd]               = useState('');
  const [showCurrent, setShowCurrent]     = useState(false);
  const [showNew, setShowNew]             = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd]         = useState(false);

  const initials = (user?.firstName?.[0] ?? '') + (user?.lastName?.[0] ?? '');

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vraiment vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Déconnecter', style: 'destructive', onPress: async () => {
        await logout();
        router.replace('/(auth)/login');
      }},
    ]);
  };

  const saveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Erreur', 'Prénom et nom sont obligatoires.');
      return;
    }
    setSavingProfile(true);
    try {
      await authApi.updateProfile({ firstName: firstName.trim(), lastName: lastName.trim() });
      await refreshUser();
      setEditing(false);
      Alert.alert('✅ Succès', 'Profil mis à jour.');
    } catch (e: any) {
      Alert.alert('Erreur', e?.response?.data?.message ?? 'Mise à jour échouée.');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async () => {
    if (!currentPwd || !newPwd) { Alert.alert('Erreur', 'Remplissez les deux champs.'); return; }
    if (newPwd.length < 8) { Alert.alert('Erreur', 'Minimum 8 caractères.'); return; }
    setSavingPwd(true);
    try {
      await authApi.changePassword({ currentPassword: currentPwd, newPassword: newPwd });
      setCurrentPwd(''); setNewPwd('');
      Alert.alert('✅ Succès', 'Mot de passe modifié.');
    } catch (e: any) {
      Alert.alert('Erreur', e?.response?.data?.message ?? 'Modification échouée.');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#1E3A5F" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials.toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{user?.firstName} {user?.lastName}</Text>
        <Text style={styles.email}>{user?.email}</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Profil */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="person-outline" size={18} color="#1E3A5F" />
            <Text style={styles.cardTitle}>Informations personnelles</Text>
          </View>

          {editing ? (
            <>
              <Text style={styles.label}>Prénom</Text>
              <TextInput style={styles.input} value={firstName} onChangeText={setFirstName} />
              <Text style={styles.label}>Nom</Text>
              <TextInput style={styles.input} value={lastName} onChangeText={setLastName} />
              <View style={styles.row}>
                <TouchableOpacity style={[styles.btn, styles.btnSecondary, { flex: 1, marginRight: 8 }]} onPress={() => setEditing(false)}>
                  <Text style={styles.btnSecondaryText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btn, { flex: 1 }]} onPress={saveProfile} disabled={savingProfile}>
                  <Text style={styles.btnText}>{savingProfile ? 'Enregistrement…' : 'Enregistrer'}</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <InfoRow icon="person-outline" label="Prénom" value={user?.firstName ?? ''} />
              <InfoRow icon="person-outline" label="Nom"    value={user?.lastName ?? ''} />
              <InfoRow icon="mail-outline"   label="Email"  value={user?.email ?? ''} />
              <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => setEditing(true)}>
                <Ionicons name="create-outline" size={16} color="#1E3A5F" style={{ marginRight: 6 }} />
                <Text style={styles.btnOutlineText}>Modifier le profil</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Mot de passe */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="lock-closed-outline" size={18} color="#1E3A5F" />
            <Text style={styles.cardTitle}>Changer le mot de passe</Text>
          </View>

          <Text style={styles.label}>Mot de passe actuel</Text>
          <View style={styles.inputWrap}>
            <TextInput style={styles.inputFlex} placeholder="••••••••" placeholderTextColor="#9CA3AF" value={currentPwd} onChangeText={setCurrentPwd} secureTextEntry={!showCurrent} />
            <TouchableOpacity onPress={() => setShowCurrent(!showCurrent)}>
              <Ionicons name={showCurrent ? 'eye-off-outline' : 'eye-outline'} size={18} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Nouveau mot de passe</Text>
          <View style={styles.inputWrap}>
            <TextInput style={styles.inputFlex} placeholder="Minimum 8 caractères" placeholderTextColor="#9CA3AF" value={newPwd} onChangeText={setNewPwd} secureTextEntry={!showNew} />
            <TouchableOpacity onPress={() => setShowNew(!showNew)}>
              <Ionicons name={showNew ? 'eye-off-outline' : 'eye-outline'} size={18} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.btn} onPress={changePassword} disabled={savingPwd}>
            <Text style={styles.btnText}>{savingPwd ? 'Modification…' : 'Changer le mot de passe'}</Text>
          </TouchableOpacity>
        </View>

        {/* Déconnexion */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={20} color="#fff" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Se déconnecter</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={infoStyles.row}>
      <Ionicons name={icon} size={16} color="#9CA3AF" style={{ marginRight: 10 }} />
      <View>
        <Text style={infoStyles.label}>{label}</Text>
        <Text style={infoStyles.value}>{value}</Text>
      </View>
    </View>
  );
}

const infoStyles = StyleSheet.create({
  row:   { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  label: { fontSize: 11, color: '#9CA3AF', fontWeight: '500' },
  value: { fontSize: 15, color: '#1F2937', fontWeight: '500', marginTop: 1 },
});

const styles = StyleSheet.create({
  root:            { flex: 1, backgroundColor: '#F3F4F6' },
  header:          { backgroundColor: '#1E3A5F', paddingTop: 52, paddingBottom: 28, alignItems: 'center' },
  avatar:          { width: 72, height: 72, borderRadius: 36, backgroundColor: '#3B82F6', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText:      { color: '#fff', fontSize: 26, fontWeight: '800' },
  name:            { color: '#fff', fontSize: 20, fontWeight: '700' },
  email:           { color: '#93C5FD', fontSize: 13, marginTop: 4 },
  scroll:          { flex: 1 },
  content:         { padding: 16, paddingBottom: 40 },
  card:            { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6 },
  cardHeader:      { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 8 },
  cardTitle:       { fontSize: 15, fontWeight: '700', color: '#1F2937' },
  label:           { fontSize: 12, fontWeight: '600', color: '#6B7280', marginBottom: 6, marginTop: 10 },
  input:           { borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 10, padding: 12, fontSize: 15, color: '#1F2937', backgroundColor: '#F9FAFB', marginBottom: 4 },
  inputWrap:       { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#F9FAFB', marginBottom: 4 },
  inputFlex:       { flex: 1, height: 46, fontSize: 15, color: '#1F2937' },
  row:             { flexDirection: 'row', marginTop: 12 },
  btn:             { backgroundColor: '#1E3A5F', borderRadius: 10, height: 46, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', marginTop: 12 },
  btnText:         { color: '#fff', fontWeight: '700', fontSize: 14 },
  btnSecondary:    { backgroundColor: '#F3F4F6' },
  btnSecondaryText:{ color: '#374151', fontWeight: '700', fontSize: 14 },
  btnOutline:      { borderWidth: 1.5, borderColor: '#1E3A5F', backgroundColor: '#fff' },
  btnOutlineText:  { color: '#1E3A5F', fontWeight: '700', fontSize: 14 },
  logoutBtn:       { backgroundColor: '#DC2626', borderRadius: 12, height: 52, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', elevation: 2 },
  logoutText:      { color: '#fff', fontWeight: '700', fontSize: 15 },
});
