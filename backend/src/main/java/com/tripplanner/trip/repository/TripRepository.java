package com.tripplanner.trip.repository;

import com.tripplanner.common.enums.TripStatus;
import com.tripplanner.trip.entity.Trip;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TripRepository extends JpaRepository<Trip, Long> {
    List<Trip> findByOwnerIdOrderByDepartureDateDesc(Long ownerId);
    List<Trip> findByOwnerIdAndStatusOrderByDepartureDateDesc(Long ownerId, TripStatus status);
}
