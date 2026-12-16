package com.tripplanner.itinerary.repository;

import com.tripplanner.itinerary.entity.ItineraryDay;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ItineraryDayRepository extends JpaRepository<ItineraryDay, Long> {

    List<ItineraryDay> findByTripIdOrderByDayNumberAsc(Long tripId);

    @EntityGraph(attributePaths = "activities")
    List<ItineraryDay> findWithActivitiesByTripIdOrderByDayNumberAsc(Long tripId);

    Optional<ItineraryDay> findByTripIdAndDayNumber(Long tripId, Integer dayNumber);

    @Query("select coalesce(max(d.dayNumber), 0) from ItineraryDay d where d.tripId = :tripId")
    int findMaxDayNumber(@Param("tripId") Long tripId);

    /**
     * Renumérote les journées suivantes après une suppression et avance leur date d'un jour
     * (contrainte unique DEFERRABLE : vérifiée en fin de requête).
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query(value = "update itinerary_days set day_number = day_number - 1, day_date = day_date - 1, "
                 + "updated_at = now(), version = version + 1 "
                 + "where trip_id = :tripId and day_number > :dayNumber", nativeQuery = true)
    int shiftDaysAfter(@Param("tripId") Long tripId, @Param("dayNumber") Integer dayNumber);

    void deleteByTripId(Long tripId);
}
