package com.tripplanner.config;

import com.tripplanner.websocket.TripWebSocketHandler;
import com.tripplanner.websocket.WebSocketAuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final TripWebSocketHandler handler;
    private final WebSocketAuthInterceptor interceptor;

    public WebSocketConfig(TripWebSocketHandler handler, WebSocketAuthInterceptor interceptor) {
        this.handler = handler;
        this.interceptor = interceptor;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws/trips")
                .addInterceptors(interceptor)
                .setAllowedOriginPatterns("*");
    }
}
