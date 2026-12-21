import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { fromIso, prettyDate, toIso, today } from '../utils/dates';
import { font, hit, palette, radius, space } from './theme';

/** Champ date (mobile) : ouvre le sélecteur natif. `onChange` reçoit AAAA-MM-JJ. */
export default function DateField({ label, value, onChange, min, error }) {
  const [open, setOpen] = useState(false);
  const base = value ? fromIso(value) : (min ? fromIso(min) : today());
  return (
    <View style={{ flex: 1 }}>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label} : ${value ? prettyDate(value) : 'non choisie'}`}
        accessibilityHint="Ouvre le calendrier"
        style={[styles.btn, !!error && { borderColor: palette.danger, borderWidth: 2 }]}>
        <Text style={[font.caption, { color: palette.textMuted, textTransform: 'uppercase' }]}>{label}</Text>
        <View style={styles.row}>
          <Ionicons name="calendar-outline" size={16} color={palette.primary} />
          <Text style={[font.bodyStrong, { color: value ? palette.text : palette.placeholder, flex: 1 }]} numberOfLines={2}>{prettyDate(value)}</Text>
        </View>
      </Pressable>
      {open ? (
        <DateTimePicker value={base} mode="date" display="default" minimumDate={min ? fromIso(min) : undefined}
          onChange={(event, date) => {
            setOpen(false);                                 // Android ferme le sélecteur à chaque choix
            if (event.type === 'dismissed' || !date) return;
            onChange(toIso(date));
          }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { flex: 1, minHeight: hit + 8, borderWidth: 1.5, borderColor: palette.borderStrong, borderRadius: radius.md, padding: space.md, backgroundColor: palette.surface, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: 4 },
});
