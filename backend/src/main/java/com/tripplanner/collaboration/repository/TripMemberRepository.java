package com.tripplanner.collaboration.repository;

import com.tripplanner.collaboration.entity.TripMember;
import com.tripplanner.common.enums.TripRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TripMemberRepository extends JpaRepository<TripMember, Long> {

    List<TripMember> findByTripId(Long tripId);

    List<TripMember> findByUserId(Long userId);

    Optional<TripMember> findByTripIdAndUserId(Long tripId, Long userId);

    boolean existsByTripIdAndUserId(Long tripId, Long userId);

    long countByTripIdAndRole(Long tripId, TripRole role);

    void deleteByTripIdAndUserId(Long tripId, Long userId);
}
