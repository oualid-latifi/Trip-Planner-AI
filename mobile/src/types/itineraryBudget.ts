// Types des API Itinéraire / Carte / Dépenses / Budget / Remboursements (Partie 3)

export type Currency = 'MAD' | 'EUR' | 'USD' | 'GBP';

export type ActivityCategory = 'CULTURE' | 'NATURE' | 'FOOD' | 'SHOPPING' | 'SPORT' | 'RELAX' | 'OTHER';

export type ExpenseCategory = 'TRANSPORT' | 'ACCOMMODATION' | 'FOOD' | 'ACTIVITIES' | 'SHOPPING' | 'OTHER';

export type ActivityStatus = 'SUGGESTED' | 'CONFIRMED';

export type SplitType = 'EQUAL' | 'CUSTOM';

export type AlertLevel = 'OK' | 'WARNING' | 'EXCEEDED';

// ------------------------------------------------------------------ Itinéraire

export interface Activity {
  id: number;
  tripId: number;
  dayId: number;
  dayNumber: number;
  name: string;
  description: string | null;
  locationName: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  startTime: string | null; // "HH:mm" ou "HH:mm:ss"
  endTime: string | null;
  durationMinutes: number | null;
  estimatedCost: number | null;
  category: ActivityCategory;
  position: number;
  notes: string | null;
  photoUrl: string | null;
  status: ActivityStatus;
  aiGenerated: boolean;
  createdBy: number | null;
  updatedBy: number | null;
  updatedAt: string | null;
}

export interface ItineraryDay {
  id: number;
  tripId: number;
  dayNumber: number;
  date: string | null;
  title: string | null;
  notes: string | null;
  estimatedCost: number;
  activities: Activity[];
}

export interface Itinerary {
  tripId: number;
  title: string | null;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  estimatedCost: number;
  days: ItineraryDay[];
}

export interface ActivityInput {
  dayId?: number | null;
  dayNumber?: number | null;
  name: string;
  description?: string | null;
  locationName?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  startTime?: string | null;
  durationMinutes?: number | null;
  estimatedCost?: number | null;
  category?: ActivityCategory;
  position?: number | null;
  notes?: string | null;
  photoUrl?: string | null;
}

export interface DayInput {
  dayNumber?: number | null;
  date?: string | null;
  title?: string | null;
  notes?: string | null;
}

export interface ReorderItem {
  activityId: number;
  dayId: number;
  position: number;
}

// ------------------------------------------------------------------ Carte

export interface MapMarker {
  activityId: number;
  dayId: number;
  dayNumber: number;
  order: number;
  name: string;
  locationName: string | null;
  address: string | null;
  latitude: number;
  longitude: number;
  startTime: string | null;
  category: ActivityCategory;
  status: ActivityStatus;
}

export interface MapSegment {
  fromActivityId: number;
  toActivityId: number;
  distanceKm: number;
}

export interface MapDay {
  dayId: number;
  dayNumber: number;
  date: string | null;
  markers: MapMarker[];
  segments: MapSegment[];
  distanceKm: number;
}

export interface TripMap {
  tripId: number;
  destination: string | null;
  centerLatitude: number | null;
  centerLongitude: number | null;
  markerCount: number;
  activitiesWithoutLocation: number;
  totalDistanceKm: number;
  days: MapDay[];
}

// ------------------------------------------------------------------ Dépenses

export interface ExpenseShare {
  userId: number;
  userName: string | null;
  amount: number;
}

export interface Expense {
  id: number;
  tripId: number;
  title: string;
  amount: number;
  currency: Currency;
  amountInTripCurrency: number;
  tripCurrency: Currency;
  category: ExpenseCategory;
  expenseDate: string;
  paidBy: number;
  paidByName: string | null;
  description: string | null;
  splitType: SplitType;
  shares: ExpenseShare[];
  createdBy: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ExpenseInput {
  title: string;
  amount: number;
  currency?: Currency;
  category: ExpenseCategory;
  expenseDate?: string;
  paidBy?: number;
  description?: string | null;
  splitType?: SplitType;
  participantIds?: number[];
  shares?: { userId: number; amount: number }[];
}

export interface Participant {
  userId: number;
  name: string;
}

// ------------------------------------------------------------------ Budget

export interface CategoryStat {
  category: ExpenseCategory;
  total: number;
  count: number;
  percent: number;
}

export interface Budget {
  tripId: number;
  currency: Currency;
  initialBudget: number;
  totalSpent: number;
  remaining: number;
  percentUsed: number;
  exceeded: boolean;
  alertLevel: AlertLevel;
  alertMessage: string | null;
  estimatedActivitiesCost: number;
  expenseCount: number;
  byCategory: CategoryStat[];
  byDay: { date: string; total: number }[];
}

export interface TripBudgetSummary {
  tripId: number;
  title: string | null;
  destination: string | null;
  startDate: string | null;
  currency: Currency;
  initialBudget: number;
  totalSpent: number;
  remaining: number;
  percentUsed: number;
  alertLevel: AlertLevel;
  myBalance: number;
}

// ------------------------------------------------------------------ Remboursements

export interface Balance {
  userId: number;
  name: string | null;
  totalPaid: number;
  share: number;
  balance: number;
}

export interface Transfer {
  fromUserId: number;
  fromName: string | null;
  toUserId: number;
  toName: string | null;
  amount: number;
}

export interface Settlement {
  tripId: number;
  currency: Currency;
  totalExpenses: number;
  balances: Balance[];
  transfers: Transfer[];
}
