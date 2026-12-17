package com.tripplanner.websocket;

import com.tripplanner.common.enums.NotificationType;
import com.tripplanner.itinerary.service.TripAccessService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

import java.time.Instant;

/** Point d'entrée unique pour signaler une modification d'un voyage partagé. */
@Component
public class TripEventPublisher {

    private final ApplicationEventPublisher publisher;
    private final TripAccessService tripAccess;

    public TripEventPublisher(ApplicationEventPublisher publisher, TripAccessService tripAccess) {
        this.publisher = publisher;
        this.tripAccess = tripAccess;
    }

    /** Publie l'événement ; l'auteur est l'utilisateur connecté. Diffusion après validation de la transaction. */
    public void publish(String type, Long tripId, String message, String entity, Long entityId, NotificationType notify) {
        Long actorId = tripAccess.currentUserId();
        String actorName = tripAccess.userNames(java.util.List.of(actorId)).getOrDefault(actorId, "Un participant");
        publisher.publishEvent(new TripEvent(type, tripId, actorId, actorName,
                actorName + " " + message, entity, entityId, notify, Instant.now()));
    }
}
