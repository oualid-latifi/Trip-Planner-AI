package com.tripplanner.itinerary.service;

import com.tripplanner.common.enums.Currency;
import com.tripplanner.common.enums.TripRole;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.common.exception.UnauthorizedException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Point d'accès unique des modules Itinéraire / Dépenses aux données des Parties 1 et 4
 * (users, trips, trip_members) et contrôle des droits.
 *
 * <p>Lecture en SQL pour ne pas dépendre des entités User / Trip / TripMember développées
 * en parallèle. Colonnes attendues :
 * <ul>
 *   <li>users(id, email, first_name, last_name)</li>
 *   <li>trips(id, owner_id, title, destination, departure_date, return_date, budget, currency)</li>
 *   <li>trip_members(trip_id, user_id, role) — role ∈ OWNER, EDITOR, VIEWER</li>
 * </ul>
 * Le principal Spring Security doit avoir l'email comme {@code getName()}.
 * Une fois TripPermissionService / TripRepository disponibles, seule cette classe est à adapter.
 */
@Service
public class TripAccessService {

    public record TripInfo(Long id, String title, String destination, BigDecimal budget,
                           Currency currency, LocalDate startDate, LocalDate endDate) { }

    public record Participant(Long userId, String displayName) { }

    /** Résultat d'un contrôle d'accès : utilisateur courant et son rôle sur le voyage. */
    public record Access(Long userId, TripRole role) {
        public boolean canEdit() { return role == TripRole.OWNER || role == TripRole.EDITOR; }
        public boolean isOwner() { return role == TripRole.OWNER; }
    }

    private final JdbcTemplate jdbc;

    public TripAccessService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Long currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new UnauthorizedException("Authentification requise");
        }
        return jdbc.query("select id from users where lower(email) = lower(?)",
                        (rs, i) -> rs.getLong(1), auth.getName())
                .stream().findFirst()
                .orElseThrow(() -> new UnauthorizedException("Utilisateur introuvable"));
    }

    /** Vérifie que l'utilisateur courant participe au voyage (lecture, ajout de dépenses). */
    public Access requireMember(Long tripId) {
        ensureTripExists(tripId);
        Long userId = currentUserId();
        TripRole role = roleOf(tripId, userId);
        if (role == null) {
            throw new ForbiddenException("Vous ne participez pas à ce voyage");
        }
        return new Access(userId, role);
    }

    /** Vérifie que l'utilisateur courant peut modifier l'itinéraire (OWNER ou EDITOR). */
    public Access requireEditor(Long tripId) {
        Access access = requireMember(tripId);
        if (!access.canEdit()) {
            throw new ForbiddenException("Vos permissions ne permettent pas de modifier ce voyage");
        }
        return access;
    }

    public TripInfo getTrip(Long tripId) {
        return jdbc.query("""
                        select id, title, destination, budget, currency, departure_date, return_date
                        from trips where id = ?""",
                        (rs, i) -> new TripInfo(
                                rs.getLong("id"),
                                rs.getString("title"),
                                rs.getString("destination"),
                                rs.getBigDecimal("budget") != null ? rs.getBigDecimal("budget") : BigDecimal.ZERO,
                                parseCurrency(rs.getString("currency")),
                                rs.getObject("departure_date", LocalDate.class),
                                rs.getObject("return_date", LocalDate.class)),
                        tripId)
                .stream().findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Voyage introuvable : " + tripId));
    }

    /** Propriétaire + membres du voyage, sans doublon. */
    public List<Participant> participants(Long tripId) {
        return jdbc.query("""
                        select u.id, u.first_name, u.last_name, u.email from users u
                        where u.id in (select owner_id from trips where id = ?
                                       union
                                       select user_id from trip_members where trip_id = ?)
                        order by u.first_name, u.last_name""",
                (rs, i) -> new Participant(rs.getLong("id"),
                        displayName(rs.getString("first_name"), rs.getString("last_name"), rs.getString("email"))),
                tripId, tripId);
    }

    public Map<Long, String> participantNames(Long tripId) {
        return participants(tripId).stream()
                .collect(Collectors.toMap(Participant::userId, Participant::displayName, (a, b) -> a));
    }

    /** Noms d'utilisateurs quelconques (ex. ancien participant ayant encore des dépenses). */
    public Map<Long, String> userNames(List<Long> userIds) {
        if (userIds.isEmpty()) return Map.of();
        String placeholders = userIds.stream().map(id -> "?").collect(Collectors.joining(","));
        return jdbc.query("select id, first_name, last_name, email from users where id in (" + placeholders + ")",
                        (rs, i) -> new Participant(rs.getLong("id"),
                                displayName(rs.getString("first_name"), rs.getString("last_name"), rs.getString("email"))),
                        userIds.toArray())
                .stream().collect(Collectors.toMap(Participant::userId, Participant::displayName));
    }

    /** Identifiants des voyages auxquels l'utilisateur courant participe. */
    public List<Long> currentUserTripIds() {
        Long userId = currentUserId();
        return jdbc.query("""
                        select id from trips where owner_id = ?
                        union
                        select trip_id from trip_members where user_id = ?""",
                (rs, i) -> rs.getLong(1), userId, userId);
    }

    public boolean isParticipant(Long tripId, Long userId) {
        return roleOf(tripId, userId) != null;
    }

    private TripRole roleOf(Long tripId, Long userId) {
        if (tripId == null || userId == null) return null;
        Long ownerId = jdbc.query("select owner_id from trips where id = ?", (rs, i) -> rs.getLong(1), tripId)
                .stream().findFirst().orElse(null);
        if (ownerId == null) return null;                       // voyage inexistant : aucun rôle
        if (userId.equals(ownerId)) return TripRole.OWNER;
        return jdbc.query("select role from trip_members where trip_id = ? and user_id = ?",
                        (rs, i) -> TripRole.valueOf(rs.getString(1)), tripId, userId)
                .stream().findFirst().orElse(null);
    }

    private void ensureTripExists(Long tripId) {
        Integer count = jdbc.queryForObject("select count(*) from trips where id = ?", Integer.class, tripId);
        if (count == null || count == 0) {
            throw new ResourceNotFoundException("Voyage introuvable : " + tripId);
        }
    }

    private static Currency parseCurrency(String value) {
        if (value == null) return Currency.MAD;
        try {
            return Currency.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return Currency.MAD;
        }
    }

    private static String displayName(String firstName, String lastName, String email) {
        String name = ((firstName == null ? "" : firstName) + " " + (lastName == null ? "" : lastName)).trim();
        return name.isEmpty() ? email : name;
    }
}
