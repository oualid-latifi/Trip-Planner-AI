package com.tripplanner.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.tripplanner.common.exception.AiServiceException;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.List;
import java.util.Map;

@Service
public class GeminiService implements GeminiClient {

    private final RestClient client;
    private final String apiKey;
    private final String model;

    public GeminiService(@Qualifier("geminiRestClient") RestClient client,
                         @Value("${app.gemini.api-key:}") String apiKey,
                         @Value("${app.gemini.model:gemini-3.8-flash}") String model) {
        this.client = client;
        this.apiKey = apiKey;
        this.model = model;
    }

    @Override
    public String generateJson(String systemPrompt, List<Turn> turns) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new AiServiceException("L'assistant IA n'est pas configuré (GEMINI_API_KEY manquante)");
        }
        Map<String, Object> body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", systemPrompt))),
                "contents", turns.stream().map(t -> Map.of(
                        "role", t.role(),
                        "parts", List.of(Map.of("text", t.text())))).toList(),
                "generationConfig", Map.of(
                        "responseMimeType", "application/json",
                        "thinkingConfig", Map.of("thinkingLevel", "LOW")));
        try {
            JsonNode response = client.post()
                    .uri("/models/{model}:generateContent", model)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .onStatus(HttpStatusCode::isError, (req, res) -> {
                        throw new AiServiceException(res.getStatusCode().value() == 429
                                ? "Limite de requêtes Gemini atteinte, réessayez dans un instant"
                                : "Erreur du service Gemini (" + res.getStatusCode().value() + ")");
                    })
                    .body(JsonNode.class);
            return extractText(response);
        } catch (ResourceAccessException e) {
            throw new AiServiceException("Délai d'attente dépassé lors de l'appel à Gemini");
        } catch (RestClientResponseException e) {
            throw new AiServiceException("Erreur du service Gemini (" + e.getStatusCode().value() + ")");
        }
    }

    static String extractText(JsonNode response) {
        JsonNode text = response == null ? null : response.path("candidates").path(0).path("content").path("parts").path(0).path("text");
        if (text == null || text.isMissingNode() || text.asText().isBlank()) {
            throw new AiServiceException("Réponse vide de Gemini (contenu bloqué ou indisponible)");
        }
        return text.asText();
    }
}
