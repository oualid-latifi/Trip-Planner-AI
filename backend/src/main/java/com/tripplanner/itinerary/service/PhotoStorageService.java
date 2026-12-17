package com.tripplanner.itinerary.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

/**
 * Stockage des photos d'activités sur disque. Le type est déterminé par le contenu réel du fichier
 * (signature), jamais par le nom ou le Content-Type envoyé par le client.
 */
@Service
public class PhotoStorageService {

    public static final long MAX_BYTES = 5L * 1024 * 1024;
    public static final String URL_PREFIX = "/uploads/";

    private final Path root;

    public PhotoStorageService(@Value("${app.upload-dir:uploads}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
    }

    public Path root() { return root; }

    /** Enregistre l'image et retourne son URL publique relative ({@code /uploads/…}). */
    public String store(byte[] data) throws IOException {
        if (data == null || data.length == 0) throw new IllegalArgumentException("Fichier vide");
        if (data.length > MAX_BYTES) throw new IllegalArgumentException("Image trop volumineuse (5 Mo maximum)");
        String ext = detectExtension(data);
        if (ext == null) throw new IllegalArgumentException("Format non supporté (JPEG, PNG ou WebP uniquement)");
        Files.createDirectories(root);
        String name = "activity-" + UUID.randomUUID() + "." + ext;
        Files.write(root.resolve(name), data);
        return URL_PREFIX + name;
    }

    /** Supprime un fichier précédemment enregistré (sans jamais sortir du dossier d'upload). */
    public void delete(String url) {
        if (url == null || !url.startsWith(URL_PREFIX)) return;
        Path file = root.resolve(url.substring(URL_PREFIX.length())).normalize();
        if (!file.startsWith(root)) return;
        try {
            Files.deleteIfExists(file);
        } catch (IOException ignored) {
            // fichier verrouillé ou déjà supprimé : sans conséquence
        }
    }

    static String detectExtension(byte[] d) {
        if (d.length >= 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) return "jpg";
        if (d.length >= 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') return "png";
        if (d.length >= 12 && d[0] == 'R' && d[1] == 'I' && d[2] == 'F' && d[3] == 'F'
                && d[8] == 'W' && d[9] == 'E' && d[10] == 'B' && d[11] == 'P') return "webp";
        return null;
    }
}
