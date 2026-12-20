package com.tripplanner.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

/** Limitation des appels IA par utilisateur (fenêtre glissante d'une minute). */
@Configuration
public class RateLimitConfig {

    public static class AiRateLimiter {
        private final int maxPerMinute;
        private final Clock clock;
        private final ConcurrentHashMap<String, Deque<Long>> hits = new ConcurrentHashMap<>();

        public AiRateLimiter(int maxPerMinute, Clock clock) {
            this.maxPerMinute = maxPerMinute;
            this.clock = clock;
        }

        private int calls;

        /** Nombre d'utilisateurs suivis (pour les tests et le suivi mémoire). */
        public int trackedKeys() { return hits.size(); }

        /** Supprime les utilisateurs inactifs depuis plus d'une minute (évite une map qui grossit sans fin). */
        private void purge(long now) {
            hits.entrySet().removeIf(e -> {
                synchronized (e.getValue()) {
                    Long last = e.getValue().peekLast();
                    return last == null || now - last >= 60_000;
                }
            });
        }

        /** @return true si la requête est autorisée. */
        public boolean tryAcquire(String key) {
            long now = clock.millis();
            if (++calls % 500 == 0) purge(now);
            Deque<Long> window = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
            synchronized (window) {
                while (!window.isEmpty() && now - window.peekFirst() >= 60_000) window.pollFirst();
                if (window.size() >= maxPerMinute) return false;
                window.addLast(now);
                return true;
            }
        }
    }

    @Bean
    AiRateLimiter aiRateLimiter(@Value("${app.ai.rate-limit-per-minute:10}") int max) {
        return new AiRateLimiter(max, Clock.systemUTC());
    }
}
