package com.tripplanner.itinerary.dto;

import com.tripplanner.common.enums.ActivityCategory;
import com.tripplanner.itinerary.entity.Activity;
import com.tripplanner.itinerary.entity.ItineraryDay;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/** DTO du module Itinéraire (journées, activités, réorganisation, carte). */
public final class ItineraryDtos {

    private ItineraryDtos() { }

    // ------------------------------------------------------------------ Requêtes

    /** Création / modification d'une activité. {@code dayId} ou {@code dayNumber} désigne la journée. */
    public record ActivityRequest(
            Long dayId,
            @Positive Integer dayNumber,
            @NotBlank @Size(max = 200) String name,
            @Size(max = 5000) String description,
            @Size(max = 255) String locationName,
            @Size(max = 500) String address,
            @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,
            @DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,
            LocalTime startTime,
            @PositiveOrZero @Max(1440) Integer durationMinutes,
            @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal estimatedCost,
            ActivityCategory category,
            @PositiveOrZero Integer position,
            @Size(max = 5000) String notes,
            @Size(max = 1000) String photoUrl) { }

    public record DayRequest(
            @Positive Integer dayNumber,
            LocalDate date,
            @Size(max = 200) String title,
            @Size(max = 5000) String notes) { }

    /** Nouvel ordre : chaque activité reçoit sa journée et sa position. */
    public record ReorderRequest(@NotEmpty List<@Valid ReorderItem> items) { }

    public record ReorderItem(@NotNull Long activityId, @NotNull Long dayId, @NotNull @PositiveOrZero Integer position) { }

    /** Import d'un itinéraire complet (utilisé par le module IA après confirmation). */
    public record ItineraryImport(@NotEmpty List<@Valid DayImport> days) { }

    public record DayImport(@NotNull @Positive Integer dayNumber, String title,
                            List<@Valid ActivityRequest> activities) { }

    // ------------------------------------------------------------------ Réponses

    public record ActivityResponse(
            Long id, Long tripId, Long dayId, Integer dayNumber,
            String name, String description, String locationName, String address,
            Double latitude, Double longitude,
            LocalTime startTime, LocalTime endTime, Integer durationMinutes,
            BigDecimal estimatedCost, ActivityCategory category, Integer position,
            String notes, String photoUrl, Activity.Status status, boolean aiGenerated,
            Long createdBy, Long updatedBy, Instant updatedAt) {

        public static ActivityResponse from(Activity a) {
            ItineraryDay day = a.getDay();
            return new ActivityResponse(
                    a.getId(), a.getTripId(), day.getId(), day.getDayNumber(),
                    a.getName(), a.getDescription(), a.getLocationName(), a.getAddress(),
                    a.getLatitude(), a.getLongitude(),
                    a.getStartTime(), a.getEndTime(), a.getDurationMinutes(),
                    a.getEstimatedCost(), a.getCategory(), a.getPosition(),
                    a.getNotes(), a.getPhotoUrl(), a.getStatus(), a.isAiGenerated(),
                    a.getCreatedBy(), a.getUpdatedBy(), a.getUpdatedAt());
        }
    }

    public record DayResponse(
            Long id, Long tripId, Integer dayNumber, LocalDate date, String title, String notes,
            BigDecimal estimatedCost, List<ActivityResponse> activities) {

        public static DayResponse from(ItineraryDay d) {
            List<ActivityResponse> activities = d.getActivities().stream().map(ActivityResponse::from).toList();
            BigDecimal cost = d.getActivities().stream()
                    .filter(a -> a.getStatus() == Activity.Status.CONFIRMED && a.getEstimatedCost() != null)
                    .map(Activity::getEstimatedCost)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            return new DayResponse(d.getId(), d.getTripId(), d.getDayNumber(), d.getDate(),
                    d.getTitle(), d.getNotes(), cost, activities);
        }
    }

    public record ItineraryResponse(Long tripId, String title, String destination,
                                    LocalDate startDate, LocalDate endDate,
                                    BigDecimal estimatedCost, List<DayResponse> days) { }

    // ------------------------------------------------------------------ Carte

    public record MapMarker(Long activityId, Long dayId, Integer dayNumber, Integer order,
                            String name, String locationName, String address,
                            double latitude, double longitude,
                            LocalTime startTime, ActivityCategory category, Activity.Status status) { }

    /** Déplacement entre deux activités consécutives d'une même journée. */
    public record MapSegment(Long fromActivityId, Long toActivityId, double distanceKm) { }

    public record MapDay(Long dayId, Integer dayNumber, LocalDate date,
                         List<MapMarker> markers, List<MapSegment> segments, double distanceKm) { }

    public record MapResponse(Long tripId, String destination,
                              Double centerLatitude, Double centerLongitude,
                              int markerCount, int activitiesWithoutLocation,
                              double totalDistanceKm, List<MapDay> days) { }
}
