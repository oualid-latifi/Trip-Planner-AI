package com.tripplanner.notification.service;

import com.tripplanner.common.security.TripPermissionService;
import com.tripplanner.websocket.TripEvent;
import com.tripplanner.websocket.TripWebSocketHandler;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;

/** Après validation de la transaction : diffusion temps réel puis notifications des autres participants. */
@Component
public class TripEventListener {

    private final TripWebSocketHandler webSocket;
    private final NotificationService notifications;
    private final TripPermissionService permissions;

    public TripEventListener(TripWebSocketHandler webSocket, NotificationService notifications,
                             TripPermissionService permissions) {
        this.webSocket = webSocket;
        this.notifications = notifications;
        this.permissions = permissions;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void on(TripEvent event) {
        webSocket.broadcast(event);
        if (event.notificationType() == null) return;
        List<Long> recipients = permissions.participantIds(event.tripId()).stream()
                .filter(id -> !id.equals(event.actorId())).toList();
        if (!recipients.isEmpty()) {
            notifications.notifyUsers(recipients, event.tripId(), event.notificationType(), title(event), event.message());
        }
    }

    private static String title(TripEvent e) {
        return switch (e.notificationType()) {
            case INVITATION -> "Voyage partagé";
            case ITINERARY_UPDATED -> "Itinéraire modifié";
            case EXPENSE_ADDED -> "Nouvelle dépense";
            case BUDGET_EXCEEDED -> "Budget dépassé";
            case ACTIVITY_REMINDER -> "Rappel d'activité";
            case TRIP_UPDATED -> "Voyage mis à jour";
        };
    }
}
