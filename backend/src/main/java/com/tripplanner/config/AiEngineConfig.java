package com.tripplanner.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

/** Client HTTP vers le moteur IA interne. L'URL et le jeton viennent de l'environnement (jamais du code mobile). */
@Configuration
public class AiEngineConfig {

    @Bean
    @Qualifier("aiEngineRestClient")
    RestClient aiEngineRestClient(@Value("${app.ai-engine.url:http://localhost:8000}") String url,
                                  @Value("${app.ai-engine.connect-timeout-seconds:3}") long connectSeconds,
                                  @Value("${app.ai-engine.read-timeout-seconds:20}") long readSeconds) {
        HttpClient http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(connectSeconds))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(readSeconds));
        return RestClient.builder().baseUrl(url).requestFactory(factory).build();
    }
}
