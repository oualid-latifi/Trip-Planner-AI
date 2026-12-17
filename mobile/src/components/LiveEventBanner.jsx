import { StyleSheet, Text, View } from 'react-native';

/** Bandeau « X a modifié… » affiché quelques secondes après un événement temps réel. */
export default function LiveEventBanner({ event }) {
  if (!event) return null;
  return (
    <View style={styles.banner}>
      <Text style={styles.text}>🔔 {event.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: '#1E3A5F', paddingVertical: 8, paddingHorizontal: 14 },
  text: { color: '#fff', fontSize: 13 },
});
