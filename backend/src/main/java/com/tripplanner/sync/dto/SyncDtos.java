package com.tripplanner.sync.dto;

import com.fasterxml.jackson.databind.JsonNode;
import com.tripplanner.expense.dto.ExpenseDtos.BudgetResponse;
import com.tripplanner.expense.dto.ExpenseDtos.ExpenseResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryResponse;
import com.tripplanner.trip.dto.TripDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class SyncDtos {
    private SyncDtos() { }

    public enum Entity { ACTIVITY, EXPENSE }

    public enum Op { CREATE, UPDATE, DELETE }

    public enum Status { APPLIED, CONFLICT, FAILED, DUPLICATE }

    /**
     * Modification faite hors ligne.
     * @param clientId      identifiant unique généré par le mobile (idempotence)
     * @param baseUpdatedAt date de dernière mise à jour connue de l'objet côté client (détection de conflit)
     * @param force         true : l'utilisateur choisit d'écraser la version du serveur
     * @param payload       ActivityRequest ou ExpenseRequest selon {@code entity}
     */
    public record SyncChange(@NotBlank @Size(max = 64) String clientId, @NotNull Entity entity, @NotNull Op op,
                             Long tripId, Long entityId, Instant baseUpdatedAt, boolean force, JsonNode payload) { }

    public record PushRequest(@NotEmpty @Size(max = 200) List<@Valid SyncChange> changes) { }

    /** serverState : état actuel de l'objet côté serveur en cas de CONFLICT. */
    public record SyncResult(String clientId, Status status, Long entityId, String message, Object serverState) { }

    public record TripSnapshot(TripDto trip, ItineraryResponse itinerary, List<ExpenseResponse> expenses,
                               BudgetResponse budget) { }

    public record Snapshot(Instant serverTime, List<TripSnapshot> trips) { }
}
