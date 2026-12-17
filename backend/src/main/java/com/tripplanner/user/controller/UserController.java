package com.tripplanner.user.controller;

import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.user.dto.ChangePasswordRequest;
import com.tripplanner.user.dto.UpdateProfileRequest;
import com.tripplanner.user.dto.UserDto;
import com.tripplanner.user.repository.UserRepository;
import com.tripplanner.user.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final UserRepository userRepository;

    public UserController(UserService userService, UserRepository userRepository) {
        this.userService    = userService;
        this.userRepository = userRepository;
    }

    private Long resolveUserId(UserDetails principal) {
        return userRepository.findByEmail(principal.getUsername())
                .orElseThrow(() -> new com.tripplanner.common.exception.ResourceNotFoundException("Utilisateur introuvable"))
                .getId();
    }

    /** GET /api/users/me */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserDto>> getMe(@AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(userService.getProfile(resolveUserId(principal))));
    }

    /** PUT /api/users/me */
    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserDto>> updateMe(
            @AuthenticationPrincipal UserDetails principal,
            @Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(userService.updateProfile(resolveUserId(principal), request)));
    }

    /** PUT /api/users/me/password */
    @PutMapping("/me/password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @AuthenticationPrincipal UserDetails principal,
            @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(resolveUserId(principal), request);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }
}
