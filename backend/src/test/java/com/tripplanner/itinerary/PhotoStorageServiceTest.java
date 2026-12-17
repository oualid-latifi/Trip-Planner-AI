package com.tripplanner.itinerary;

import com.tripplanner.itinerary.service.PhotoStorageService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class PhotoStorageServiceTest {

    @TempDir Path dir;

    private static byte[] jpeg() { return new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0}; }

    @Test
    void enregistreUneImageValideEtRetourneUneUrlRelative() throws IOException {
        PhotoStorageService s = new PhotoStorageService(dir.toString());
        String url = s.store(jpeg());
        assertTrue(url.startsWith("/uploads/activity-") && url.endsWith(".jpg"));
        assertTrue(Files.exists(dir.resolve(url.substring("/uploads/".length()))));
    }

    @Test
    void refuseLesFichiersQuiNeSontPasDesImages() {
        PhotoStorageService s = new PhotoStorageService(dir.toString());
        assertThrows(IllegalArgumentException.class, () -> s.store("<script>alert(1)</script>".getBytes()));
        assertThrows(IllegalArgumentException.class, () -> s.store(new byte[0]));
        assertThrows(IllegalArgumentException.class, () -> s.store(new byte[(int) PhotoStorageService.MAX_BYTES + 1]));
    }

    @Test
    void supprimeSansJamaisSortirDuDossier() throws IOException {
        PhotoStorageService s = new PhotoStorageService(dir.resolve("up").toString());
        String url = s.store(jpeg());
        Path outside = dir.resolve("secret.txt");
        Files.writeString(outside, "x");
        s.delete("/uploads/../secret.txt");
        assertTrue(Files.exists(outside));
        s.delete(url);
        assertFalse(Files.exists(dir.resolve("up").resolve(url.substring("/uploads/".length()))));
    }
}
