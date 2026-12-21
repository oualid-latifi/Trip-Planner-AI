package com.tripplanner.collaboration.service;

import com.tripplanner.collaboration.dto.CollabDtos.*;
import com.tripplanner.collaboration.entity.Invitation;
import com.tripplanner.collaboration.entity.TripMember;
import com.tripplanner.collaboration.repository.InvitationRepository;
import com.tripplanner.collaboration.repository.TripMemberRepository;
import com.tripplanner.common.enums.InvitationStatus;
import com.tripplanner.common.enums.NotificationType;
import com.tripplanner.common.enums.TripRole;
import com.tripplanner.common.exception.ConflictException;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.common.security.TripPermissionService;
import com.tripplanner.notification.service.NotificationService;
import com.tripplanner.trip.entity.Trip;
import com.tripplanner.trip.repository.TripRepository;
import com.tripplanner.user.entity.User;
import com.tripplanner.user.repository.UserRepository;
import com.tripplanner.websocket.TripEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
@Transactional
public class CollaborationService {

    static final Duration INVITATION_TTL = Duration.ofDays(7);
    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans I, O, 0, 1
    private static final SecureRandom RANDOM = new SecureRandom();

    private final TripRepository trips;
    private final TripMemberRepository members;
    private final InvitationRepository invitations;
    private final UserRepository users;
    private final TripPermissionService permissions;
    private final NotificationService notifications;
    private final ApplicationEventPublisher events;

    public CollaborationService(TripRepository trips, TripMemberRepository members, InvitationRepository invitations,
                                UserRepository users, TripPermissionService permissions,
                                NotificationService notifications, ApplicationEventPublisher events) {
        this.trips = trips;
        this.members = members;
        this.invitations = invitations;
        this.users = users;
        this.permissions = permissions;
        this.notifications = notifications;
        this.events = events;
    }

    // ------------------------------------------------------------------ Invitations

    public InvitationDto invite(Long tripId, InviteRequest req) {
        User me = currentUser();
        permissions.requireOwner(tripId, me.getId());
        Trip trip = trip(tripId);
        TripRole role = req.role() == null ? TripRole.VIEWER : req.role();
        if (role == TripRole.OWNER) throw new IllegalArgumentException("Le rôle propriétaire ne peut pas être attribué");

        String email = req.email() == null || req.email().isBlank() ? null : req.email().trim().toLowerCase();
        User invitee = null;
        if (email != null) {
            if (email.equalsIgnoreCase(me.getEmail())) throw new IllegalArgumentException("Vous êtes déjà l'organisateur");
            invitee = users.findByEmail(email).orElse(null);
            if (invitee != null && permissions.isParticipant(tripId, invitee.getId())) {
                throw new ConflictException("Cette personne participe déjà au voyage");
            }
            if (invitations.findByTripIdOrderByIdDesc(tripId).stream()
                    .anyMatch(i -> email.equalsIgnoreCase(i.getEmail()) && i.isOpen(Instant.now()))) {
                throw new ConflictException("Une invitation est déjà en attente pour cet email");
            }
        }
        Invitation saved = invitations.save(new Invitation(tripId, me.getId(), email, generateCode(), role,
                Instant.now().plus(INVITATION_TTL)));
        if (invitee != null) {
            notifications.notifyUsers(List.of(invitee.getId()), tripId, NotificationType.INVITATION,
                    "Invitation à un voyage", fullName(me) + " vous invite à « " + trip.getTitle() + " »");
        }
        return toDto(saved, trip, me);
    }

    @Transactional(readOnly = true)
    public List<InvitationDto> tripInvitations(Long tripId) {
        User me = currentUser();
        permissions.requireOwner(tripId, me.getId());
        Trip trip = trip(tripId);
        return invitations.findByTripIdOrderByIdDesc(tripId).stream().map(i -> toDto(i, trip, me)).toList();
    }

    public void cancelInvitation(Long tripId, Long invitationId) {
        User me = currentUser();
        permissions.requireOwner(tripId, me.getId());
        Invitation inv = invitations.findById(invitationId)
                .filter(i -> i.getTripId().equals(tripId))
                .orElseThrow(() -> new ResourceNotFoundException("Invitation introuvable"));
        if (inv.getStatus() == InvitationStatus.PENDING) inv.markExpired();
    }

    /** Invitations en attente adressées à l'utilisateur connecté. */
    public List<InvitationDto> myInvitations() {
        User me = currentUser();
        Instant now = Instant.now();
        List<InvitationDto> result = new ArrayList<>();
        for (Invitation inv : invitations.findByEmailIgnoreCaseAndStatus(me.getEmail(), InvitationStatus.PENDING)) {
            if (inv.isExpired(now)) { inv.markExpired(); continue; }
            Trip trip = trip(inv.getTripId());
            result.add(toDto(inv, trip, users.findById(inv.getInvitedBy()).orElse(null)));
        }
        return result;
    }

    public MemberDto accept(Long invitationId) {
        User me = currentUser();
        Invitation inv = invitations.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Invitation introuvable"));
        requireAddressee(inv, me);
        return join(inv, me, true);
    }

    public void decline(Long invitationId) {
        User me = currentUser();
        Invitation inv = invitations.findById(invitationId)
                .orElseThrow(() -> new ResourceNotFoundException("Invitation introuvable"));
        requireAddressee(inv, me);
        if (!inv.isOpen(Instant.now())) throw new ConflictException("Cette invitation n'est plus valable");
        inv.markDeclined(Instant.now());
        notifications.notifyUsers(List.of(inv.getInvitedBy()), inv.getTripId(), NotificationType.INVITATION,
                "Invitation refusée", fullName(me) + " a refusé l'invitation à « " + trip(inv.getTripId()).getTitle() + " »");
    }

    /** Rejoint un voyage avec un code de partage ou le code d'une invitation par email. */
    public MemberDto joinByCode(String code) {
        User me = currentUser();
        Invitation inv = invitations.findByCode(code.trim().toUpperCase())
                .orElseThrow(() -> new ResourceNotFoundException("Code d'invitation invalide"));
        if (!inv.isShareCode()) requireAddressee(inv, me);
        return join(inv, me, !inv.isShareCode());
    }

    private MemberDto join(Invitation inv, User me, boolean singleUse) {
        if (!inv.isOpen(Instant.now())) throw new ConflictException("Cette invitation n'est plus valable");
        Long tripId = inv.getTripId();
        Trip trip = trip(tripId);
        if (permissions.isParticipant(tripId, me.getId())) throw new ConflictException("Vous participez déjà à ce voyage");
        members.save(new TripMember(tripId, me.getId(), inv.getRole()));
        if (singleUse) inv.markAccepted(Instant.now());
        notifications.notifyUsers(List.of(inv.getInvitedBy()), tripId, NotificationType.INVITATION,
                "Invitation acceptée", fullName(me) + " a rejoint « " + trip.getTitle() + " »");
        events.publishEvent(new TripEvent("MEMBER_JOINED", tripId, me.getId(), fullName(me),
                fullName(me) + " a rejoint le voyage", "MEMBER", me.getId(), null, Instant.now()));
        return new MemberDto(me.getId(), fullName(me), me.getEmail(), inv.getRole());
    }

    // ------------------------------------------------------------------ Participants

    @Transactional(readOnly = true)
    public List<MemberDto> members(Long tripId) {
        User me = currentUser();
        permissions.requireMember(tripId, me.getId());
        Trip trip = trip(tripId);
        List<MemberDto> result = new ArrayList<>();
        result.add(toMember(trip.getOwner(), TripRole.OWNER));
        for (TripMember m : members.findByTripId(tripId)) {
            users.findById(m.getUserId()).ifPresent(u -> result.add(toMember(u, m.getRole())));
        }
        return result;
    }

    public MemberDto changeRole(Long tripId, Long userId, TripRole role) {
        User me = currentUser();
        permissions.requireOwner(tripId, me.getId());
        if (role == TripRole.OWNER) throw new IllegalArgumentException("Le rôle propriétaire ne peut pas être attribué");
        TripMember member = members.findByTripIdAndUserId(tripId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Participant introuvable"));
        member.setRole(role);
        User user = users.findById(userId).orElseThrow();
        events.publishEvent(new TripEvent("MEMBER_ROLE_CHANGED", tripId, me.getId(), fullName(me),
                "Le rôle de " + fullName(user) + " est maintenant " + role, "MEMBER", userId, null, Instant.now()));
        return toMember(user, role);
    }

    /** L'organisateur retire un participant ; un participant peut quitter le voyage. */
    public void removeMember(Long tripId, Long userId) {
        User me = currentUser();
        Trip trip = trip(tripId);
        if (trip.getOwner().getId().equals(userId)) {
            throw new ConflictException("L'organisateur ne peut pas quitter son propre voyage");
        }
        if (!me.getId().equals(userId)) permissions.requireOwner(tripId, me.getId());
        if (!members.existsByTripIdAndUserId(tripId, userId)) throw new ResourceNotFoundException("Participant introuvable");
        members.deleteByTripIdAndUserId(tripId, userId);
        events.publishEvent(new TripEvent("MEMBER_REMOVED", tripId, me.getId(), fullName(me),
                fullName(me) + (me.getId().equals(userId) ? " a quitté le voyage" : " a retiré un participant"),
                "MEMBER", userId, null, Instant.now()));
    }

    // ------------------------------------------------------------------ Utilitaires

    public static String generateCode() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) sb.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
        return sb.toString();
    }

    private void requireAddressee(Invitation inv, User me) {
        if (inv.getEmail() == null || !inv.getEmail().equalsIgnoreCase(me.getEmail())) {
            throw new ForbiddenException("Cette invitation ne vous est pas destinée");
        }
    }

    private Trip trip(Long id) {
        return trips.findById(id).orElseThrow(() -> new ResourceNotFoundException("Voyage introuvable"));
    }

    private User currentUser() {
        String email = SecurityContextHolder.getContext().getAuthentication().getName();
        return users.findByEmail(email).orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable"));
    }

    private static MemberDto toMember(User u, TripRole role) {
        return new MemberDto(u.getId(), fullName(u), u.getEmail(), role);
    }

    private static InvitationDto toDto(Invitation i, Trip trip, User inviter) {
        return new InvitationDto(i.getId(), i.getTripId(), trip.getTitle(), inviter == null ? null : fullName(inviter),
                i.getEmail(), i.getCode(), i.getRole(), i.getStatus(), i.getExpiresAt());
    }

    private static String fullName(User u) {
        return (u.getFirstName() + " " + u.getLastName()).trim();
    }
}
