import client from './client';

const unwrap = (promise) => promise.then((res) => res.data.data);

export function collabErrorMessage(error) {
  return error?.response?.data?.message ?? error?.message ?? 'Une erreur est survenue.';
}

export const collabApi = {
  members: (tripId) => unwrap(client.get(`/api/trips/${tripId}/members`)),
  changeRole: (tripId, userId, role) => unwrap(client.put(`/api/trips/${tripId}/members/${userId}/role`, { role })),
  removeMember: (tripId, userId) => client.delete(`/api/trips/${tripId}/members/${userId}`),

  invite: (tripId, email, role) => unwrap(client.post(`/api/trips/${tripId}/invitations`, { email: email || null, role })),
  tripInvitations: (tripId) => unwrap(client.get(`/api/trips/${tripId}/invitations`)),
  cancelInvitation: (tripId, invitationId) => client.delete(`/api/trips/${tripId}/invitations/${invitationId}`),

  myInvitations: () => unwrap(client.get('/api/invitations')),
  accept: (id) => unwrap(client.post(`/api/invitations/${id}/accept`)),
  decline: (id) => client.post(`/api/invitations/${id}/decline`),
  join: (code) => unwrap(client.post('/api/invitations/join', { code })),
};

export const notificationsApi = {
  list: (limit = 50) => unwrap(client.get('/api/notifications', { params: { limit } })),
  unreadCount: () => unwrap(client.get('/api/notifications/unread-count')).then((r) => r.count),
  markRead: (id) => client.post(`/api/notifications/${id}/read`),
  markAllRead: () => client.post('/api/notifications/read-all'),
  registerDevice: (token, platform) => client.post('/api/notifications/devices', { token, platform }),
  unregisterDevice: (token) => client.delete('/api/notifications/devices', { params: { token } }),
};
