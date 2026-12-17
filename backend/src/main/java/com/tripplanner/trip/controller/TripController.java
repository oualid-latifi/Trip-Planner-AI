package com.tripplanner.trip.controller;

import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.trip.dto.TripDto;
import com.tripplanner.trip.dto.TripRequest;
import com.tripplanner.trip.service.TripService;
import com.tripplanner.user.repository.UserRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/trips")
public class TripController {

    private final TripService tripService;
    private final UserRepository userRepository;

    public TripController(TripService tripService, UserRepository userRepository) {
        this.tripService    = tripService;
        this.userRepository = userRepository;
    }

    private Long resolveUserId(UserDetails principal) {
        return userRepository.findByEmail(principal.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable"))
                .getId();
    }

    /** GET /api/trips */
    @GetMapping
    public ResponseEntity<ApiResponse<List<TripDto>>> list(@AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(tripService.getMyTrips(resolveUserId(principal))));
    }

    /** GET /api/trips/{id} */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<TripDto>> get(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(tripService.getTrip(id, resolveUserId(principal))));
    }

    /** POST /api/trips */
    @PostMapping
    public ResponseEntity<ApiResponse<TripDto>> create(
            @Valid @RequestBody TripRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(tripService.createTrip(request, resolveUserId(principal))));
    }

    /** PUT /api/trips/{id} */
    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<TripDto>> update(
            @PathVariable Long id,
            @Valid @RequestBody TripRequest request,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(tripService.updateTrip(id, request, resolveUserId(principal))));
    }

    /** DELETE /api/trips/{id} */
    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        tripService.deleteTrip(id, resolveUserId(principal));
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    /** PATCH /api/trips/{id}/archive */
    @PatchMapping("/{id}/archive")
    public ResponseEntity<ApiResponse<TripDto>> archive(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(tripService.archiveTrip(id, resolveUserId(principal))));
    }
}
