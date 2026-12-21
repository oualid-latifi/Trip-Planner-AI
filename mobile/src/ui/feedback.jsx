import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { font, hit, palette, radius, shadow, space } from './theme';

// ───────────────────────────── Boîte de dialogue ─────────────────────────────
// `Alert.alert` ne fait rien d'utile dans un navigateur (pas de boutons). Sur le web on le redirige
// vers ce composant ; sur mobile, les alertes natives restent inchangées.
const listeners = new Set();
export function showDialog({ title, message, buttons }) {
  const normalized = (buttons?.length ? buttons : [{ text: 'OK' }]);
  listeners.forEach((l) => l({ title, message, buttons: normalized }));
}

let aliased = false;
export function installWebAlert() {
  if (Platform.OS !== 'web' || aliased) return;
  aliased = true;
  Alert.alert = (title, message, buttons) => showDialog({ title, message, buttons });
}

function DialogHost() {
  const [queue, setQueue] = useState([]);
  useEffect(() => {
    const on = (d) => setQueue((q) => [...q, d]);
    listeners.add(on);
    return () => listeners.delete(on);
  }, []);
  const current = queue[0];
  const close = useCallback((button) => {
    setQueue((q) => q.slice(1));
    button?.onPress?.();
  }, []);

  // Échap = bouton d'annulation (ou premier bouton).
  useEffect(() => {
    if (Platform.OS !== 'web' || !current) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      close(current.buttons.find((b) => b.style === 'cancel') ?? current.buttons[0]);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [current, close]);

  if (!current) return null;
  const cancel = current.buttons.find((b) => b.style === 'cancel');
  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => close(cancel ?? current.buttons[0])}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal accessibilityRole="alert">
          {current.title ? <Text style={styles.dialogTitle} accessibilityRole="header">{current.title}</Text> : null}
          {current.message ? <Text style={styles.dialogMessage}>{current.message}</Text> : null}
          <View style={styles.dialogActions}>
            {current.buttons.map((b, i) => (
              <Pressable key={`${b.text}-${i}`} onPress={() => close(b)} accessibilityRole="button" accessibilityLabel={b.text}
                style={({ pressed, focused }) => [
                  styles.dialogBtn,
                  b.style === 'destructive' ? styles.dialogBtnDanger : b.style === 'cancel' ? styles.dialogBtnGhost : styles.dialogBtnPrimary,
                  pressed && { opacity: 0.85 },
                  focused && styles.focusRing,
                ]}>
                <Text style={[styles.dialogBtnText, b.style === 'cancel' && { color: palette.text }]}>{b.text}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ───────────────────────────── Toasts ─────────────────────────────
const ToastContext = createContext({ show: () => {} });
export const useToast = () => useContext(ToastContext);

const TONES = {
  success: { bg: palette.success, icon: 'checkmark-circle' },
  error: { bg: palette.danger, icon: 'alert-circle' },
  info: { bg: palette.primary, icon: 'information-circle' },
};

export function FeedbackProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const show = useCallback((message, tone = 'info') => {
    clearTimeout(timer.current);
    setToast({ message, tone, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), tone === 'error' ? 6000 : 3500);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { installWebAlert(); }, []);

  const tone = toast ? TONES[toast.tone] ?? TONES.info : null;
  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <DialogHost />
      {toast ? (
        <View pointerEvents="box-none" style={styles.toastWrap}>
          <Pressable onPress={() => setToast(null)} accessibilityRole="alert" accessibilityLiveRegion="polite"
            accessibilityLabel={toast.message} accessibilityHint="Toucher pour fermer"
            style={[styles.toast, { backgroundColor: tone.bg }]}>
            <Ionicons name={tone.icon} size={20} color="#fff" />
            <Text style={styles.toastText}>{toast.message}</Text>
          </Pressable>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: palette.overlay, alignItems: 'center', justifyContent: 'center', padding: space.lg },
  dialog: { width: '100%', maxWidth: 420, backgroundColor: palette.surface, borderRadius: radius.lg, padding: space.xl, ...shadow.raised },
  dialogTitle: { ...font.heading, color: palette.text },
  dialogMessage: { ...font.body, color: palette.textMuted, marginTop: space.sm },
  dialogActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm, marginTop: space.xl },
  dialogBtn: { minHeight: hit, minWidth: 96, paddingHorizontal: space.lg, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  dialogBtnPrimary: { backgroundColor: palette.primary },
  dialogBtnDanger: { backgroundColor: palette.danger },
  dialogBtnGhost: { backgroundColor: palette.background, borderWidth: 1, borderColor: palette.border },
  dialogBtnText: { ...font.bodyStrong, color: '#fff' },
  focusRing: Platform.select({ web: { outlineWidth: 3, outlineColor: palette.focus, outlineStyle: 'solid', outlineOffset: 2 }, default: {} }),
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 88, alignItems: 'center', paddingHorizontal: space.lg },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space.sm, maxWidth: 520, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.md, ...shadow.raised },
  toastText: { ...font.bodyStrong, color: '#fff', flexShrink: 1 },
});
