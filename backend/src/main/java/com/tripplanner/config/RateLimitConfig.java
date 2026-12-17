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

        /** @return true si la requête est autorisée. */
        public boolean tryAcquire(String key) {
            long now = clock.millis();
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
