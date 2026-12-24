package com.tripplanner.ai.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.ai.dto.AiDtos.AiProposal;
import com.tripplanner.ai.dto.AiDtos.AiResult;
import com.tripplanner.common.enums.ActivityCategory;
import com.tripplanner.common.exception.AiServiceException;
import com.tripplanner.itinerary.dto.ItineraryDtos.ActivityRequest;
import com.tripplanner.itinerary.dto.ItineraryDtos.DayImport;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Valide et normalise le JSON renvoyé par le moteur IA avant toute utilisation (§4.3-F). */
@Service
public class AiResponseValidator {

    static final int MAX_DAYS = 30;
    static final int MAX_ACTIVITIES_PER_DAY = 15;

    private final ObjectMapper mapper;

    public AiResponseValidator(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    /**
     * @param expectedDays nombre de jours exigé (génération) ou null
     * @param requireItinerary true si une proposition d'itinéraire est obligatoire
     */
    public AiResult parse(String raw, Integer expectedDays, boolean requireItinerary) {
        JsonNode root = readJson(raw);
        String reply = text(root.path("reply"));
        JsonNode itineraryNode = root.path("itinerary");
        AiProposal proposal = null;
        if (itineraryNode.isObject()) {
            proposal = parseProposal(itineraryNode, expectedDays);
        } else if (requireItinerary) {
            throw new AiServiceException("La réponse de l'IA ne contient pas d'itinéraire");
        }
        if ((reply == null || reply.isBlank()) && proposal == null) {
            throw new AiServiceException("Réponse de l'IA vide ou incomplète");
        }
        if (reply == null || reply.isBlank()) {
            reply = "Voici ma proposition. Voulez-vous l'enregistrer ?";
        }
        return new AiResult(reply, proposal, root.path("replaceExisting").asBoolean(false));
    }

    /** Valide la réponse de suggestion de destinations (1 à 8 destinations exploitables). */
    public List<com.tripplanner.ai.dto.AiDtos.DestinationSuggestion> parseDestinations(String raw) {
        JsonNode list = readJson(raw).path("destinations");
        if (!list.isArray() || list.isEmpty()) throw new AiServiceException("L'IA n'a proposé aucune destination");
        List<com.tripplanner.ai.dto.AiDtos.DestinationSuggestion> result = new ArrayList<>();
        for (JsonNode d : list) {
            String name = cut(text(d.path("name")), 120);
            if (name == null || name.isBlank() || result.size() >= 8) continue;
            result.add(new com.tripplanner.ai.dto.AiDtos.DestinationSuggestion(name, cut(text(d.path("country")), 80),
                    money(d.path("estimatedBudget")), cut(text(d.path("reason")), 300)));
        }
        if (result.isEmpty()) throw new AiServiceException("Réponse de l'IA incomplète (aucune destination valide)");
        return result;
    }

    private AiProposal parseProposal(JsonNode node, Integer expectedDays) {
        JsonNode daysNode = node.path("days");
        if (!daysNode.isArray() || daysNode.isEmpty()) {
            throw new AiServiceException("L'itinéraire proposé ne contient aucune journée");
        }
        if (daysNode.size() > MAX_DAYS) {
            throw new AiServiceException("L'itinéraire proposé contient trop de journées");
        }
        if (expectedDays != null && daysNode.size() != expectedDays) {
            throw new AiServiceException("L'IA a proposé " + daysNode.size() + " jours au lieu de " + expectedDays);
        }
        List<DayImport> days = new ArrayList<>();
        int index = 1;
        for (JsonNode d : daysNode) {
            int number = d.path("dayNumber").isInt() && d.path("dayNumber").asInt() > 0
                    ? d.path("dayNumber").asInt() : index;
            List<ActivityRequest> activities = new ArrayList<>();
            JsonNode actNodes = d.path("activities");
            if (actNodes.isArray()) {
                for (JsonNode a : actNodes) {
                    if (activities.size() >= MAX_ACTIVITIES_PER_DAY) break;
                    ActivityRequest ar = parseActivity(a, number);
                    if (ar != null) activities.add(ar);
                }
            }
            days.add(new DayImport(number, cut(text(d.path("title")), 200), activities));
            index++;
        }
        return new AiProposal(cut(text(node.path("title")), 200), cut(text(node.path("destination")), 200),
                money(node.path("estimatedBudget")), days);
    }

    private ActivityRequest parseActivity(JsonNode a, int dayNumber) {
        String name = cut(text(a.path("name")), 200);
        if (name == null || name.isBlank()) return null;   // activité inutilisable : ignorée
        Double lat = coordinate(a.path("latitude"), 90);
        Double lon = coordinate(a.path("longitude"), 180);
        if (lat == null || lon == null) { lat = null; lon = null; }
        Integer duration = null;
        if (a.path("durationMinutes").isNumber()) {
            duration = Math.max(0, Math.min(1440, a.path("durationMinutes").asInt()));
        }
        return new ActivityRequest(null, dayNumber, name, cut(text(a.path("description")), 5000),
                cut(text(a.path("locationName")), 255), null, lat, lon, time(a.path("startTime")),
                duration, money(a.path("estimatedCost")), category(text(a.path("category"))),
                null, null, null);
    }

    // ------------------------------------------------------------ utilitaires

    private JsonNode readJson(String raw) {
        if (raw == null || raw.isBlank()) throw new AiServiceException("Réponse vide de l'IA");
        String json = raw.strip();
        if (json.startsWith("```")) {                       // clôtures markdown éventuelles
            json = json.replaceFirst("^```(?:json)?\\s*", "").replaceFirst("\\s*```$", "");
        }
        try {
            JsonNode node = mapper.readTree(json);
            if (node == null || !node.isObject()) throw new AiServiceException("Réponse de l'IA invalide");
            return node;
        } catch (JsonProcessingException e) {
            throw new AiServiceException("Réponse de l'IA illisible (JSON invalide)");
        }
    }

    static String text(JsonNode n) {
        return n == null || n.isMissingNode() || n.isNull() ? null : n.asText().strip();
    }

    static String cut(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }

    static BigDecimal money(JsonNode n) {
        if (n == null || !(n.isNumber() || (n.isTextual() && n.asText().matches("\\d+([.,]\\d+)?")))) return null;
        BigDecimal v = new BigDecimal(n.asText().replace(',', '.')).setScale(2, RoundingMode.HALF_UP);
        return v.signum() < 0 ? null : v;
    }

    static Double coordinate(JsonNode n, double limit) {
        if (n == null || !n.isNumber()) return null;
        double v = n.asDouble();
        return Math.abs(v) <= limit ? v : null;
    }

    static LocalTime time(JsonNode n) {
        String s = text(n);
        if (s == null) return null;
        try {
            return LocalTime.parse(s.length() == 4 && s.charAt(1) == ':' ? "0" + s : s.substring(0, Math.min(5, s.length())));
        } catch (RuntimeException e) {
            return null;
        }
    }

    static ActivityCategory category(String raw) {
        if (raw == null) return ActivityCategory.OTHER;
        String s = Normalizer.normalize(raw, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
        if (s.contains("cultur") || s.contains("histor") || s.contains("musee")) return ActivityCategory.CULTURE;
        if (s.contains("nature") || s.contains("randon") || s.contains("parc")) return ActivityCategory.NATURE;
        if (s.contains("food") || s.contains("restau") || s.contains("cuisine") || s.contains("repas")) return ActivityCategory.FOOD;
        if (s.contains("shop") || s.contains("achat") || s.contains("souk")) return ActivityCategory.SHOPPING;
        if (s.contains("sport")) return ActivityCategory.SPORT;
        if (s.contains("relax") || s.contains("detente") || s.contains("spa")) return ActivityCategory.RELAX;
        return ActivityCategory.OTHER;
    }
}
