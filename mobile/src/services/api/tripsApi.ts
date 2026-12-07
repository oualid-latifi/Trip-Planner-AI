import client from './client';
import { UserDto } from './authApi';

export interface TripRequest {
  title: string;
  destination: string;
  departureDate: string; // ISO date YYYY-MM-DD
  returnDate: string;
  participantCount: number;
  budget?: number;
  currency?: string;
  description?: string;
}

export interface TripDto {
  id: number;
  owner: UserDto;
  title: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  participantCount: number;
  budget?: number;
  currency: string;
  description?: string;
  status: 'PLANNED' | 'ONGOING' | 'COMPLETED' | 'ARCHIVED';
}

export const tripsApi = {
  list: () =>
    client.get<{ success: boolean; data: TripDto[] }>('/api/trips'),

  get: (id: number) =>
    client.get<{ success: boolean; data: TripDto }>(`/api/trips/${id}`),

  create: (data: TripRequest) =>
    client.post<{ success: boolean; data: TripDto }>('/api/trips', data),

  update: (id: number, data: TripRequest) =>
    client.put<{ success: boolean; data: TripDto }>(`/api/trips/${id}`, data),

  delete: (id: number) =>
    client.delete(`/api/trips/${id}`),

  archive: (id: number) =>
    client.patch<{ success: boolean; data: TripDto }>(`/api/trips/${id}/archive`),
};
