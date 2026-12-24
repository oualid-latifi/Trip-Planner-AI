package com.tripplanner.ai.engine;

import com.fasterxml.jackson.databind.JsonNode;
import com.sun.net.httpserver.HttpServer;
import com.tripplanner.common.exception.AiServiceException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

/** Teste le vrai client HTTP contre un faux moteur : jeton, nouvelles tentatives, panne, erreurs métier. */
class HttpAiEngineClientTest {

    private HttpServer server;

    @AfterEach
    void stop() {
        if (server != null) server.stop(0);
    }

    private HttpAiEngineClient client(String baseUrl, String token, int retries) {
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(2));
        return new HttpAiEngineClient(RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build(), token, retries);
    }

    private String start(int status, String body, AtomicInteger calls, AtomicReference<String> tokenSeen) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            calls.incrementAndGet();
            if (tokenSeen != null) tokenSeen.set(ex.getRequestHeaders().getFirst("X-Internal-Token"));
            ex.getRequestBody().readAllBytes();
            byte[] out = body.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(status, out.length);
            ex.getResponseBody().write(out);
            ex.close();
        });
        server.start();
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    @Test
    void envoieLeJetonInterneEtRetourneLaReponse() throws Exception {
        AtomicReference<String> token = new AtomicReference<>();
        String url = start(200, "{\"reply\":\"salut\",\"intent\":\"greeting\"}", new AtomicInteger(), token);
        JsonNode r = client(url, "s3cret", 1).chat(Map.of("message", "hi"));
        assertEquals("salut", r.get("reply").asText());
        assertEquals("s3cret", token.get());
    }

    @Test
    void reessaieUneFoisSurPanneTransitoirePuisRepliAvecMessageClair() throws Exception {
        AtomicInteger calls = new AtomicInteger();
        String url = start(503, "{}", calls, null);
        AiServiceException e = assertThrows(AiServiceException.class, () -> client(url, "t", 1).chat(Map.of("message", "hi")));
        assertEquals(HttpAiEngineClient.OFFLINE_MESSAGE, e.getMessage());
        assertEquals(2, calls.get(), "1 appel + 1 nouvelle tentative");
    }

    @Test
    void moteurHorsLigne() throws Exception {
        int freePort;
        try (ServerSocket s = new ServerSocket(0)) {
            freePort = s.getLocalPort();
        }
        AiServiceException e = assertThrows(AiServiceException.class,
                () -> client("http://127.0.0.1:" + freePort, "t", 1).generate(Map.of("destination", "Rome")));
        assertEquals(HttpAiEngineClient.OFFLINE_MESSAGE, e.getMessage());
    }

    @Test
    void erreurMetierDuMoteurConserveSonCodeSansNouvelleTentative() throws Exception {
        AtomicInteger calls = new AtomicInteger();
        String url = start(404, "{\"error\":{\"code\":\"CITY_NOT_FOUND\",\"message\":\"Ville inconnue\"}}", calls, null);
        AiEngineException e = assertThrows(AiEngineException.class, () -> client(url, "t", 3).generate(Map.of("destination", "Atlantis")));
        assertEquals("CITY_NOT_FOUND", e.getCode());
        assertEquals(1, calls.get(), "une erreur 4xx n'est jamais rejouée");
    }

    @Test
    void jetonRefuseNeFuitePasEtDonneLeMessageDeRepli() throws Exception {
        String url = start(401, "{\"error\":{\"code\":\"UNAUTHORIZED\",\"message\":\"Jeton interne invalide\"}}", new AtomicInteger(), null);
        AiServiceException e = assertThrows(AiServiceException.class, () -> client(url, "mauvais", 0).chat(Map.of("message", "x")));
        assertEquals(HttpAiEngineClient.OFFLINE_MESSAGE, e.getMessage());
    }
}
