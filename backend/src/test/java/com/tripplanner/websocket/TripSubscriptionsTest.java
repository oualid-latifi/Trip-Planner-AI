package com.tripplanner.websocket;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class TripSubscriptionsTest {

    @Test
    void abonnementsParVoyageEtNettoyage() {
        TripSubscriptions<String> subs = new TripSubscriptions<>();
        subs.subscribe(1L, "a");
        subs.subscribe(1L, "b");
        subs.subscribe(2L, "a");
        assertEquals(2, subs.subscribers(1L).size());
        assertTrue(subs.subscribers(3L).isEmpty());

        subs.unsubscribe(1L, "b");
        assertEquals(1, subs.subscribers(1L).size());

        subs.remove("a");                       // fermeture de la connexion
        assertTrue(subs.subscribers(1L).isEmpty());
        assertTrue(subs.subscribers(2L).isEmpty());
    }

    @Test
    void doubleAbonnementNeDupliquePas() {
        TripSubscriptions<String> subs = new TripSubscriptions<>();
        subs.subscribe(1L, "a");
        subs.subscribe(1L, "a");
        assertEquals(1, subs.subscribers(1L).size());
    }
}
