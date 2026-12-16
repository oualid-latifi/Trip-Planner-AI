import type { ActivityCategory, AlertLevel, ExpenseCategory } from '../types/itineraryBudget';

export const colors = {
  primary: '#1B365D',
  primaryLight: '#E8EEF6',
  accent: '#2E86DE',
  success: '#1E8E5A',
  warning: '#E08E0B',
  danger: '#C0392B',
  text: '#1F2933',
  muted: '#6B7785',
  border: '#DDE3EA',
  background: '#F5F7FA',
  card: '#FFFFFF',
};

export function formatMoney(value: number | null | undefined, currency = 'MAD'): string {
  const amount = Number(value ?? 0);
  const formatted = amount
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
    .replace('.', ',');
  return `${formatted} ${currency}`;
}

/** "09:00:00" -> "09:00" */
export function formatTime(value: string | null | undefined): string {
  return value ? value.slice(0, 5) : '';
}

export function formatDuration(minutes: number | null | undefined): string {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** "2026-12-20" -> "dim. 20 déc." (sans dépendre de l'Intl du moteur JS) */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${DAYS[date.getDay()]} ${d} ${MONTHS[m - 1]}`;
}

export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const activityCategories: Record<ActivityCategory, { label: string; color: string }> = {
  CULTURE: { label: 'Culture', color: '#8E44AD' },
  NATURE: { label: 'Nature', color: '#27AE60' },
  FOOD: { label: 'Restaurant', color: '#E67E22' },
  SHOPPING: { label: 'Shopping', color: '#D35400' },
  SPORT: { label: 'Sport', color: '#2980B9' },
  RELAX: { label: 'Détente', color: '#16A085' },
  OTHER: { label: 'Autre', color: '#7F8C8D' },
};

export const expenseCategories: Record<ExpenseCategory, { label: string; color: string }> = {
  TRANSPORT: { label: 'Transport', color: '#2E86DE' },
  ACCOMMODATION: { label: 'Hébergement', color: '#8E44AD' },
  FOOD: { label: 'Restauration', color: '#E67E22' },
  ACTIVITIES: { label: 'Activités', color: '#27AE60' },
  SHOPPING: { label: 'Shopping', color: '#D35400' },
  OTHER: { label: 'Autres', color: '#7F8C8D' },
};

export const alertColors: Record<AlertLevel, string> = {
  OK: colors.success,
  WARNING: colors.warning,
  EXCEEDED: colors.danger,
};

/** Couleur des marqueurs / trajets par journée sur la carte. */
export const dayColors = ['#2E86DE', '#E74C3C', '#27AE60', '#8E44AD', '#E67E22', '#16A085', '#D35400', '#34495E'];

export function dayColor(dayNumber: number): string {
  return dayColors[(dayNumber - 1) % dayColors.length];
}
