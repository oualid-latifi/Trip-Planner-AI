// Jetons de design : source unique des couleurs, espacements, rayons et typographie.
// Rapports de contraste vérifiés (WCAG AA, texte normal ≥ 4,5:1) :
//   text/bg 13,7 · textMuted/bg 5,4 · accentStrong/blanc 4,8 · primary/blanc 11,5 · success/blanc 5,7 · danger/blanc 6,5
// Le corail d'origine (#E8623A, 3,4:1) reste réservé aux décors et icônes ; le texte et les boutons utilisent accentStrong.
export const palette = {
  primary: '#1E3A5F',
  primarySoft: '#E8EEF6',
  accent: '#E8623A',
  accentStrong: '#C8481E',
  accentSoft: '#FBEDE7',
  text: '#1F2933',
  textMuted: '#5B6675',
  textOnDark: '#FFFFFF',
  placeholder: '#6B7785',
  background: '#F4F6FA',
  surface: '#FFFFFF',
  border: '#D5DCE5',
  borderStrong: '#9AA5B1',
  success: '#177548',
  successSoft: '#E3F4EB',
  warning: '#9A5B00',
  warningSoft: '#FFF4DC',
  danger: '#B3261E',
  dangerSoft: '#FDECEA',
  info: '#1D5FA8',
  infoSoft: '#E6F0FA',
  overlay: 'rgba(15, 23, 42, 0.55)',
  focus: '#2563EB',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 };
export const hit = 52;   // zone tactile minimale confortable

export const font = {
  display: { fontSize: 28, fontWeight: '800', lineHeight: 34 },
  title: { fontSize: 22, fontWeight: '800', lineHeight: 28 },
  heading: { fontSize: 17, fontWeight: '700', lineHeight: 23 },
  body: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  bodyStrong: { fontSize: 15, fontWeight: '600', lineHeight: 22 },
  small: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
};

export const shadow = {
  card: { elevation: 3, shadowColor: '#1E3A5F', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 14 },
  button: { elevation: 3, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 6 },
  raised: { elevation: 6, shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 14 },
};

export const breakpoints = { tablet: 768, desktop: 1100 };
export const maxContentWidth = 1080;
