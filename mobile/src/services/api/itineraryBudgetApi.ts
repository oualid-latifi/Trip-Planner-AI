import api from './client';
import type {
  Activity,
  ActivityInput,
  Budget,
  DayInput,
  Expense,
  ExpenseCategory,
  ExpenseInput,
  Itinerary,
  ItineraryDay,
  Participant,
  ReorderItem,
  Settlement,
  TripBudgetSummary,
  TripMap,
} from '../../types/itineraryBudget';

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

async function unwrap<T>(request: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const response = await request;
  return response.data.data;
}

/** Message lisible à partir d'une erreur axios / réseau. */
export function errorMessage(error: unknown): string {
  const e = error as { response?: { status?: number; data?: { message?: string } }; message?: string };
  if (e?.response?.data?.message) return e.response.data.message;
  if (e?.response?.status === 403) return "Vous n'avez pas les droits pour cette action.";
  if (e?.response?.status === 404) return 'Élément introuvable.';
  if (e?.response?.status === 409) return 'Cet élément existe déjà.';
  if (!e?.response) return 'Connexion impossible. Vérifiez votre accès Internet.';
  return e?.message ?? 'Une erreur est survenue.';
}

// ------------------------------------------------------------------ Itinéraire

export const itineraryApi = {
  get: (tripId: number) => unwrap<Itinerary>(api.get(`/trips/${tripId}/itinerary`)),
  createDay: (tripId: number, body: DayInput) =>
    unwrap<ItineraryDay>(api.post(`/trips/${tripId}/itinerary/days`, body)),
  updateDay: (dayId: number, body: DayInput) => unwrap<ItineraryDay>(api.put(`/itinerary/days/${dayId}`, body)),
  deleteDay: (dayId: number) => api.delete(`/itinerary/days/${dayId}`),
  map: (tripId: number) => unwrap<TripMap>(api.get(`/trips/${tripId}/map`)),
};

export const activityApi = {
  create: (tripId: number, body: ActivityInput) => unwrap<Activity>(api.post(`/trips/${tripId}/activities`, body)),
  update: (activityId: number, body: ActivityInput) => unwrap<Activity>(api.put(`/activities/${activityId}`, body)),
  remove: (activityId: number) => api.delete(`/activities/${activityId}`),
  reorder: (tripId: number, items: ReorderItem[]) =>
    unwrap<Activity[]>(api.put(`/trips/${tripId}/activities/reorder`, { items })),
  accept: (activityId: number) => unwrap<Activity>(api.post(`/activities/${activityId}/accept`)),
  reject: (activityId: number) => api.post(`/activities/${activityId}/reject`),
};

// ------------------------------------------------------------------ Dépenses / budget

export const expenseApi = {
  list: (tripId: number, category?: ExpenseCategory) =>
    unwrap<Expense[]>(api.get(`/trips/${tripId}/expenses`, { params: category ? { category } : undefined })),
  participants: (tripId: number) => unwrap<Participant[]>(api.get(`/trips/${tripId}/expenses/participants`)),
  create: (tripId: number, body: ExpenseInput) => unwrap<Expense>(api.post(`/trips/${tripId}/expenses`, body)),
  update: (expenseId: number, body: ExpenseInput) => unwrap<Expense>(api.put(`/expenses/${expenseId}`, body)),
  remove: (expenseId: number) => api.delete(`/expenses/${expenseId}`),
};

export const budgetApi = {
  get: (tripId: number) => unwrap<Budget>(api.get(`/trips/${tripId}/budget`)),
  overview: () => unwrap<TripBudgetSummary[]>(api.get('/budget/overview')),
  settlements: (tripId: number) => unwrap<Settlement>(api.get(`/trips/${tripId}/settlements`)),
};
