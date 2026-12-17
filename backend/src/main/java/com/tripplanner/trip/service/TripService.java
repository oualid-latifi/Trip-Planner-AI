package com.tripplanner.trip.service;

import com.tripplanner.common.enums.TripStatus;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.enums.NotificationType;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.common.security.TripPermissionService;
import com.tripplanner.websocket.TripEventPublisher;
import com.tripplanner.trip.dto.TripDto;
import com.tripplanner.trip.dto.TripRequest;
import com.tripplanner.trip.entity.Trip;
import com.tripplanner.trip.repository.TripRepository;
import com.tripplanner.user.entity.User;
import com.tripplanner.user.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class TripService {

    private final TripRepository tripRepository;
    private final UserRepository userRepository;
    private final TripPermissionService permissions;
    private final TripEventPublisher events;

    public TripService(TripRepository tripRepository, UserRepository userRepository,
                       TripPermissionService permissions, TripEventPublisher events) {
        this.tripRepository = tripRepository;
        this.userRepository = userRepository;
        this.permissions = permissions;
        this.events = events;
    }

    public List<TripDto> getMyTrips(Long userId) {
        return tripRepository.findAccessibleByUserId(userId)
                .stream().map(TripDto::from).toList();
    }

    public TripDto getTrip(Long tripId, Long userId) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResourceNotFoundException("Voyage introuvable"));
        permissions.requireMember(tripId, userId);   // organisateur ou participant
        return TripDto.from(trip);
    }

    @Transactional
    public TripDto createTrip(TripRequest request, Long userId) {
        User owner = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable"));
        Trip trip = new Trip();
        applyRequest(trip, request);
        trip.setOwner(owner);
        return TripDto.from(tripRepository.save(trip));
    }

    @Transactional
    public TripDto updateTrip(Long tripId, TripRequest request, Long userId) {
        Trip trip = findByIdChecked(tripId, userId);
        applyRequest(trip, request);
        TripDto dto = TripDto.from(tripRepository.save(trip));
        events.publish("TRIP_UPDATED", tripId, "a modifié les informations du voyage", "TRIP", tripId,
                NotificationType.TRIP_UPDATED);
        return dto;
    }

    @Transactional
    public void deleteTrip(Long tripId, Long userId) {
        Trip trip = findByIdChecked(tripId, userId);
        tripRepository.delete(trip);
    }

    @Transactional
    public TripDto archiveTrip(Long tripId, Long userId) {
        Trip trip = findByIdChecked(tripId, userId);
        trip.setStatus(TripStatus.ARCHIVED);
        return TripDto.from(tripRepository.save(trip));
    }

    // ---- helpers ----

    private Trip findByIdChecked(Long tripId, Long userId) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new ResourceNotFoundException("Voyage introuvable"));
        if (!trip.getOwner().getId().equals(userId)) {
            throw new ForbiddenException("Accès refusé à ce voyage");
        }
        return trip;
    }

    private void applyRequest(Trip trip, TripRequest r) {
        trip.setTitle(r.title());
        trip.setDestination(r.destination());
        trip.setDepartureDate(r.departureDate());
        trip.setReturnDate(r.returnDate());
        trip.setParticipantCount(r.participantCount());
        trip.setBudget(r.budget());
        if (r.currency() != null) trip.setCurrency(r.currency());
        trip.setDescription(r.description());
    }
}
