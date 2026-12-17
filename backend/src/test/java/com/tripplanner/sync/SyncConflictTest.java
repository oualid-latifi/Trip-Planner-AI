package com.tripplanner.sync;

import com.tripplanner.sync.service.SyncService;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class SyncConflictTest {

    private static final Instant T0 = Instant.parse("2026-05-01T10:00:00Z");
    private static final Instant T1 = Instant.parse("2026-05-01T11:00:00Z");

    @Test
    void conflitSiLeServeurEstPlusRecentQueLaBaseDuClient() {
        assertTrue(SyncService.isConflict(T1, T0, false));
    }

    @Test
    void pasDeConflitSiLeClientEstAJour() {
        assertFalse(SyncService.isConflict(T0, T0, false));
        assertFalse(SyncService.isConflict(T0, T1, false));
    }

    @Test
    void forcerEcraseLaVersionDuServeur() {
        assertFalse(SyncService.isConflict(T1, T0, true));
    }

    @Test
    void sansDateDeReferenceOnNInventePasDeConflit() {
        assertFalse(SyncService.isConflict(T1, null, false));
        assertFalse(SyncService.isConflict(null, T0, false));
    }
}
