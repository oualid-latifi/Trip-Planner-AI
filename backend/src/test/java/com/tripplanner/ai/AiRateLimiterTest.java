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
}
