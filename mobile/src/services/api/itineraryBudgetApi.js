import api from './client';
import { isNetworkError } from '../sync/offlineCache';
import { queueChange } from '../sync/syncService';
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
/**
 * Écriture avec repli hors ligne : sans réseau, la modification est mise en file (SQLite)
 * puis synchronisée automatiquement au retour de la connexion.
 */
async function writeOrQueue(request, change, fallback = {}) {
    try {
        return await request();
    }
    catch (e) {
        if (isNetworkError(e)) {
            await queueChange(change);
            return { ...fallback, queuedOffline: true };
        }
        throw e;
    }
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
    create: (tripId, body) => writeOrQueue(() => unwrap(api.post(`/api/trips/${tripId}/activities`, body)), { entity: 'ACTIVITY', op: 'CREATE', tripId, payload: body }, { ...body, id: null }),
    update: (activityId, body) => writeOrQueue(() => unwrap(api.put(`/api/activities/${activityId}`, body)), { entity: 'ACTIVITY', op: 'UPDATE', entityId: activityId, payload: body }, { ...body, id: activityId }),
    remove: (activityId) => writeOrQueue(() => api.delete(`/api/activities/${activityId}`), { entity: 'ACTIVITY', op: 'DELETE', entityId: activityId }),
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
    create: (tripId, body) => writeOrQueue(() => unwrap(api.post(`/api/trips/${tripId}/expenses`, body)), { entity: 'EXPENSE', op: 'CREATE', tripId, payload: body }, { ...body, id: null }),
    update: (expenseId, body) => writeOrQueue(() => unwrap(api.put(`/api/expenses/${expenseId}`, body)), { entity: 'EXPENSE', op: 'UPDATE', entityId: expenseId, payload: body }, { ...body, id: expenseId }),
    remove: (expenseId) => writeOrQueue(() => api.delete(`/api/expenses/${expenseId}`), { entity: 'EXPENSE', op: 'DELETE', entityId: expenseId }),
};
export const budgetApi = {
    get: (tripId) => unwrap(api.get(`/api/trips/${tripId}/budget`)),
    overview: () => unwrap(api.get('/api/budget/overview')),
    settlements: (tripId) => unwrap(api.get(`/api/trips/${tripId}/settlements`)),
};
