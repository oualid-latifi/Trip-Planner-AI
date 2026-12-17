package com.tripplanner.collaboration.repository;

import com.tripplanner.collaboration.entity.Invitation;
import com.tripplanner.common.enums.InvitationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InvitationRepository extends JpaRepository<Invitation, Long> {
    Optional<Invitation> findByCode(String code);
    List<Invitation> findByTripIdOrderByIdDesc(Long tripId);
    List<Invitation> findByEmailIgnoreCaseAndStatus(String email, InvitationStatus status);
    boolean existsByTripIdAndEmailIgnoreCaseAndStatus(Long tripId, String email, InvitationStatus status);
}
