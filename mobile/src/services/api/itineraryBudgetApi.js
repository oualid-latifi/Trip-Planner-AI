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
    get: (tripId) => unwrap(api.get(`/trips/${tripId}/itinerary`)),
    createDay: (tripId, body) => unwrap(api.post(`/trips/${tripId}/itinerary/days`, body)),
    updateDay: (dayId, body) => unwrap(api.put(`/itinerary/days/${dayId}`, body)),
    deleteDay: (dayId) => api.delete(`/itinerary/days/${dayId}`),
    map: (tripId) => unwrap(api.get(`/trips/${tripId}/map`)),
};
export const activityApi = {
    create: (tripId, body) => unwrap(api.post(`/trips/${tripId}/activities`, body)),
    update: (activityId, body) => unwrap(api.put(`/activities/${activityId}`, body)),
    remove: (activityId) => api.delete(`/activities/${activityId}`),
    reorder: (tripId, items) => unwrap(api.put(`/trips/${tripId}/activities/reorder`, { items })),
    accept: (activityId) => unwrap(api.post(`/activities/${activityId}/accept`)),
    reject: (activityId) => api.post(`/activities/${activityId}/reject`),
};
// ------------------------------------------------------------------ Dépenses / budget
export const expenseApi = {
    list: (tripId, category) => unwrap(api.get(`/trips/${tripId}/expenses`, { params: category ? { category } : undefined })),
    participants: (tripId) => unwrap(api.get(`/trips/${tripId}/expenses/participants`)),
    create: (tripId, body) => unwrap(api.post(`/trips/${tripId}/expenses`, body)),
    update: (expenseId, body) => unwrap(api.put(`/expenses/${expenseId}`, body)),
    remove: (expenseId) => api.delete(`/expenses/${expenseId}`),
};
export const budgetApi = {
    get: (tripId) => unwrap(api.get(`/trips/${tripId}/budget`)),
    overview: () => unwrap(api.get('/budget/overview')),
    settlements: (tripId) => unwrap(api.get(`/trips/${tripId}/settlements`)),
};
