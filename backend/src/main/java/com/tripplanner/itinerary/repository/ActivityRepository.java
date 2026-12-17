package com.tripplanner.itinerary.repository;

import com.tripplanner.itinerary.entity.Activity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface ActivityRepository extends JpaRepository<Activity, Long> {

    @EntityGraph(attributePaths = "day")
    Optional<Activity> findWithDayById(Long id);

    @EntityGraph(attributePaths = "day")
    List<Activity> findByTripIdOrderByDayDayNumberAscPositionAscStartTimeAsc(Long tripId);

    List<Activity> findByTripIdAndIdIn(Long tripId, List<Long> ids);

    @Query("select coalesce(max(a.position), -1) from Activity a where a.day.id = :dayId")
    int findMaxPosition(@Param("dayId") Long dayId);

    /** Candidats aux doublons (même nom dans la journée) ; l'heure est comparée côté service. */
    List<Activity> findByDayIdAndNameIgnoreCase(Long dayId, String name);

    /** Coût estimé du programme confirmé (comparaison prévisionnel / réel). */
    @Query("select coalesce(sum(a.estimatedCost), 0) from Activity a "
         + "where a.tripId = :tripId and a.status = com.tripplanner.itinerary.entity.Activity.Status.CONFIRMED")
    BigDecimal sumConfirmedEstimatedCost(@Param("tripId") Long tripId);
}
