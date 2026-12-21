import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiError } from '../../services/api/apiError';
import { validateLogin } from '../../utils/validation';
import { Button, Heading, Notice, TextField, font, palette, space } from '../../ui';
import AuthShell from './AuthShell';

export default function LoginScreen() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);

  const submit = async () => {
    const found = validateLogin({ email, password });
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      router.replace('/(tabs)');
    } catch (e) {
      setFormError(apiError(e, 'Email ou mot de passe incorrect.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Trip Planner AI" subtitle="Votre compagnon de voyage intelligent">
      <Heading style={{ marginBottom: space.lg }}>Connexion</Heading>
      {formError ? <Notice tone="danger" icon="alert-circle" style={{ marginBottom: space.md }}>{formError}</Notice> : null}

      <TextField label="Email" value={email} onChangeText={setEmail} error={errors.email} placeholder="votre@email.com"
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" returnKeyType="next" />
      <TextField label="Mot de passe" value={password} onChangeText={setPassword} error={errors.password} placeholder="••••••••"
        secureTextEntry={!showPwd} autoComplete="password" textContentType="password" returnKeyType="go" onSubmitEditing={submit}
        right={(
          <Pressable onPress={() => setShowPwd(!showPwd)} accessibilityRole="button" hitSlop={8} style={styles.eye}
            accessibilityLabel={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
            <Ionicons name={showPwd ? 'eye-off-outline' : 'eye-outline'} size={22} color={palette.textMuted} />
          </Pressable>
        )} />

      <Button title={loading ? 'Connexion en cours…' : 'Se connecter'} icon="log-in-outline" onPress={submit} loading={loading} style={{ marginTop: space.sm }} />

      <Pressable onPress={() => router.push('/(auth)/register')} accessibilityRole="link" accessibilityLabel="Créer un compte" style={styles.link}>
        <Text style={[font.body, { color: palette.textMuted }]}>Pas encore de compte ? <Text style={{ color: palette.primary, fontWeight: '700' }}>S'inscrire</Text></Text>
      </Pressable>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: space.md },
});
