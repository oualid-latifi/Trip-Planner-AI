package com.tripplanner.notification.controller;

import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.notification.service.NotificationService;
import com.tripplanner.notification.service.NotificationService.NotificationDto;
import com.tripplanner.user.repository.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    public record DeviceRequest(@NotBlank @Size(max = 512) String token, @Size(max = 20) String platform) { }

    private final NotificationService service;
    private final UserRepository users;

    public NotificationController(NotificationService service, UserRepository users) {
        this.service = service;
        this.users = users;
    }

    private Long me(Authentication auth) {
        return users.findByEmail(auth.getName()).orElseThrow().getId();
    }

    @GetMapping
    public ApiResponse<List<NotificationDto>> list(Authentication auth, @RequestParam(defaultValue = "50") int limit) {
        return ApiResponse.ok(service.list(me(auth), limit));
    }

    @GetMapping("/unread-count")
    public ApiResponse<Map<String, Long>> unread(Authentication auth) {
        return ApiResponse.ok(Map.of("count", service.unreadCount(me(auth))));
    }

    @PostMapping("/{id}/read")
    public ApiResponse<Void> read(Authentication auth, @PathVariable Long id) {
        service.markRead(me(auth), id);
        return ApiResponse.ok(null);
    }

    @PostMapping("/read-all")
    public ApiResponse<Map<String, Integer>> readAll(Authentication auth) {
        return ApiResponse.ok(Map.of("updated", service.markAllRead(me(auth))));
    }

    /** Enregistre le jeton FCM de l'appareil courant. */
    @PostMapping("/devices")
    public ApiResponse<Void> register(Authentication auth, @Valid @RequestBody DeviceRequest req) {
        service.registerDevice(me(auth), req.token(), req.platform());
        return ApiResponse.ok(null);
    }

    @DeleteMapping("/devices")
    public ApiResponse<Void> unregister(@RequestParam String token) {
        service.unregisterDevice(token);
        return ApiResponse.ok(null);
    }
}
