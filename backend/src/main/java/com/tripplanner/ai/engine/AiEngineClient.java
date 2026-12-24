package com.tripplanner.ai.engine;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.Map;

/**
 * Accès au moteur IA interne (service Python FastAPI). Spring reste le seul backend vu par l'application mobile :
 * il authentifie l'utilisateur, fournit le contexte et conserve l'historique ; le moteur ne garde aucun état.
 */
public interface AiEngineClient {

    /** POST /v1/chat : message + historique récent + contexte -> réponse, intention, suggestions, itinéraire éventuel. */
    JsonNode chat(Map<String, Object> body);

    /** POST /v1/itineraries/generate. */
    JsonNode generate(Map<String, Object> body);

    /** POST /v1/itineraries/modify : lève {@link AiEngineException} (code INSTRUCTION_NOT_UNDERSTOOD) si la demande n'est pas comprise. */
    JsonNode modify(Map<String, Object> body);

    /** POST /v1/recommendations : tableau de destinations avec score et raisons. */
    JsonNode recommend(Map<String, Object> body);
}
