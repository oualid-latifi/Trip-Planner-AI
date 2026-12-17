package com.tripplanner.websocket;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.common.security.TripPermissionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Protocole JSON : le client envoie {"action":"subscribe","tripId":1} (ou "unsubscribe"),
 * le serveur répond {"type":"SUBSCRIBED"} puis diffuse les {@link TripEvent} du voyage.
 */
@Component
public class TripWebSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(TripWebSocketHandler.class);

    private final ObjectMapper mapper;
    private final TripPermissionService permissions;
    private final TripSubscriptions<WebSocketSession> subscriptions = new TripSubscriptions<>();
    private final Map<String, WebSocketSession> safeSessions = new ConcurrentHashMap<>();

    public TripWebSocketHandler(ObjectMapper mapper, TripPermissionService permissions) {
        this.mapper = mapper;
        this.permissions = permissions;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        safeSessions.put(session.getId(), new ConcurrentWebSocketSessionDecorator(session, 5000, 64 * 1024));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws IOException {
        JsonNode json;
        try {
            json = mapper.readTree(message.getPayload());
        } catch (IOException e) {
            reply(session, Map.of("type", "ERROR", "message", "JSON invalide"));
            return;
        }
        String action = json.path("action").asText("");
        Long userId = (Long) session.getAttributes().get(WebSocketAuthInterceptor.USER_ID);
        if (!json.path("tripId").canConvertToLong() || userId == null) {
            reply(session, Map.of("type", "ERROR", "message", "tripId requis"));
            return;
        }
        Long tripId = json.path("tripId").asLong();
        switch (action) {
            case "subscribe" -> {
                if (!permissions.isParticipant(tripId, userId)) {
                    reply(session, Map.of("type", "ERROR", "message", "Accès refusé à ce voyage"));
                } else {
                    subscriptions.subscribe(tripId, session);
                    reply(session, Map.of("type", "SUBSCRIBED", "tripId", tripId));
                }
            }
            case "unsubscribe" -> {
                subscriptions.unsubscribe(tripId, session);
                reply(session, Map.of("type", "UNSUBSCRIBED", "tripId", tripId));
            }
            default -> reply(session, Map.of("type", "ERROR", "message", "Action inconnue"));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        subscriptions.remove(session);
        safeSessions.remove(session.getId());
    }

    /** Diffuse l'événement à tous les abonnés du voyage. */
    public void broadcast(TripEvent event) {
        String payload;
        try {
            payload = mapper.writeValueAsString(event);
        } catch (IOException e) {
            log.warn("Événement non sérialisable : {}", e.getMessage());
            return;
        }
        for (WebSocketSession s : subscriptions.subscribers(event.tripId())) {
            WebSocketSession safe = safeSessions.getOrDefault(s.getId(), s);
            try {
                if (safe.isOpen()) safe.sendMessage(new TextMessage(payload));
            } catch (IOException | RuntimeException e) {
                log.debug("Envoi WebSocket impossible : {}", e.getMessage());
            }
        }
    }

    private void reply(WebSocketSession session, Map<String, Object> body) throws IOException {
        WebSocketSession safe = safeSessions.getOrDefault(session.getId(), session);
        safe.sendMessage(new TextMessage(mapper.writeValueAsString(body)));
    }
}
