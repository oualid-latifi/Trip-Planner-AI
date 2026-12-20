import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../utils/format';

export default function TripMapScreen() {
  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: true, title: 'Carte' }} />
      <View style={styles.card}>
        <Text style={styles.title}>Carte indisponible sur le Web</Text>
        <Text style={styles.message}>
          La carte et la localisation GPS sont disponibles dans l’application mobile.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    padding: 24,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  message: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
});
