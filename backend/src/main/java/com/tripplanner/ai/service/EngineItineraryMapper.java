package com.tripplanner.ai.service;

import com.tripplanner.itinerary.dto.ItineraryDtos.ActivityResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.DayResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryResponse;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Convertit le programme enregistré d'un voyage au format JSON attendu par le moteur IA (même forme que les propositions). */
final class EngineItineraryMapper {

    private EngineItineraryMapper() { }

    /** @return null si le voyage n'a aucune activité (rien à modifier). */
    static Map<String, Object> toEngine(ItineraryResponse it, String fallbackDestination) {
        if (it == null || it.days() == null || it.days().stream().allMatch(d -> d.activities() == null || d.activities().isEmpty())) {
            return null;
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("title", it.title() != null ? it.title() : fallbackDestination);
        out.put("destination", it.destination() != null ? it.destination() : fallbackDestination);
        if (it.estimatedCost() != null) out.put("estimatedBudget", it.estimatedCost());
        List<Map<String, Object>> days = new ArrayList<>();
        for (DayResponse d : it.days()) {
            Map<String, Object> day = new LinkedHashMap<>();
            day.put("dayNumber", d.dayNumber());
            if (d.title() != null) day.put("title", d.title());
            List<Map<String, Object>> acts = new ArrayList<>();
            if (d.activities() != null) {
                for (ActivityResponse a : d.activities()) acts.add(activity(a));
            }
            day.put("activities", acts);
            days.add(day);
        }
        out.put("days", days);
        return out;
    }

    private static Map<String, Object> activity(ActivityResponse a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", a.name());
        if (a.description() != null) m.put("description", a.description());
        if (a.locationName() != null) m.put("locationName", a.locationName());
        if (a.latitude() != null) m.put("latitude", a.latitude());
        if (a.longitude() != null) m.put("longitude", a.longitude());
        if (a.startTime() != null) m.put("startTime", a.startTime().toString());
        if (a.durationMinutes() != null) m.put("durationMinutes", a.durationMinutes());
        if (a.estimatedCost() != null) m.put("estimatedCost", a.estimatedCost());
        m.put("category", a.category() != null ? a.category().name() : "OTHER");
        return m;
    }
}
