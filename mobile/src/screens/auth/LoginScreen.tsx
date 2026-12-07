import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Alert, KeyboardAvoidingView,
  Platform, ScrollView, StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';

export default function LoginScreen() {
  const { login } = useAuth();
  const router = useRouter();

  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [showPwd, setShowPwd]     = useState(false);
  const [loading, setLoading]     = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Champs requis', 'Veuillez remplir tous les champs.');
      return;
    }
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace('/(tabs)');
    } catch (e: any) {
      Alert.alert('Connexion échouée', e?.response?.data?.message ?? 'Email ou mot de passe incorrect.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" backgroundColor="#1E3A5F" />

      {/* Top section */}
      <View style={styles.top}>
        <View style={styles.logoWrap}>
          <Ionicons name="earth" size={48} color="#fff" />
        </View>
        <Text style={styles.appName}>Trip Planner AI</Text>
        <Text style={styles.tagline}>Votre compagnon de voyage intelligent</Text>
      </View>

      {/* Form */}
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Text style={styles.formTitle}>Connexion</Text>

        <Text style={styles.label}>Email</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="mail-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="votre@email.com"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <Text style={styles.label}>Mot de passe</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="lock-closed-outline" size={20} color="#9CA3AF" style={styles.inputIcon} />
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor="#9CA3AF"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPwd}
          />
          <TouchableOpacity onPress={() => setShowPwd(!showPwd)} style={styles.eyeBtn}>
            <Ionicons name={showPwd ? 'eye-off-outline' : 'eye-outline'} size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]} onPress={handleLogin} disabled={loading} activeOpacity={0.85}>
          {loading
            ? <Text style={styles.btnText}>Connexion en cours…</Text>
            : <><Ionicons name="log-in-outline" size={20} color="#fff" style={{ marginRight: 8 }} /><Text style={styles.btnText}>Se connecter</Text></>
          }
        </TouchableOpacity>

        <TouchableOpacity style={styles.linkBtn} onPress={() => router.push('/(auth)/register')}>
          <Text style={styles.linkText}>Pas encore de compte ? <Text style={styles.linkBold}>S'inscrire</Text></Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root:      { flex: 1, backgroundColor: '#fff' },
  top:       { backgroundColor: '#1E3A5F', paddingTop: 60, paddingBottom: 40, alignItems: 'center' },
  logoWrap:  { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  appName:   { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: 0.5 },
  tagline:   { color: '#93C5FD', fontSize: 13, marginTop: 4 },
  form:      { padding: 24, paddingTop: 32 },
  formTitle: { fontSize: 22, fontWeight: '700', color: '#1F2937', marginBottom: 24 },
  label:     { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, backgroundColor: '#F9FAFB', marginBottom: 16 },
  inputIcon: { marginRight: 8 },
  input:     { flex: 1, height: 50, fontSize: 15, color: '#1F2937' },
  eyeBtn:    { padding: 4 },
  btn:       { backgroundColor: '#1E3A5F', borderRadius: 12, height: 52, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 8, elevation: 3, shadowColor: '#1E3A5F', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  btnDisabled: { opacity: 0.7 },
  btnText:   { color: '#fff', fontSize: 16, fontWeight: '700' },
  linkBtn:   { marginTop: 20, alignItems: 'center' },
  linkText:  { color: '#6B7280', fontSize: 14 },
  linkBold:  { color: '#1E3A5F', fontWeight: '700' },
});
