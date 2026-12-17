package com.tripplanner.trip.repository;

import com.tripplanner.common.enums.TripStatus;
import com.tripplanner.trip.entity.Trip;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface TripRepository extends JpaRepository<Trip, Long> {
    List<Trip> findByOwnerIdOrderByDepartureDateDesc(Long ownerId);
    List<Trip> findByOwnerIdAndStatusOrderByDepartureDateDesc(Long ownerId, TripStatus status);

    /** Voyages organisés par l'utilisateur ou partagés avec lui (trip_members). */
    @Query("""
            select t from Trip t
            where t.owner.id = :userId
               or t.id in (select m.tripId from TripMember m where m.userId = :userId)
            order by t.departureDate desc""")
    List<Trip> findAccessibleByUserId(@Param("userId") Long userId);
}
