import { KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { font, palette, radius, shadow, space, useResponsive } from '../../ui';

/** Habillage commun connexion / inscription : bandeau de marque + carte centrée (largeur limitée sur tablette et ordinateur). */
export default function AuthShell({ icon = 'earth', title, subtitle, children }) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" backgroundColor={palette.primary} />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={[styles.top, { paddingTop: insets.top + space.xxl }]}>
          <View style={styles.logo} accessible accessibilityLabel="Logo Trip Planner AI">
            <Ionicons name={icon} size={40} color="#fff" />
          </View>
          <Text accessibilityRole="header" style={styles.app}>{title}</Text>
          <Text style={styles.tagline}>{subtitle}</Text>
        </View>
        <View style={[styles.card, isTablet && styles.cardWide]}>{children}</View>
        <View style={{ height: insets.bottom + space.xl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background },
  scroll: { flexGrow: 1 },
  top: { backgroundColor: palette.primary, paddingBottom: 72, alignItems: 'center', paddingHorizontal: space.lg },
  logo: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  app: { ...font.title, color: '#fff', textAlign: 'center' },
  tagline: { ...font.small, color: '#DCE6F5', marginTop: space.xs, textAlign: 'center' },
  card: { backgroundColor: palette.surface, marginHorizontal: space.lg, marginTop: -48, borderRadius: radius.xl, padding: space.xl, ...shadow.raised },
  cardWide: { width: '100%', maxWidth: 460, alignSelf: 'center', padding: space.xxl },
});
