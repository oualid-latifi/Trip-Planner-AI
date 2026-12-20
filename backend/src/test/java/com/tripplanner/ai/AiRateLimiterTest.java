package com.tripplanner.ai;

import com.tripplanner.config.RateLimitConfig.AiRateLimiter;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

class AiRateLimiterTest {

    @Test
    void bloqueApresLaLimiteEtLibereApresUneMinute() {
        long[] now = {1_000_000L};
        Clock clock = new Clock() {
            public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
            public Clock withZone(java.time.ZoneId z) { return this; }
            public Instant instant() { return Instant.ofEpochMilli(now[0]); }
        };
        AiRateLimiter limiter = new AiRateLimiter(2, clock);
        assertTrue(limiter.tryAcquire("u"));
        assertTrue(limiter.tryAcquire("u"));
        assertFalse(limiter.tryAcquire("u"));
        assertTrue(limiter.tryAcquire("autre"));
        now[0] += 60_001;
        assertTrue(limiter.tryAcquire("u"));
    }

    @Test
    void purgeLesUtilisateursInactifs() {
        long[] now = {1_000_000L};
        Clock clock = new Clock() {
            public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
            public Clock withZone(java.time.ZoneId z) { return this; }
            public Instant instant() { return Instant.ofEpochMilli(now[0]); }
        };
        AiRateLimiter limiter = new AiRateLimiter(5, clock);
        for (int i = 0; i < 300; i++) limiter.tryAcquire("user-" + i);
        assertEquals(300, limiter.trackedKeys());
        now[0] += 120_000;                                    // 2 minutes plus tard : tous inactifs
        for (int i = 0; i < 500; i++) limiter.tryAcquire("actif");
        assertEquals(1, limiter.trackedKeys());               // seul l'utilisateur actif reste en mémoire
    }
}
