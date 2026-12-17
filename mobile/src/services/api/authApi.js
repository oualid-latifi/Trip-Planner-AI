import client from './client';
export const authApi = {
    register: (data) => client.post('/api/auth/register', data),
    login: (data) => client.post('/api/auth/login', data),
    getMe: () => client.get('/api/users/me'),
    updateProfile: (data) => client.put('/api/users/me', data),
    changePassword: (data) => client.put('/api/users/me/password', data),
};
