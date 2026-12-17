package com.tripplanner.collaboration.dto;

import com.tripplanner.common.enums.InvitationStatus;
import com.tripplanner.common.enums.TripRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class CollabDtos {
    private CollabDtos() { }

    /** email absent → invitation par code de partage. Rôle EDITOR ou VIEWER (VIEWER par défaut). */
    public record InviteRequest(@Email @Size(max = 255) String email, TripRole role) { }

    public record JoinRequest(@NotBlank @Size(max = 16) String code) { }

    public record RoleRequest(@NotNull TripRole role) { }

    public record InvitationDto(Long id, Long tripId, String tripTitle, String invitedByName, String email,
                                String code, TripRole role, InvitationStatus status, Instant expiresAt) { }

    public record MemberDto(Long userId, String name, String email, TripRole role) { }
}
