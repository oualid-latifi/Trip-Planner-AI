package com.tripplanner.trip.dto;

import com.tripplanner.common.enums.Currency;
import com.tripplanner.common.enums.TripStatus;
import com.tripplanner.trip.entity.Trip;
import com.tripplanner.user.dto.UserDto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TripDto(
        Long id,
        UserDto owner,
        String title,
        String destination,
        LocalDate departureDate,
        LocalDate returnDate,
        int participantCount,
        BigDecimal budget,
        Currency currency,
        String description,
        TripStatus status
) {
    public static TripDto from(Trip t) {
        return new TripDto(
                t.getId(),
                UserDto.from(t.getOwner()),
                t.getTitle(),
                t.getDestination(),
                t.getDepartureDate(),
                t.getReturnDate(),
                t.getParticipantCount(),
                t.getBudget(),
                t.getCurrency(),
                t.getDescription(),
                t.getStatus()
        );
    }
}
