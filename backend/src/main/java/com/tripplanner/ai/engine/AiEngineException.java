package com.tripplanner.ai.engine;

import com.tripplanner.common.exception.AiServiceException;

/** Erreur « métier » renvoyée par le moteur (4xx) : le code vient du format d'erreur unique {"error":{"code","message"}}. */
public class AiEngineException extends AiServiceException {

    private final String code;

    public AiEngineException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String getCode() { return code; }
}
