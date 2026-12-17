package com.tripplanner.common.security;

import com.tripplanner.collaboration.entity.TripMember;
import com.tripplanner.collaboration.repository.TripMemberRepository;
import com.tripplanner.common.enums.TripRole;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.trip.entity.Trip;
import com.tripplanner.trip.repository.TripRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;

/** Rôles et permissions sur un voyage : OWNER (organisateur), EDITOR (modifie), VIEWER (consulte). */
@Service
@Transactional(readOnly = true)
public class TripPermissionService {

    private final TripRepository trips;
    private final TripMemberRepository members;

    public TripPermissionService(TripRepository trips, TripMemberRepository members) {
        this.trips = trips;
        this.members = members;
    }

    /** Rôle de l'utilisateur sur le voyage, ou vide s'il n'y participe pas. */
    public Optional<TripRole> roleOf(Long tripId, Long userId) {
        Trip trip = trips.findById(tripId).orElseThrow(() -> new ResourceNotFoundException("Voyage introuvable"));
        if (trip.getOwner().getId().equals(userId)) return Optional.of(TripRole.OWNER);
        return members.findByTripIdAndUserId(tripId, userId).map(TripMember::getRole);
    }

    public boolean isParticipant(Long tripId, Long userId) {
        return trips.existsById(tripId) && roleOf(tripId, userId).isPresent();
    }

    public TripRole requireMember(Long tripId, Long userId) {
        return roleOf(tripId, userId).orElseThrow(() -> new ForbiddenException("Vous ne participez pas à ce voyage"));
    }

    public void requireEditor(Long tripId, Long userId) {
        if (requireMember(tripId, userId) == TripRole.VIEWER) {
            throw new ForbiddenException("Vos permissions ne permettent pas de modifier ce voyage");
        }
    }

    public void requireOwner(Long tripId, Long userId) {
        if (requireMember(tripId, userId) != TripRole.OWNER) {
            throw new ForbiddenException("Seul l'organisateur peut effectuer cette opération");
        }
    }

    /** Organisateur + participants. */
    public List<Long> participantIds(Long tripId) {
        Trip trip = trips.findById(tripId).orElseThrow(() -> new ResourceNotFoundException("Voyage introuvable"));
        LinkedHashSet<Long> ids = new LinkedHashSet<>();
        ids.add(trip.getOwner().getId());
        members.findByTripId(tripId).forEach(m -> ids.add(m.getUserId()));
        return List.copyOf(ids);
    }
}
