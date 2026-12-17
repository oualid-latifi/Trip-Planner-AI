package com.tripplanner.itinerary.service;

import com.tripplanner.common.enums.ActivityCategory;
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
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * CRUD des activités : ajout, modification, suppression, réorganisation,
 * notes personnelles et acceptation / refus des suggestions de l'IA.
 */
@Service
public class ActivityService {

    private final ActivityRepository activityRepository;
    private final ItineraryDayRepository dayRepository;
    private final TripAccessService tripAccess;
    private final TripEventPublisher events;

    public ActivityService(ActivityRepository activityRepository,
                           ItineraryDayRepository dayRepository,
                           TripAccessService tripAccess,
                           TripEventPublisher events) {
        this.events = events;
        this.activityRepository = activityRepository;
        this.dayRepository = dayRepository;
        this.tripAccess = tripAccess;
    }

    @Transactional(readOnly = true)
    public ActivityResponse get(Long activityId) {
        Activity activity = findActivity(activityId);
        tripAccess.requireMember(activity.getTripId());
        return ActivityResponse.from(activity);
    }

    @Transactional
    public ActivityResponse create(Long tripId, ActivityRequest request) {
        TripAccessService.Access access = tripAccess.requireEditor(tripId);
        ItineraryDay day = resolveDay(tripId, request);
        checkDuplicate(day, request, null);

        // Calculée avant le rattachement, sinon l'auto-flush compterait la nouvelle activité
        int position = request.position() != null
                ? request.position()
                : (day.getId() != null ? activityRepository.findMaxPosition(day.getId()) + 1 : 0);
        Activity activity = newActivity(day, request, access.userId());
        activity.setPosition(position);
        ActivityResponse response = ActivityResponse.from(activityRepository.save(activity));
        events.publish("ACTIVITY_CREATED", tripId, "a ajouté l'activité « " + response.name() + " »",
                "ACTIVITY", response.id(), NotificationType.ITINERARY_UPDATED);
        return response;
    }

    @Transactional
    public ActivityResponse update(Long activityId, ActivityRequest request) {
        Activity activity = findActivity(activityId);
        TripAccessService.Access access = tripAccess.requireEditor(activity.getTripId());

        ItineraryDay targetDay = (request.dayId() != null || request.dayNumber() != null)
                ? resolveDay(activity.getTripId(), request)
                : activity.getDay();
        checkDuplicate(targetDay, request, activityId);

        if (!targetDay.getId().equals(activity.getDay().getId())) {
            int position = activityRepository.findMaxPosition(targetDay.getId()) + 1;
            activity.getDay().removeActivity(activity);
            targetDay.addActivity(activity);
            activity.setPosition(position);
        }
        apply(activity, request);
        if (request.position() != null) activity.setPosition(request.position());
        activity.setUpdatedBy(access.userId());
        ActivityResponse response = ActivityResponse.from(activityRepository.saveAndFlush(activity));
        events.publish("ACTIVITY_UPDATED", response.tripId(), "a modifié l'activité « " + response.name() + " »",
                "ACTIVITY", response.id(), NotificationType.ITINERARY_UPDATED);
        return response;
    }

    @Transactional
    public void delete(Long activityId) {
        Activity activity = findActivity(activityId);
        tripAccess.requireEditor(activity.getTripId());
        String name = activity.getName();
        Long tripId = activity.getTripId();
        activity.getDay().removeActivity(activity);
        activityRepository.delete(activity);
        events.publish("ACTIVITY_DELETED", tripId, "a supprimé l'activité « " + name + " »",
                "ACTIVITY", activityId, NotificationType.ITINERARY_UPDATED);
    }

    /** Réorganise les activités (glisser-déposer, y compris d'une journée à l'autre). */
    @Transactional
    public List<ActivityResponse> reorder(Long tripId, ReorderRequest request) {
        TripAccessService.Access access = tripAccess.requireEditor(tripId);
        List<Long> ids = request.items().stream().map(ReorderItem::activityId).toList();
        Map<Long, Activity> activities = activityRepository.findByTripIdAndIdIn(tripId, ids).stream()
                .collect(Collectors.toMap(Activity::getId, Function.identity()));
        Map<Long, ItineraryDay> days = dayRepository.findByTripIdOrderByDayNumberAsc(tripId).stream()
                .collect(Collectors.toMap(ItineraryDay::getId, Function.identity()));

        for (ReorderItem item : request.items()) {
            Activity activity = activities.get(item.activityId());
            if (activity == null) {
                throw new ResourceNotFoundException("Activité introuvable dans ce voyage : " + item.activityId());
            }
            ItineraryDay day = days.get(item.dayId());
            if (day == null) {
                throw new ResourceNotFoundException("Journée introuvable dans ce voyage : " + item.dayId());
            }
            if (!day.getId().equals(activity.getDay().getId())) {
                activity.getDay().removeActivity(activity);
                day.addActivity(activity);
            }
            activity.setPosition(item.position());
            activity.setUpdatedBy(access.userId());
        }
        activityRepository.flush();
        return activityRepository.findByTripIdOrderByDayDayNumberAscPositionAscStartTimeAsc(tripId)
                .stream().map(ActivityResponse::from).toList();
    }

    /** Associe une photo à l'activité (remplace l'ancienne). Réservé aux éditeurs. */
    @Transactional
    public ActivityResponse setPhoto(Long activityId, String photoUrl, PhotoStorageService storage) {
        Activity activity = findActivity(activityId);
        TripAccessService.Access access = tripAccess.requireEditor(activity.getTripId());
        String previous = activity.getPhotoUrl();
        activity.setPhotoUrl(photoUrl);
        activity.setUpdatedBy(access.userId());
        ActivityResponse response = ActivityResponse.from(activityRepository.saveAndFlush(activity));
        if (previous != null && !previous.equals(photoUrl)) storage.delete(previous);
        return response;
    }

    /** Accepte une suggestion de l'IA : l'activité rejoint le programme. */
    @Transactional
    public ActivityResponse acceptSuggestion(Long activityId) {
        Activity activity = findActivity(activityId);
        TripAccessService.Access access = tripAccess.requireEditor(activity.getTripId());
        activity.setStatus(Activity.Status.CONFIRMED);
        activity.setUpdatedBy(access.userId());
        events.publish("ACTIVITY_ACCEPTED", activity.getTripId(), "a accepté la suggestion « " + activity.getName() + " »",
                "ACTIVITY", activity.getId(), NotificationType.ITINERARY_UPDATED);
        return ActivityResponse.from(activity);
    }

    /** Refuse une suggestion de l'IA : elle est supprimée. */
    @Transactional
    public void rejectSuggestion(Long activityId) {
        Activity activity = findActivity(activityId);
        tripAccess.requireEditor(activity.getTripId());
        if (activity.getStatus() != Activity.Status.SUGGESTED) {
            throw new ConflictException("Seule une suggestion en attente peut être refusée");
        }
        activity.getDay().removeActivity(activity);
        activityRepository.delete(activity);
    }

    // ------------------------------------------------------------------ Journées

    /** Retourne la journée {@code dayNumber} du voyage, en la créant si besoin. */
    @Transactional
    public ItineraryDay getOrCreateDay(Long tripId, int dayNumber) {
        return dayRepository.findByTripIdAndDayNumber(tripId, dayNumber)
                .orElseGet(() -> dayRepository.save(new ItineraryDay(tripId, dayNumber, defaultDate(tripId, dayNumber))));
    }

    /** Date de la journée déduite de la date de départ du voyage. */
    public LocalDate defaultDate(Long tripId, int dayNumber) {
        LocalDate start = tripAccess.getTrip(tripId).startDate();
        return start != null ? start.plusDays(dayNumber - 1L) : null;
    }

    // ------------------------------------------------------------------ Interne

    /** Construit une activité rattachée à la journée (persistée par cascade). */
    Activity newActivity(ItineraryDay day, ActivityRequest request, Long userId) {
        Activity activity = new Activity();
        day.addActivity(activity);
        apply(activity, request);
        activity.setCreatedBy(userId);
        activity.setUpdatedBy(userId);
        return activity;
    }

    private void apply(Activity activity, ActivityRequest request) {
        activity.setName(request.name().trim());
        activity.setDescription(request.description());
        activity.setLocationName(request.locationName());
        activity.setAddress(request.address());
        if ((request.latitude() == null) != (request.longitude() == null)) {
            throw new IllegalArgumentException("Latitude et longitude doivent être renseignées ensemble");
        }
        activity.setLatitude(request.latitude());
        activity.setLongitude(request.longitude());
        activity.setStartTime(request.startTime());
        activity.setDurationMinutes(request.durationMinutes());
        activity.setEstimatedCost(request.estimatedCost());
        activity.setCategory(request.category() != null ? request.category() : ActivityCategory.OTHER);
        activity.setNotes(request.notes());
        activity.setPhotoUrl(request.photoUrl());
    }

    private ItineraryDay resolveDay(Long tripId, ActivityRequest request) {
        if (request.dayId() != null) {
            ItineraryDay day = dayRepository.findById(request.dayId())
                    .orElseThrow(() -> new ResourceNotFoundException("Journée introuvable : " + request.dayId()));
            if (!day.getTripId().equals(tripId)) {
                throw new ResourceNotFoundException("Journée introuvable dans ce voyage : " + request.dayId());
            }
            return day;
        }
        if (request.dayNumber() != null) {
            return getOrCreateDay(tripId, request.dayNumber());
        }
        throw new IllegalArgumentException("dayId ou dayNumber est obligatoire");
    }

    private void checkDuplicate(ItineraryDay day, ActivityRequest request, Long excludeId) {
        boolean duplicate = day.getId() != null
                && activityRepository.findByDayIdAndNameIgnoreCase(day.getId(), request.name().trim()).stream()
                        .anyMatch(a -> !a.getId().equals(excludeId)
                                && Objects.equals(a.getStartTime(), request.startTime()));
        if (duplicate) {
            throw new ConflictException("Une activité « " + request.name().trim()
                    + " » existe déjà à cette heure pour la journée " + day.getDayNumber());
        }
    }

    private Activity findActivity(Long activityId) {
        return activityRepository.findWithDayById(activityId)
                .orElseThrow(() -> new ResourceNotFoundException("Activité introuvable : " + activityId));
    }
}
