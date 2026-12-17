package com.tripplanner.collaboration.entity;

import com.tripplanner.common.entity.BaseEntity;
import com.tripplanner.common.enums.InvitationStatus;
import com.tripplanner.common.enums.TripRole;
import jakarta.persistence.*;

import java.time.Instant;

/**
 * Invitation à un voyage. Avec un email : réservée à ce destinataire.
 * Sans email : « code de partage » utilisable par plusieurs personnes jusqu'à expiration.
 */
@Entity
@Table(name = "invitations")
public class Invitation extends BaseEntity {

    @Column(name = "trip_id", nullable = false)
    private Long tripId;

    @Column(name = "invited_by", nullable = false)
    private Long invitedBy;

    @Column(length = 255)
    private String email;

    @Column(nullable = false, length = 16, unique = true)
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TripRole role = TripRole.VIEWER;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InvitationStatus status = InvitationStatus.PENDING;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "responded_at")
    private Instant respondedAt;

    protected Invitation() { }

    public Invitation(Long tripId, Long invitedBy, String email, String code, TripRole role, Instant expiresAt) {
        this.tripId = tripId;
        this.invitedBy = invitedBy;
        this.email = email;
        this.code = code;
        this.role = role;
        this.expiresAt = expiresAt;
    }

    public Long getTripId() { return tripId; }
    public Long getInvitedBy() { return invitedBy; }
    public String getEmail() { return email; }
    public String getCode() { return code; }
    public TripRole getRole() { return role; }
    public InvitationStatus getStatus() { return status; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getRespondedAt() { return respondedAt; }

    public boolean isExpired(Instant now) { return !expiresAt.isAfter(now); }
    public boolean isOpen(Instant now) { return status == InvitationStatus.PENDING && !isExpired(now); }
    public boolean isShareCode() { return email == null; }

    public void markAccepted(Instant now) { status = InvitationStatus.ACCEPTED; respondedAt = now; }
    public void markDeclined(Instant now) { status = InvitationStatus.DECLINED; respondedAt = now; }
    public void markExpired() { status = InvitationStatus.EXPIRED; }
}
