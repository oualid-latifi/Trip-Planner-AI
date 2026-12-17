import api from './client';
async function unwrap(request) {
    const response = await request;
    return response.data.data;
}
/** Message lisible à partir d'une erreur axios / réseau. */
export function errorMessage(error) {
    const e = error;
    if (e?.response?.data?.message)
        return e.response.data.message;
    if (e?.response?.status === 403)
        return "Vous n'avez pas les droits pour cette action.";
    if (e?.response?.status === 404)
        return 'Élément introuvable.';
    if (e?.response?.status === 409)
        return 'Cet élément existe déjà.';
    if (!e?.response)
        return 'Connexion impossible. Vérifiez votre accès Internet.';
    return e?.message ?? 'Une erreur est survenue.';
}
// ------------------------------------------------------------------ Itinéraire
export const itineraryApi = {
    get: (tripId) => unwrap(api.get(`/api/trips/${tripId}/itinerary`)),
    createDay: (tripId, body) => unwrap(api.post(`/api/trips/${tripId}/itinerary/days`, body)),
    updateDay: (dayId, body) => unwrap(api.put(`/api/itinerary/days/${dayId}`, body)),
    deleteDay: (dayId) => api.delete(`/api/itinerary/days/${dayId}`),
    map: (tripId) => unwrap(api.get(`/api/trips/${tripId}/map`)),
};
export const activityApi = {
    create: (tripId, body) => unwrap(api.post(`/api/trips/${tripId}/activities`, body)),
    update: (activityId, body) => unwrap(api.put(`/api/activities/${activityId}`, body)),
    remove: (activityId) => api.delete(`/api/activities/${activityId}`),
    /** Téléverse une photo (JPEG/PNG/WebP, 5 Mo max) pour une activité existante. */
    uploadPhoto: (activityId, uri, mimeType = 'image/jpeg') => {
        const form = new FormData();
        form.append('file', { uri, name: `photo.${mimeType.split('/')[1] ?? 'jpg'}`, type: mimeType });
        return unwrap(api.post(`/api/activities/${activityId}/photo`, form, {
            headers: { 'Content-Type': 'multipart/form-data' }, timeout: 60000,
        }));
    },
    reorder: (tripId, items) => unwrap(api.put(`/api/trips/${tripId}/activities/reorder`, { items })),
    accept: (activityId) => unwrap(api.post(`/api/activities/${activityId}/accept`)),
    reject: (activityId) => api.post(`/api/activities/${activityId}/reject`),
};
// ------------------------------------------------------------------ Dépenses / budget
export const expenseApi = {
    list: (tripId, category) => unwrap(api.get(`/api/trips/${tripId}/expenses`, { params: category ? { category } : undefined })),
    participants: (tripId) => unwrap(api.get(`/api/trips/${tripId}/expenses/participants`)),
    create: (tripId, body) => unwrap(api.post(`/api/trips/${tripId}/expenses`, body)),
    update: (expenseId, body) => unwrap(api.put(`/api/expenses/${expenseId}`, body)),
    remove: (expenseId) => api.delete(`/api/expenses/${expenseId}`),
};
export const budgetApi = {
    get: (tripId) => unwrap(api.get(`/api/trips/${tripId}/budget`)),
    overview: () => unwrap(api.get('/api/budget/overview')),
    settlements: (tripId) => unwrap(api.get(`/api/trips/${tripId}/settlements`)),
};
