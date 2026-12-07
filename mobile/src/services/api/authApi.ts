import client from './client';

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UserDto {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export const authApi = {
  register: (data: RegisterPayload) =>
    client.post<{ success: boolean; data: AuthResponse }>('/api/auth/register', data),

  login: (data: LoginPayload) =>
    client.post<{ success: boolean; data: AuthResponse }>('/api/auth/login', data),

  getMe: () =>
    client.get<{ success: boolean; data: UserDto }>('/api/users/me'),

  updateProfile: (data: { firstName: string; lastName: string }) =>
    client.put<{ success: boolean; data: UserDto }>('/api/users/me', data),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    client.put('/api/users/me/password', data),
};
