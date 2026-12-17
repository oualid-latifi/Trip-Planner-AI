package com.tripplanner.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.ai.dto.AiDtos.AiResult;
import com.tripplanner.ai.service.AiResponseValidator;
import com.tripplanner.common.enums.ActivityCategory;
import com.tripplanner.common.exception.AiServiceException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class AiResponseValidatorTest {

    private final AiResponseValidator validator = new AiResponseValidator(new ObjectMapper());

    private static final String VALID = """
            {"reply":"Voici","replaceExisting":false,"itinerary":{"title":"Marrakech","destination":"Marrakech",
            "estimatedBudget":3000,"days":[
              {"dayNumber":1,"title":"Médina","activities":[
                {"name":"Visite de la Médina","description":"Centre historique","startTime":"9:00",
                 "durationMinutes":120,"estimatedCost":100,"category":"Culture","latitude":31.63,"longitude":-7.98}]},
              {"dayNumber":2,"activities":[{"name":"Dîner","category":"Restaurant traditionnel","estimatedCost":"150,5"}]}]}}""";

    @Test
    void parseUneReponseValide() {
        AiResult r = validator.parse(VALID, 2, true);
        assertEquals(2, r.proposal().days().size());
        var a = r.proposal().days().get(0).activities().get(0);
        assertEquals(ActivityCategory.CULTURE, a.category());
        assertEquals(java.time.LocalTime.of(9, 0), a.startTime());
        assertEquals(new java.math.BigDecimal("150.50"),
                r.proposal().days().get(1).activities().get(0).estimatedCost());
    }

    @Test
    void accepteLesClotureMarkdown() {
        assertNotNull(validator.parse("```json\n" + VALID + "\n```", 2, true).proposal());
    }

    @Test
    void refuseUnMauvaisNombreDeJours() {
        assertThrows(AiServiceException.class, () -> validator.parse(VALID, 4, true));
    }

    @Test
    void refuseUnJsonInvalideOuSansItineraire() {
        assertThrows(AiServiceException.class, () -> validator.parse("pas du json", null, false));
        assertThrows(AiServiceException.class, () -> validator.parse("{\"reply\":\"ok\"}", null, true));
        assertThrows(AiServiceException.class, () -> validator.parse("{}", null, false));
    }

    @Test
    void reponseConversationnelSansItineraire() {
        AiResult r = validator.parse("{\"reply\":\"Visitez la Médina\",\"itinerary\":null}", null, false);
        assertNull(r.proposal());
        assertEquals("Visitez la Médina", r.reply());
    }

    @Test
    void ignoreLesActivitesSansNomEtLesCoordonneesAbsurdes() {
        String json = """
                {"reply":"x","itinerary":{"days":[{"activities":[
                  {"name":"","category":"x"},
                  {"name":"Plage","latitude":999,"longitude":10,"estimatedCost":-5,"durationMinutes":99999}]}]}}""";
        var acts = validator.parse(json, 1, true).proposal().days().get(0).activities();
        assertEquals(1, acts.size());
        assertNull(acts.get(0).latitude());
        assertNull(acts.get(0).estimatedCost());
        assertEquals(1440, acts.get(0).durationMinutes());
    }

    @Test
    void parseLesSuggestionsDeDestinations() {
        var list = validator.parseDestinations("""
                {"destinations":[{"name":"Essaouira","country":"Maroc","estimatedBudget":2500,"reason":"Plage et médina"},
                                 {"name":"","country":"x"},{"name":"Lisbonne","estimatedBudget":"2 900"}]}""");
        assertEquals(2, list.size());
        assertEquals("Essaouira", list.get(0).name());
        assertNull(list.get(1).estimatedBudget());           // montant illisible : ignoré, pas inventé
    }

    @Test
    void refuseDesSuggestionsVidesOuInvalides() {
        assertThrows(AiServiceException.class, () -> validator.parseDestinations("{\"destinations\":[]}"));
        assertThrows(AiServiceException.class, () -> validator.parseDestinations("{\"destinations\":[{\"name\":\" \"}]}"));
        assertThrows(AiServiceException.class, () -> validator.parseDestinations("n'importe quoi"));
    }
}
