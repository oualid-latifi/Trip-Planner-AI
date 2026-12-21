package com.tripplanner.collaboration.service;

import com.tripplanner.collaboration.entity.Invitation;
import com.tripplanner.collaboration.service.CollaborationService;
import com.tripplanner.common.enums.InvitationStatus;
import com.tripplanner.common.enums.TripRole;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class InvitationTest {

    private static Invitation inv(String email, Instant expires) {
        return new Invitation(1L, 2L, email, "ABCD2345", TripRole.EDITOR, expires);
    }

    @Test
    void invitationOuverteJusquaExpiration() {
        Instant now = Instant.now();
        Invitation i = inv("a@b.com", now.plus(Duration.ofDays(1)));
        assertTrue(i.isOpen(now));
        assertFalse(i.isOpen(now.plus(Duration.ofDays(2))));
        assertFalse(i.isShareCode());
        assertTrue(inv(null, now.plusSeconds(5)).isShareCode());
    }

    @Test
    void reponseFermeLInvitation() {
        Instant now = Instant.now();
        Invitation accepted = inv("a@b.com", now.plusSeconds(60));
        accepted.markAccepted(now);
        assertEquals(InvitationStatus.ACCEPTED, accepted.getStatus());
        assertFalse(accepted.isOpen(now));

        Invitation declined = inv("a@b.com", now.plusSeconds(60));
        declined.markDeclined(now);
        assertFalse(declined.isOpen(now));
    }

    @Test
    void codesGeneresSontLisiblesEtVaries() {
        Set<String> codes = new HashSet<>();
        for (int i = 0; i < 200; i++) {
            String code = CollaborationService.generateCode();
            assertTrue(code.matches("[A-HJ-NP-Z2-9]{8}"), code);
            codes.add(code);
        }
        assertTrue(codes.size() > 190);
    }
}
