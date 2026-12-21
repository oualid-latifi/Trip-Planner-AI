import { createElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { prettyDate } from '../utils/dates';
import { font, hit, palette, radius, space } from './theme';

/**
 * Champ date (web) : <input type="date"> natif du navigateur (clavier, calendrier et lecteurs d'écran inclus).
 * Le sélecteur natif mobile n'existe pas dans un navigateur.
 */
export default function DateField({ label, value, onChange, min, error }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[font.caption, { color: palette.textMuted, textTransform: 'uppercase', marginBottom: 4 }]}>{label}</Text>
      {createElement('input', {
        type: 'date',
        value: value || '',
        min: min || undefined,
        'aria-label': label,
        'aria-invalid': error ? 'true' : undefined,
        onChange: (e) => { if (e.target.value) onChange(e.target.value); },
        style: {
          minHeight: hit, boxSizing: 'border-box', padding: `0 ${space.md}px`, fontSize: 15, fontFamily: 'inherit',
          color: palette.text, backgroundColor: palette.surface, borderRadius: radius.md,
          border: `${error ? 2 : 1.5}px solid ${error ? palette.danger : palette.borderStrong}`,
          width: '100%',
        },
      })}
      {value ? <Text style={[font.small, { color: palette.textMuted, marginTop: 4 }]}>{prettyDate(value)}</Text> : null}
    </View>
  );
}
