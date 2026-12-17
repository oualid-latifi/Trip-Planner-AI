package com.tripplanner.websocket;

import java.util.Collections;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Registre des abonnés par voyage (générique pour rester testable sans serveur WebSocket). */
public class TripSubscriptions<S> {

    private final Map<Long, Set<S>> byTrip = new ConcurrentHashMap<>();

    public void subscribe(Long tripId, S session) {
        byTrip.computeIfAbsent(tripId, k -> ConcurrentHashMap.newKeySet()).add(session);
    }

    public void unsubscribe(Long tripId, S session) {
        Set<S> set = byTrip.get(tripId);
        if (set != null) {
            set.remove(session);
            if (set.isEmpty()) byTrip.remove(tripId, set);
        }
    }

    public void remove(S session) {
        byTrip.keySet().forEach(id -> unsubscribe(id, session));
    }

    public Set<S> subscribers(Long tripId) {
        return Collections.unmodifiableSet(byTrip.getOrDefault(tripId, Set.of()));
    }
}
