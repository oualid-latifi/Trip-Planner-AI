package com.tripplanner.ai.engine;

import com.fasterxml.jackson.databind.JsonNode;
import com.tripplanner.common.exception.AiServiceException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.Map;

/**
 * Implémentation HTTP : jeton interne dans l'en-tête, délais d'attente (voir {@code AiEngineConfig}), nouvelles tentatives
 * limitées pour les pannes transitoires uniquement (réseau, 502/503/504), message de repli clair si le moteur est hors ligne.
 */
@Service
public class HttpAiEngineClient implements AiEngineClient {

    public static final String OFFLINE_MESSAGE = "L'assistant IA est momentanément indisponible. Réessayez dans un instant.";
    private static final Logger log = LoggerFactory.getLogger(HttpAiEngineClient.class);

    private final RestClient client;
    private final String token;
    private final int maxAttempts;

    public HttpAiEngineClient(@Qualifier("aiEngineRestClient") RestClient client,
                              @Value("${app.ai-engine.token:}") String token,
                              @Value("${app.ai-engine.retries:1}") int retries) {
        this.client = client;
        this.token = token;
        this.maxAttempts = Math.max(0, retries) + 1;
    }

    @Override public JsonNode chat(Map<String, Object> body) { return post("/v1/chat", body); }
    @Override public JsonNode generate(Map<String, Object> body) { return post("/v1/itineraries/generate", body); }
    @Override public JsonNode modify(Map<String, Object> body) { return post("/v1/itineraries/modify", body); }
    @Override public JsonNode recommend(Map<String, Object> body) { return post("/v1/recommendations", body); }

    JsonNode post(String path, Map<String, Object> body) {
        RuntimeException last = null;
        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                JsonNode response = client.post().uri(path)
                        .contentType(MediaType.APPLICATION_JSON)
                        .headers(h -> { if (!token.isBlank()) h.set("X-Internal-Token", token); })
                        .body(body)
                        .retrieve()
                        .body(JsonNode.class);
                if (response == null || response.isNull()) throw new AiServiceException("Réponse vide du moteur IA");
                return response;
            } catch (RestClientResponseException e) {
                int status = e.getStatusCode().value();
                if (status == 502 || status == 503 || status == 504) {
                    last = new AiServiceException(OFFLINE_MESSAGE);
                    log.warn("Moteur IA {} (tentative {}/{})", status, attempt, maxAttempts);
                    continue;
                }
                throw toEngineException(status, e);
            } catch (ResourceAccessException e) {          // connexion refusée, délai dépassé...
                last = new AiServiceException(OFFLINE_MESSAGE);
                log.warn("Moteur IA injoignable : {} (tentative {}/{})", e.getMessage(), attempt, maxAttempts);
            }
        }
        throw last != null ? last : new AiServiceException(OFFLINE_MESSAGE);
    }

    private static RuntimeException toEngineException(int status, RestClientResponseException e) {
        if (status == 401 || status == 403) {
            log.error("Jeton interne refusé par le moteur IA : vérifiez AI_ENGINE_TOKEN / INTERNAL_TOKEN");
            return new AiServiceException(OFFLINE_MESSAGE);
        }
        if (status >= 500) return new AiServiceException("Erreur du moteur IA (" + status + ")");
        try {
            JsonNode err = e.getResponseBodyAs(JsonNode.class);
            JsonNode node = err == null ? null : err.path("error");
            if (node != null && node.has("code")) {
                return new AiEngineException(node.path("code").asText(), node.path("message").asText("Requête refusée par le moteur IA"));
            }
        } catch (RuntimeException ignored) {
            // corps non JSON : message générique ci-dessous
        }
        return new AiEngineException("HTTP_" + status, "Requête refusée par le moteur IA (" + status + ")");
    }
}
