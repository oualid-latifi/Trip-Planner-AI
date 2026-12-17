package com.tripplanner.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * Firebase Cloud Messaging. Actif uniquement si GOOGLE_APPLICATION_CREDENTIALS pointe vers un
 * compte de service ; sinon les notifications restent disponibles dans l'application (pas de push).
 */
@Configuration
public class FirebaseConfig {

    @Bean
    @ConditionalOnExpression("!'${app.firebase.credentials-path:}'.isEmpty()")
    FirebaseMessaging firebaseMessaging(@Value("${app.firebase.credentials-path}") String path) throws IOException {
        if (FirebaseApp.getApps().isEmpty()) {
            try (InputStream in = new FileInputStream(path)) {
                FirebaseApp.initializeApp(FirebaseOptions.builder()
                        .setCredentials(GoogleCredentials.fromStream(in)).build());
            }
        }
        return FirebaseMessaging.getInstance();
    }
}
