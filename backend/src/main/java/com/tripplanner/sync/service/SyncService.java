package com.tripplanner.sync.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.common.exception.ConflictException;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.expense.dto.ExpenseDtos.ExpenseRequest;
import com.tripplanner.expense.dto.ExpenseDtos.ExpenseResponse;
import com.tripplanner.expense.service.BudgetService;
import com.tripplanner.expense.service.ExpenseService;
import com.tripplanner.itinerary.dto.ItineraryDtos.ActivityRequest;
import com.tripplanner.itinerary.dto.ItineraryDtos.ActivityResponse;
import com.tripplanner.itinerary.service.ActivityService;
import com.tripplanner.itinerary.service.ItineraryService;
import com.tripplanner.itinerary.service.TripAccessService;
import com.tripplanner.sync.dto.SyncDtos.*;
import com.tripplanner.trip.dto.TripDto;
import com.tripplanner.trip.service.TripService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Synchronisation hors ligne : le mobile télécharge un instantané (pull) puis envoie ses modifications
 * en attente (push). Chaque modification est idempotente (clientId) et soumise à la détection de conflit.
 */
@Service
public class SyncService {

    private static final Logger log = LoggerFactory.getLogger(SyncService.class);

    private final TripService tripService;
    private final ItineraryService itineraryService;
    private final ExpenseService expenseService;
    private final BudgetService budgetService;
    private final ActivityService activityService;
    private final TripAccessService tripAccess;
    private final JdbcTemplate jdbc;
    private final ObjectMapper mapper;

    public SyncService(TripService tripService, ItineraryService itineraryService, ExpenseService expenseService,
                       BudgetService budgetService, ActivityService activityService, TripAccessService tripAccess,
                       JdbcTemplate jdbc, ObjectMapper mapper) {
        this.tripService = tripService;
        this.itineraryService = itineraryService;
        this.expenseService = expenseService;
        this.budgetService = budgetService;
        this.activityService = activityService;
        this.tripAccess = tripAccess;
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    // ------------------------------------------------------------------ Pull

    public Snapshot pull() {
        Long userId = tripAccess.currentUserId();
        List<TripSnapshot> result = new ArrayList<>();
        for (TripDto trip : tripService.getMyTrips(userId)) {
            try {
                result.add(new TripSnapshot(trip, itineraryService.getItinerary(trip.id()),
                        expenseService.list(trip.id(), null), budgetService.getBudget(trip.id())));
            } catch (RuntimeException e) {
                log.warn("Voyage {} ignoré lors de la synchronisation : {}", trip.id(), e.getMessage());
            }
        }
        return new Snapshot(Instant.now(), result);
    }

    // ------------------------------------------------------------------ Push

    public List<SyncResult> push(PushRequest request) {
        Long userId = tripAccess.currentUserId();
        List<SyncResult> results = new ArrayList<>();
        for (SyncChange change : request.changes()) {
            results.add(applyOne(userId, change));
        }
        return results;
    }

    private SyncResult applyOne(Long userId, SyncChange c) {
        SyncResult previous = previousResult(userId, c.clientId());
        if (previous != null) return previous;
        try {
            Long entityId = switch (c.entity()) {
                case ACTIVITY -> applyActivity(c);
                case EXPENSE -> applyExpense(c);
            };
            jdbc.update("insert into sync_log (client_id, user_id, status, entity_id) values (?, ?, 'APPLIED', ?)",
                    c.clientId(), userId, entityId);
            return new SyncResult(c.clientId(), Status.APPLIED, entityId, null, null);
        } catch (ChangeConflict e) {
            return new SyncResult(c.clientId(), Status.CONFLICT, c.entityId(),
                    "L'élément a été modifié par un autre participant", e.serverState);
        } catch (ResourceNotFoundException e) {
            // supprimé entre-temps : une suppression est déjà satisfaite, une modification est un conflit
            if (c.op() == Op.DELETE) return new SyncResult(c.clientId(), Status.APPLIED, c.entityId(), "Déjà supprimé", null);
            return new SyncResult(c.clientId(), Status.FAILED, c.entityId(), e.getMessage(), null);
        } catch (ForbiddenException | ConflictException | IllegalArgumentException e) {
            return new SyncResult(c.clientId(), Status.FAILED, c.entityId(), e.getMessage(), null);
        } catch (RuntimeException e) {
            log.warn("Échec de synchronisation {} : {}", c.clientId(), e.toString());
            return new SyncResult(c.clientId(), Status.FAILED, c.entityId(), "Erreur lors de l'application de la modification", null);
        }
    }

    private Long applyActivity(SyncChange c) {
        switch (c.op()) {
            case CREATE -> {
                require(c.tripId(), "tripId");
                return activityService.create(c.tripId(), read(c.payload(), ActivityRequest.class)).id();
            }
            case UPDATE -> {
                require(c.entityId(), "entityId");
                ActivityResponse server = activityService.get(c.entityId());
                if (isConflict(server.updatedAt(), c.baseUpdatedAt(), c.force())) throw new ChangeConflict(server);
                return activityService.update(c.entityId(), read(c.payload(), ActivityRequest.class)).id();
            }
            default -> {
                require(c.entityId(), "entityId");
                ActivityResponse server = activityService.get(c.entityId());
                if (isConflict(server.updatedAt(), c.baseUpdatedAt(), c.force())) throw new ChangeConflict(server);
                activityService.delete(c.entityId());
                return c.entityId();
            }
        }
    }

    private Long applyExpense(SyncChange c) {
        switch (c.op()) {
            case CREATE -> {
                require(c.tripId(), "tripId");
                return expenseService.create(c.tripId(), read(c.payload(), ExpenseRequest.class)).id();
            }
            case UPDATE -> {
                require(c.entityId(), "entityId");
                ExpenseResponse server = expenseService.get(c.entityId());
                if (isConflict(server.updatedAt(), c.baseUpdatedAt(), c.force())) throw new ChangeConflict(server);
                return expenseService.update(c.entityId(), read(c.payload(), ExpenseRequest.class)).id();
            }
            default -> {
                require(c.entityId(), "entityId");
                ExpenseResponse server = expenseService.get(c.entityId());
                if (isConflict(server.updatedAt(), c.baseUpdatedAt(), c.force())) throw new ChangeConflict(server);
                expenseService.delete(c.entityId());
                return c.entityId();
            }
        }
    }

    /**
     * Conflit : l'objet a changé sur le serveur depuis la version connue du client
     * (sauf si l'utilisateur a choisi d'écraser). Sans date de référence, on n'invente pas de conflit.
     */
    public static boolean isConflict(Instant serverUpdatedAt, Instant baseUpdatedAt, boolean force) {
        return !force && serverUpdatedAt != null && baseUpdatedAt != null && serverUpdatedAt.isAfter(baseUpdatedAt);
    }

    private SyncResult previousResult(Long userId, String clientId) {
        return jdbc.query("select status, entity_id, message from sync_log where client_id = ? and user_id = ?",
                (rs, i) -> new SyncResult(clientId, Status.DUPLICATE, (Long) rs.getObject("entity_id"),
                        "Modification déjà synchronisée", null), clientId, userId)
                .stream().findFirst().orElse(null);
    }

    private <T> T read(JsonNode payload, Class<T> type) {
        if (payload == null || payload.isNull()) throw new IllegalArgumentException("Données de modification manquantes");
        try {
            return mapper.treeToValue(payload, type);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Données de modification invalides");
        }
    }

    private static void require(Object value, String name) {
        if (value == null) throw new IllegalArgumentException(name + " requis");
    }

    private static final class ChangeConflict extends RuntimeException {
        final transient Object serverState;

        ChangeConflict(Object serverState) {
            super(null, null, false, false);
            this.serverState = serverState;
        }
    }
}
