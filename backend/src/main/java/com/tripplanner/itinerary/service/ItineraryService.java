package com.tripplanner.itinerary.service;

import com.tripplanner.common.exception.ConflictException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.itinerary.dto.ItineraryDtos.*;
import com.tripplanner.itinerary.entity.Activity;
import com.tripplanner.itinerary.entity.ItineraryDay;
import com.tripplanner.itinerary.repository.ActivityRepository;
import com.tripplanner.itinerary.repository.ItineraryDayRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tripplanner.common.enums.NotificationType;
import com.tripplanner.websocket.TripEventPublisher;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Programme jour par jour d'un voyage : journées, consultation de l'itinéraire,
 * données géographiques pour la carte et import d'un itinéraire généré par l'IA.
 */
@Service
public class ItineraryService {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private final ItineraryDayRepository dayRepository;
    private final ActivityRepository activityRepository;
    private final ActivityService activityService;
    private final TripAccessService tripAccess;
    private final TripEventPublisher events;

    public ItineraryService(ItineraryDayRepository dayRepository,
                            ActivityRepository activityRepository,
                            ActivityService activityService,
                            TripAccessService tripAccess,
                            TripEventPublisher events) {
        this.events = events;
        this.dayRepository = dayRepository;
        this.activityRepository = activityRepository;
        this.activityService = activityService;
        this.tripAccess = tripAccess;
    }

    // ------------------------------------------------------------------ Consultation

    @Transactional(readOnly = true)
    public ItineraryResponse getItinerary(Long tripId) {
        tripAccess.requireMember(tripId);
        TripAccessService.TripInfo trip = tripAccess.getTrip(tripId);
        List<DayResponse> days = dayRepository.findWithActivitiesByTripIdOrderByDayNumberAsc(tripId)
                .stream().map(DayResponse::from).toList();
        BigDecimal total = days.stream().map(DayResponse::estimatedCost).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new ItineraryResponse(tripId, trip.title(), trip.destination(),
                trip.startDate(), trip.endDate(), total, days);
    }

    // ------------------------------------------------------------------ Journées

    @Transactional
    public DayResponse createDay(Long tripId, DayRequest request) {
        tripAccess.requireEditor(tripId);
        int dayNumber = request.dayNumber() != null
                ? request.dayNumber()
                : dayRepository.findMaxDayNumber(tripId) + 1;
        if (dayRepository.findByTripIdAndDayNumber(tripId, dayNumber).isPresent()) {
            throw new ConflictException("La journée " + dayNumber + " existe déjà");
        }
        ItineraryDay day = new ItineraryDay(tripId, dayNumber,
                request.date() != null ? request.date() : activityService.defaultDate(tripId, dayNumber));
        day.setTitle(request.title());
        day.setNotes(request.notes());
        return DayResponse.from(dayRepository.save(day));
    }

    /** Titre, date et notes personnelles d'une journée. */
    @Transactional
    public DayResponse updateDay(Long dayId, DayRequest request) {
        ItineraryDay day = findDay(dayId);
        tripAccess.requireEditor(day.getTripId());
        if (request.date() != null) day.setDate(request.date());
        day.setTitle(request.title());
        day.setNotes(request.notes());
        return DayResponse.from(day);
    }

    /** Supprime une journée (et ses activités) puis renumérote les suivantes. */
    @Transactional
    public void deleteDay(Long dayId) {
        ItineraryDay day = findDay(dayId);
        Long tripId = day.getTripId();
        tripAccess.requireEditor(tripId);
        Integer dayNumber = day.getDayNumber();
        dayRepository.delete(day);
        dayRepository.flush();
        dayRepository.shiftDaysAfter(tripId, dayNumber);
    }

    // ------------------------------------------------------------------ Import IA

    /**
     * Enregistre un itinéraire complet (ex. proposé par l'assistant IA puis confirmé par l'utilisateur).
     *
     * @param replace  true : remplace le programme existant ; false : ajoute aux journées existantes
     * @param status   CONFIRMED pour un programme validé, SUGGESTED pour des suggestions à accepter une à une
     */
    @Transactional
    public ItineraryResponse importItinerary(Long tripId, ItineraryImport request,
                                             boolean replace, Activity.Status status) {
        TripAccessService.Access access = tripAccess.requireEditor(tripId);
        if (replace) {
            dayRepository.deleteByTripId(tripId);
            dayRepository.flush();
        }
        for (DayImport dayImport : request.days()) {
            ItineraryDay day = activityService.getOrCreateDay(tripId, dayImport.dayNumber());
            if (dayImport.title() != null) day.setTitle(dayImport.title());
            if (dayImport.activities() == null) continue;
            int position = activityRepository.findMaxPosition(day.getId()) + 1;
            for (ActivityRequest activityRequest : dayImport.activities()) {
                Activity activity = activityService.newActivity(day, activityRequest, access.userId());
                activity.setPosition(position++);
                activity.setStatus(status);
                activity.setAiGenerated(true);
            }
        }
        dayRepository.flush();
        events.publish("ITINERARY_IMPORTED", tripId, "a mis à jour l'itinéraire", "ITINERARY", tripId,
                NotificationType.ITINERARY_UPDATED);
        return getItinerary(tripId);
    }

    // ------------------------------------------------------------------ Carte

    /** Marqueurs ordonnés par journée et distances (vol d'oiseau) entre activités consécutives. */
    @Transactional(readOnly = true)
    public MapResponse getMapData(Long tripId) {
        tripAccess.requireMember(tripId);
        TripAccessService.TripInfo trip = tripAccess.getTrip(tripId);
        List<Activity> activities = activityRepository.findByTripIdOrderByDayDayNumberAscPositionAscStartTimeAsc(tripId);

        Map<Long, List<Activity>> byDay = new LinkedHashMap<>();
        activities.forEach(a -> byDay.computeIfAbsent(a.getDay().getId(), k -> new ArrayList<>()).add(a));

        List<MapDay> days = new ArrayList<>();
        int withoutLocation = 0;
        double sumLat = 0, sumLng = 0, totalKm = 0;
        int markerCount = 0;

        for (List<Activity> dayActivities : byDay.values()) {
            ItineraryDay day = dayActivities.get(0).getDay();
            List<MapMarker> markers = new ArrayList<>();
            List<MapSegment> segments = new ArrayList<>();
            double dayKm = 0;
            Activity previous = null;
            int order = 1;
            for (Activity a : dayActivities) {
                if (!a.hasCoordinates()) {
                    withoutLocation++;
                    continue;
                }
                markers.add(new MapMarker(a.getId(), day.getId(), day.getDayNumber(), order++,
                        a.getName(), a.getLocationName(), a.getAddress(),
                        a.getLatitude(), a.getLongitude(), a.getStartTime(), a.getCategory(), a.getStatus()));
                sumLat += a.getLatitude();
                sumLng += a.getLongitude();
                markerCount++;
                if (previous != null) {
                    double km = round(haversineKm(previous.getLatitude(), previous.getLongitude(),
                            a.getLatitude(), a.getLongitude()));
                    segments.add(new MapSegment(previous.getId(), a.getId(), km));
                    dayKm += km;
                }
                previous = a;
            }
            totalKm += dayKm;
            days.add(new MapDay(day.getId(), day.getDayNumber(), day.getDate(), markers, segments, round(dayKm)));
        }

        Double centerLat = markerCount > 0 ? sumLat / markerCount : null;
        Double centerLng = markerCount > 0 ? sumLng / markerCount : null;
        return new MapResponse(tripId, trip.destination(), centerLat, centerLng,
                markerCount, withoutLocation, round(totalKm), days);
    }

    static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    // ------------------------------------------------------------------ Utilitaires

    private ItineraryDay findDay(Long dayId) {
        return dayRepository.findById(dayId)
                .orElseThrow(() -> new ResourceNotFoundException("Journée introuvable : " + dayId));
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
