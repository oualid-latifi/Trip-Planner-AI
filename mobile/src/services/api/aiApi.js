import client from './client';

const unwrap = (promise) => promise.then((res) => res.data.data);

/** Message lisible à partir d'une erreur axios (429 limite IA, 502 Gemini, 400 validation...). */
export function aiErrorMessage(error) {
  if (error?.response?.status === 429) return "Trop de demandes à l'assistant, réessayez dans une minute.";
  return error?.response?.data?.message ?? error?.message ?? 'Une erreur est survenue.';
}

export const aiApi = {
  generate: (body) => unwrap(client.post('/api/ai/itineraries/generate', body, { timeout: 120000 })),
  suggestDestinations: (body) => unwrap(client.post('/api/ai/destinations/suggest', body, { timeout: 120000 })),
  chat: (body) => unwrap(client.post('/api/ai/chat', body, { timeout: 120000 })),
  revise: (tripId, body) => unwrap(client.post(`/api/ai/itineraries/${tripId}/revise`, body, { timeout: 120000 })),
  confirm: (messageId, replace) => unwrap(client.post(`/api/ai/messages/${messageId}/confirm`, { replace })),
  dismiss: (messageId) => client.post(`/api/ai/messages/${messageId}/dismiss`),
  conversations: () => unwrap(client.get('/api/ai/conversations')),
  history: (conversationId) => unwrap(client.get(`/api/ai/conversations/${conversationId}/messages`)),
  removeConversation: (conversationId) => client.delete(`/api/ai/conversations/${conversationId}`),
};
