import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiError } from '../../services/api/apiError';
import { validateRegister } from '../../utils/validation';
import { Button, Heading, Notice, TextField, font, palette, space } from '../../ui';
import AuthShell from './AuthShell';

export default function RegisterScreen() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', password: '' });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    const found = validateRegister(form);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      await register(form.firstName.trim(), form.lastName.trim(), form.email.trim().toLowerCase(), form.password);
      router.replace('/(tabs)');
    } catch (e) {
      setFormError(apiError(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell icon="person-add" title="Créer un compte" subtitle="Rejoignez Trip Planner AI">
      <Heading style={{ marginBottom: space.lg }}>Inscription</Heading>
      {formError ? <Notice tone="danger" icon="alert-circle" style={{ marginBottom: space.md }}>{formError}</Notice> : null}

      <View style={styles.row}>
        <TextField style={{ flex: 1 }} label="Prénom" value={form.firstName} onChangeText={set('firstName')} error={errors.firstName}
          autoComplete="given-name" textContentType="givenName" returnKeyType="next" />
        <TextField style={{ flex: 1 }} label="Nom" value={form.lastName} onChangeText={set('lastName')} error={errors.lastName}
          autoComplete="family-name" textContentType="familyName" returnKeyType="next" />
      </View>
      <TextField label="Email" value={form.email} onChangeText={set('email')} error={errors.email} placeholder="votre@email.com"
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
      <TextField label="Mot de passe" value={form.password} onChangeText={set('password')} error={errors.password}
        hint="Minimum 8 caractères" secureTextEntry={!showPwd} autoComplete="new-password" textContentType="newPassword"
        returnKeyType="go" onSubmitEditing={submit}
        right={(
          <Pressable onPress={() => setShowPwd(!showPwd)} accessibilityRole="button" hitSlop={8} style={styles.eye}
            accessibilityLabel={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
            <Ionicons name={showPwd ? 'eye-off-outline' : 'eye-outline'} size={22} color={palette.textMuted} />
          </Pressable>
        )} />

      <Button title={loading ? 'Création du compte…' : 'Créer mon compte'} icon="checkmark-circle-outline" onPress={submit} loading={loading} style={{ marginTop: space.sm }} />

      <Pressable onPress={() => router.push('/(auth)/login')} accessibilityRole="link" accessibilityLabel="Se connecter" style={styles.link}>
        <Text style={[font.body, { color: palette.textMuted }]}>Déjà un compte ? <Text style={{ color: palette.primary, fontWeight: '700' }}>Se connecter</Text></Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: space.md },
});
