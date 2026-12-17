import client from './client';
export const tripsApi = {
    list: () => client.get('/api/trips'),
    get: (id) => client.get(`/api/trips/${id}`),
    create: (data) => client.post('/api/trips', data),
    update: (id, data) => client.put(`/api/trips/${id}`, data),
    delete: (id) => client.delete(`/api/trips/${id}`),
    archive: (id) => client.patch(`/api/trips/${id}/archive`),
};
