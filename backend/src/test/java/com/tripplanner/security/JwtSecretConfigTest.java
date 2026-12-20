package com.tripplanner.security;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import static org.junit.jupiter.api.Assertions.*;

/** Le secret JWT par défaut n'existe qu'en développement : en production il doit venir de JWT_SECRET. */
class JwtSecretConfigTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withInitializer(new ConfigDataApplicationContextInitializer());

    @Test
    void enDeveloppementUnSecretDeDevEstFourni() {
        runner.withPropertyValues("spring.profiles.active=dev").run(ctx -> {
            String secret = ctx.getEnvironment().getProperty("app.jwt.secret");
            assertNotNull(secret);
            assertTrue(secret.length() >= 32);
        });
    }

    @Test
    void enProductionSansVariableLeSecretNEstPasResolu() {
        runner.withPropertyValues("spring.profiles.active=prod").run(ctx ->
                assertThrows(IllegalArgumentException.class, () -> ctx.getEnvironment().getProperty("app.jwt.secret")));
    }

    @Test
    void enProductionLeSecretVientDeLEnvironnement() {
        runner.withPropertyValues("spring.profiles.active=prod", "JWT_SECRET=prod-secret-prod-secret-prod-secret-32")
                .run(ctx -> assertEquals("prod-secret-prod-secret-prod-secret-32", ctx.getEnvironment().getProperty("app.jwt.secret")));
    }
}
