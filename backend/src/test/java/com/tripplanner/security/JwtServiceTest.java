package com.tripplanner.security;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String SECRET = "test-secret-test-secret-test-secret-32b";

    @Test
    void refuseUnSecretVideOuTropCourt() {
        assertThrows(IllegalStateException.class, () -> new JwtService("", 1000));
        assertThrows(IllegalStateException.class, () -> new JwtService("court", 1000));
        assertThrows(IllegalStateException.class, () -> new JwtService(null, 1000));
    }

    @Test
    void genereEtRelitUnToken() {
        JwtService jwt = new JwtService(SECRET, 60_000);
        String token = jwt.generateToken(42L, "a@b.com");
        assertEquals("a@b.com", jwt.extractEmail(token));
        assertEquals(42L, jwt.extractUserIdFromToken(token));
        assertTrue(jwt.isTokenValid(token, "a@b.com"));
        assertFalse(jwt.isTokenValid(token, "autre@b.com"));
    }

    @Test
    void unTokenSigneAvecUnAutreSecretEstRefuse() {
        String token = new JwtService("another-secret-another-secret-32bytes!", 60_000).generateToken(1L, "a@b.com");
        assertFalse(new JwtService(SECRET, 60_000).isTokenValid(token, "a@b.com"));
    }
}
