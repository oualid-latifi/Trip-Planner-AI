package com.tripplanner.ai.service;

import java.util.List;

/** Abstraction de l'appel LLM (permet de simuler Gemini dans les tests). */
public interface GeminiClient {

    record Turn(String role, String text) { }

    /** Retourne le texte JSON généré par le modèle. */
    String generateJson(String systemPrompt, List<Turn> turns);
}
