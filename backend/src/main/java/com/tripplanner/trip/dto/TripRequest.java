package com.tripplanner.trip.dto;

import com.tripplanner.common.enums.Currency;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

public record TripRequest(
        @NotBlank @Size(max = 255) String title,
        @NotBlank @Size(max = 255) String destination,
        @NotNull LocalDate departureDate,
        @NotNull LocalDate returnDate,
        @Min(1) int participantCount,
        @DecimalMin("0.0") BigDecimal budget,
        Currency currency,
        String description
) {}
