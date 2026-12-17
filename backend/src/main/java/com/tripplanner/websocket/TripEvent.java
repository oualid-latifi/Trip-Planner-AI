package com.tripplanner.websocket;

import com.tripplanner.common.enums.NotificationType;

import java.time.Instant;

/**
 * Événement de collaboration : diffusé en temps réel aux abonnés du voyage (WebSocket)
 * et, si {@code notificationType} est renseigné, transformé en notification pour les autres participants.
 *
 * @param type   ex. ACTIVITY_CREATED, EXPENSE_ADDED, MEMBER_JOINED, TRIP_UPDATED, BUDGET_EXCEEDED
 * @param entity nature de l'objet modifié (ACTIVITY, EXPENSE, TRIP, MEMBER, ...)
 */
public record TripEvent(String type, Long tripId, Long actorId, String actorName, String message,
                        String entity, Long entityId, NotificationType notificationType, Instant at) { }
