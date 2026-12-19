import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform, ScrollView, StatusBar, } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiError } from '../../services/api/apiError';
export default function RegisterScreen() {
    const { register } = useAuth();
    const router = useRouter();
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPwd, setShowPwd] = useState(false);
    const [loading, setLoading] = useState(false);
    const handleRegister = async () => {
        if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
            Alert.alert('Champs requis', 'Veuillez remplir tous les champs.');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
            Alert.alert('Email invalide', 'Saisissez une adresse email valide (ex. nom@exemple.com).');
            return;
        }
        if (password.length < 8) {
            Alert.alert('Mot de passe trop court', 'Minimum 8 caractères.');
            return;
        }
        setLoading(true);
        try {
            await register(firstName.trim(), lastName.trim(), email.trim().toLowerCase(), password);
            router.replace('/(tabs)');
        }
        catch (e) {
            Alert.alert("Erreur d'inscription", apiError(e));
        }
        finally {
            setLoading(false);
        }
    };
    return (<KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" backgroundColor="#1E3A5F"/>

      <View style={styles.top}>
        <View style={styles.logoWrap}>
          <Ionicons name="person-add" size={40} color="#fff"/>
        </View>
        <Text style={styles.appName}>Créer un compte</Text>
        <Text style={styles.tagline}>Rejoignez Trip Planner AI</Text>
      </View>

      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">

        <View style={styles.row}>
          <View style={[styles.fieldWrap, { flex: 1, marginRight: 8 }]}>
            <Text style={styles.label}>Prénom</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="person-outline" size={18} color="#9CA3AF" style={styles.inputIcon}/>
              <TextInput style={styles.input} placeholder="Prénom" placeholderTextColor="#9CA3AF" value={firstName} onChangeText={setFirstName}/>
            </View>
          </View>
          <View style={[styles.fieldWrap, { flex: 1 }]}>
            <Text style={styles.label}>Nom</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="person-outline" size={18} color="#9CA3AF" style={styles.inputIcon}/>
              <TextInput style={styles.input} placeholder="Nom" placeholderTextColor="#9CA3AF" value={lastName} onChangeText={setLastName}/>
            </View>
          </View>
        </View>

        <Text style={styles.label}>Email</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="mail-outline" size={18} color="#9CA3AF" style={styles.inputIcon}/>
          <TextInput style={styles.input} placeholder="votre@email.com" placeholderTextColor="#9CA3AF" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"/>
        </View>

        <Text style={styles.label}>Mot de passe</Text>
        <View style={styles.inputWrap}>
          <Ionicons name="lock-closed-outline" size={18} color="#9CA3AF" style={styles.inputIcon}/>
          <TextInput style={styles.input} placeholder="Minimum 8 caractères" placeholderTextColor="#9CA3AF" value={password} onChangeText={setPassword} secureTextEntry={!showPwd}/>
          <TouchableOpacity onPress={() => setShowPwd(!showPwd)} style={styles.eyeBtn}>
            <Ionicons name={showPwd ? 'eye-off-outline' : 'eye-outline'} size={18} color="#9CA3AF"/>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={[styles.btn, loading && styles.btnDisabled]} onPress={handleRegister} disabled={loading} activeOpacity={0.85}>
          {loading
            ? <Text style={styles.btnText}>Création du compte…</Text>
            : <><Ionicons name="checkmark-circle-outline" size={20} color="#fff" style={{ marginRight: 8 }}/><Text style={styles.btnText}>Créer mon compte</Text></>}
        </TouchableOpacity>

        <TouchableOpacity style={styles.linkBtn} onPress={() => router.push('/(auth)/login')}>
          <Text style={styles.linkText}>Déjà un compte ? <Text style={styles.linkBold}>Se connecter</Text></Text>
        </TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>);
}
const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: '#fff' },
    top: { backgroundColor: '#1E3A5F', paddingTop: 50, paddingBottom: 32, alignItems: 'center' },
    logoWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
    appName: { color: '#fff', fontSize: 22, fontWeight: '800' },
    tagline: { color: '#93C5FD', fontSize: 13, marginTop: 4 },
    form: { padding: 24, paddingTop: 28 },
    row: { flexDirection: 'row', marginBottom: 0 },
    fieldWrap: { marginBottom: 0 },
    label: { fontSize: 13, fontWeight: '600', color: '#374151', marginBottom: 6, marginTop: 12 },
    inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, backgroundColor: '#F9FAFB' },
    inputIcon: { marginRight: 8 },
    input: { flex: 1, height: 48, fontSize: 14, color: '#1F2937' },
    eyeBtn: { padding: 4 },
    btn: { backgroundColor: '#1E3A5F', borderRadius: 12, height: 52, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 24, elevation: 3, shadowColor: '#1E3A5F', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
    btnDisabled: { opacity: 0.7 },
    btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
    linkBtn: { marginTop: 18, alignItems: 'center' },
    linkText: { color: '#6B7280', fontSize: 14 },
    linkBold: { color: '#1E3A5F', fontWeight: '700' },
});
