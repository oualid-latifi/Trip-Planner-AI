import { createElement, useState } from 'react';
import { Asset } from 'expo-asset';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CITY_IMAGES } from './cityImages';
import { font, hit, maxContentWidth, palette, radius, shadow, space } from './theme';

const focusRing = Platform.select({
  web: { outlineWidth: 3, outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2 },
  default: {},
});

/** Conteneur centré, largeur maximale confortable sur tablette/ordinateur. */
export function Page({ children, style, maxWidth = maxContentWidth }) {
  return (
    <View style={[{ flex: 1, backgroundColor: palette.background }, style]}>
      <View style={{ flex: 1, width: '100%', maxWidth, alignSelf: 'center' }}>{children}</View>
    </View>
  );
}

export function Heading({ children, level = 'title', style }) {
  return <Text accessibilityRole="header" style={[font[level], { color: palette.text }, style]}>{children}</Text>;
}

export function Body({ children, muted, style, ...rest }) {
  return <Text style={[font.body, { color: muted ? palette.textMuted : palette.text }, style]} {...rest}>{children}</Text>;
}

// ───────────────────────────── Boutons ─────────────────────────────
const BUTTONS = {
  primary: { bg: palette.primary, fg: '#fff', border: palette.primary, lift: true },
  accent: { bg: palette.accentStrong, fg: '#fff', border: palette.accentStrong, lift: true },
  secondary: { bg: palette.primarySoft, fg: palette.primary, border: palette.primarySoft },
  ghost: { bg: 'transparent', fg: palette.primary, border: 'transparent' },
  danger: { bg: palette.danger, fg: '#fff', border: palette.danger, lift: true },
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, hint, style, compact }) {
  const v = BUTTONS[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed, focused }) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border, minHeight: compact ? 42 : hit },
        v.lift && !off && shadow.button,
        off && { opacity: 0.5 },
        pressed && !off && { opacity: 0.9, transform: [{ scale: 0.98 }] },
        focused && focusRing,
        style,
      ]}>
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={v.fg} style={{ marginRight: space.sm }} /> : null}
          <Text style={[font.bodyStrong, { color: v.fg, fontSize: 16, letterSpacing: 0.2 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

/** Bouton icône carré (≥ 44 px) avec libellé accessible. */
export function IconButton({ icon, label, onPress, color = palette.primary, style }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6}
      style={({ pressed, focused }) => [styles.iconButton, pressed && { opacity: 0.7 }, focused && focusRing, style]}>
      <Ionicons name={icon} size={22} color={color} />
    </Pressable>
  );
}

// ───────────────────────────── Champs ─────────────────────────────
export function TextField({ label, error, hint, style, inputStyle, right, ...input }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      {label ? <Text style={[font.caption, { color: palette.text, marginBottom: 6, marginLeft: 2 }]}>{label}</Text> : null}
      <View style={[styles.field, focused && { borderColor: palette.focus, borderWidth: 2 }, !!error && { borderColor: palette.danger, borderWidth: 2 }]}>
        <TextInput
          {...input}
          accessibilityLabel={input.accessibilityLabel ?? label}
          accessibilityHint={hint}
          accessibilityState={{ disabled: input.editable === false }}
          placeholderTextColor={palette.placeholder}
          onFocus={(e) => { setFocused(true); input.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); input.onBlur?.(e); }}
          style={[styles.input, Platform.select({ web: { outlineStyle: 'none' }, default: {} }), inputStyle]}
        />
        {right}
      </View>
      {error ? <Text accessibilityRole="alert" style={[font.small, { color: palette.danger, marginTop: space.xs }]}>{error}</Text>
        : hint ? <Text style={[font.small, { color: palette.textMuted, marginTop: space.xs }]}>{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, active, onPress, icon, style }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: !!active }}
      style={({ pressed, focused }) => [styles.chip, active && styles.chipActive, pressed && { opacity: 0.85 }, focused && focusRing, style]}>
      {icon ? <Ionicons name={icon} size={15} color={active ? '#fff' : palette.primary} style={{ marginRight: 6 }} /> : null}
      <Text style={[font.bodyStrong, { color: active ? '#fff' : palette.text, fontSize: 14 }]}>{label}</Text>
    </Pressable>
  );
}

const TONES = {
  neutral: { bg: palette.primarySoft, fg: palette.primary },
  success: { bg: palette.successSoft, fg: palette.success },
  warning: { bg: palette.warningSoft, fg: palette.warning },
  danger: { bg: palette.dangerSoft, fg: palette.danger },
  info: { bg: palette.infoSoft, fg: palette.info },
  accent: { bg: palette.accentSoft, fg: '#A83A15' },
};

export function Badge({ label, tone = 'neutral', icon, style }) {
  const t = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }, style]} accessible accessibilityLabel={label}>
      {icon ? <Ionicons name={icon} size={12} color={t.fg} style={{ marginRight: 4 }} /> : null}
      <Text style={[font.caption, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

export function Card({ children, onPress, style, accessibilityLabel, hint }) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityHint={hint}
      style={({ pressed, focused }) => [styles.card, pressed && { opacity: 0.9 }, focused && focusRing, style]}>
      {children}
    </Pressable>
  );
}

// ───────────────────────────── États ─────────────────────────────
export function Loading({ label = 'Chargement…', style }) {
  return (
    <View style={[styles.center, style]} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={palette.primary} />
      <Text style={[font.small, { color: palette.textMuted, marginTop: space.sm }]}>{label}</Text>
    </View>
  );
}

export function EmptyState({ icon = 'compass-outline', title, message, actionLabel, onAction, style }) {
  return (
    <View style={[styles.center, style]}>
      <View style={styles.stateIcon}><Ionicons name={icon} size={30} color={palette.primary} /></View>
      <Text style={[font.heading, { color: palette.text, textAlign: 'center' }]}>{title}</Text>
      {message ? <Text style={[font.body, { color: palette.textMuted, textAlign: 'center', marginTop: space.xs, maxWidth: 360 }]}>{message}</Text> : null}
      {actionLabel ? <Button title={actionLabel} onPress={onAction} style={{ marginTop: space.lg, paddingHorizontal: space.xl }} /> : null}
    </View>
  );
}

export function ErrorState({ message = 'Une erreur est survenue.', onRetry, style }) {
  return (
    <View style={[styles.center, style]} accessibilityRole="alert">
      <View style={[styles.stateIcon, { backgroundColor: palette.dangerSoft }]}><Ionicons name="cloud-offline-outline" size={30} color={palette.danger} /></View>
      <Text style={[font.heading, { color: palette.text, textAlign: 'center' }]}>Chargement impossible</Text>
      <Text style={[font.body, { color: palette.textMuted, textAlign: 'center', marginTop: space.xs, maxWidth: 360 }]}>{message}</Text>
      {onRetry ? <Button title="Réessayer" icon="refresh" onPress={onRetry} variant="secondary" style={{ marginTop: space.lg, paddingHorizontal: space.xl }} /> : null}
    </View>
  );
}

/** Bannière d'information (hors ligne, conflit, avertissement) avec action facultative. */
export function Notice({ tone = 'info', icon = 'information-circle', children, actionLabel, onAction, style }) {
  const t = TONES[tone] ?? TONES.info;
  return (
    <View style={[styles.notice, { backgroundColor: t.bg }, style]} accessibilityRole="alert">
      <Ionicons name={icon} size={20} color={t.fg} />
      <Text style={[font.small, { color: t.fg, flex: 1, fontWeight: '600' }]}>{children}</Text>
      {actionLabel ? (
        <Pressable onPress={onAction} accessibilityRole="button" accessibilityLabel={actionLabel}
          style={({ focused }) => [{ minHeight: 36, justifyContent: 'center', paddingHorizontal: space.sm }, focused && focusRing]}>
          <Text style={[font.bodyStrong, { color: t.fg, textDecorationLine: 'underline' }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ───────────────────────────── Photos de villes ─────────────────────────────
/**
 * Photo de ville (locale, sous licence libre) avec voile pour la lisibilité du texte et repli si l'image ne charge pas.
 * `children` s'affiche par-dessus, en bas.
 */
export function CityImage({ cityKey, height = 160, radiusSize = radius.lg, style, children, overlay = 0.45, plain = false }) {
  const [failed, setFailed] = useState(false);
  const city = cityKey ? CITY_IMAGES[cityKey] : null;
  return (
    <View style={[{ height, borderRadius: radiusSize, overflow: 'hidden', backgroundColor: city?.tint ?? palette.primary }, style]}>
      {city && !failed ? (
        Platform.OS === 'web' ? (
          // <img> natif : permet de cadrer la photo (objectPosition) et de fournir un texte alternatif.
          createElement('img', {
            src: Asset.fromModule(city.source).uri, alt: city.alt, loading: 'lazy', decoding: 'async',
            onError: () => setFailed(true),
            style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: city.focus },
          })
        ) : (
          <Image source={city.source} resizeMode="cover" accessible accessibilityRole="image" accessibilityLabel={city.alt}
            onError={() => setFailed(true)} style={StyleSheet.absoluteFill} />
        )
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.fallback]}>
          {plain ? null : <Ionicons name="earth-outline" size={44} color="rgba(255,255,255,0.55)" />}
        </View>
      )}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(10,18,32,${overlay})` }]} />
      {children ? <View style={styles.imageContent}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.xl },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: 'rgba(30,58,95,0.05)' },
  field: { flexDirection: 'row', alignItems: 'center', backgroundColor: palette.surface, borderWidth: 1.5, borderColor: palette.border, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: hit },
  input: { flex: 1, ...font.body, color: palette.text, paddingVertical: space.sm, minHeight: hit - 4 },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 42, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: palette.surface, borderWidth: 1.5, borderColor: palette.border },
  chipActive: { backgroundColor: palette.primary, borderColor: palette.primary, ...shadow.button },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill },
  card: { backgroundColor: palette.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: 'rgba(30,58,95,0.06)', ...shadow.card },
  center: { alignItems: 'center', justifyContent: 'center', padding: space.xl },
  stateIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  imageContent: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.md },
});
