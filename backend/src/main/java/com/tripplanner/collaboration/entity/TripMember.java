package com.tripplanner.collaboration.entity;

import com.tripplanner.common.entity.BaseEntity;
import com.tripplanner.common.enums.TripRole;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/**
 * Participant d'un voyage avec son role (OWNER, EDITOR, VIEWER).
 * tripId et userId sont des identifiants simples : les relations JPA vers
 * Trip et User seront ajoutees quand ces entites seront implementees.
 */
@Entity
@Table(name = "trip_members",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_trip_members_trip_user",
                columnNames = {"trip_id", "user_id"}))
public class TripMember extends BaseEntity {

    @Column(name = "trip_id", nullable = false)
    private Long tripId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 20)
    private TripRole role;

    protected TripMember() {
        // requis par JPA
    }

    public TripMember(Long tripId, Long userId, TripRole role) {
        this.tripId = tripId;
        this.userId = userId;
        this.role = role;
    }

    public Long getTripId() { return tripId; }
    public Long getUserId() { return userId; }
    public TripRole getRole() { return role; }
    public void setRole(TripRole role) { this.role = role; }
}
