package com.tripplanner.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.config.RateLimitConfig.AiRateLimiter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Applique la limite de requêtes aux appels qui sollicitent Gemini (POST /api/ai/**). */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final AiRateLimiter limiter;
    private final ObjectMapper mapper = new ObjectMapper();

    public RateLimitFilter(AiRateLimiter limiter) {
        this.limiter = limiter;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        boolean callsGemini = path.startsWith("/api/ai/")
                && !path.contains("/confirm") && !path.contains("/dismiss");
        return !"POST".equals(request.getMethod()) || !callsGemini;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String key = auth != null && auth.isAuthenticated() ? auth.getName() : request.getRemoteAddr();
        if (!limiter.tryAcquire(key)) {
            response.setStatus(429);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.setHeader("Retry-After", "60");
            mapper.writeValue(response.getWriter(),
                    ApiResponse.error("Trop de requêtes vers l'assistant IA, réessayez dans une minute"));
            return;
        }
        chain.doFilter(request, response);
    }
}
