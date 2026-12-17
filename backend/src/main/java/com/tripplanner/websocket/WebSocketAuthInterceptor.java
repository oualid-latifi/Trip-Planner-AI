package com.tripplanner.websocket;

import com.tripplanner.security.JwtService;
import com.tripplanner.user.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.Map;

/** Authentifie la connexion WebSocket avec le JWT (paramètre ?token= ou en-tête Authorization). */
@Component
public class WebSocketAuthInterceptor implements HandshakeInterceptor {

    static final String USER_ID = "userId";

    private final JwtService jwt;
    private final UserRepository users;

    public WebSocketAuthInterceptor(JwtService jwt, UserRepository users) {
        this.jwt = jwt;
        this.users = users;
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler handler, Map<String, Object> attributes) {
        String token = null;
        if (request instanceof ServletServerHttpRequest servlet) {
            token = servlet.getServletRequest().getParameter("token");
        }
        if (token == null) {
            String header = request.getHeaders().getFirst("Authorization");
            if (header != null && header.startsWith("Bearer ")) token = header.substring(7);
        }
        try {
            if (token != null) {
                String email = jwt.extractEmail(token);
                if (email != null && jwt.isTokenValid(token, email)) {
                    var user = users.findByEmail(email);
                    if (user.isPresent()) {
                        attributes.put(USER_ID, user.get().getId());
                        return true;
                    }
                }
            }
        } catch (RuntimeException ignored) {
            // token invalide : refusé ci-dessous
        }
        response.setStatusCode(HttpStatus.UNAUTHORIZED);
        return false;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                               WebSocketHandler handler, Exception exception) { }
}
