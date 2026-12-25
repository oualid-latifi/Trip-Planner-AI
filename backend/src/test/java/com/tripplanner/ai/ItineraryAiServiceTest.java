package com.tripplanner.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.tripplanner.ai.dto.AiDtos.*;
import com.tripplanner.ai.engine.AiEngineClient;
import com.tripplanner.ai.engine.AiEngineException;
import com.tripplanner.ai.engine.HttpAiEngineClient;
import com.tripplanner.ai.entity.AiConversation;
import com.tripplanner.ai.entity.AiMessage;
import com.tripplanner.ai.repository.AiConversationRepository;
import com.tripplanner.ai.repository.AiMessageRepository;
import com.tripplanner.ai.service.AiResponseValidator;
import com.tripplanner.ai.service.ItineraryAiService;
import com.tripplanner.common.exception.AiServiceException;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.itinerary.service.ItineraryService;
import com.tripplanner.itinerary.service.TripAccessService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Orchestration avec un faux moteur : conversation, historique privé, panne du moteur, ville inconnue. */
class ItineraryAiServiceTest {

    private final ObjectMapper mapper = JsonMapper.builder().findAndAddModules().build();
    private AiEngineClient engine;
    private AiConversationRepository conversations;
    private AiMessageRepository messages;
    private TripAccessService tripAccess;
    private ItineraryAiService service;

    @BeforeEach
    void setUp() {
        engine = mock(AiEngineClient.class);
        conversations = mock(AiConversationRepository.class);
        messages = mock(AiMessageRepository.class);
        tripAccess = mock(TripAccessService.class);
        when(tripAccess.currentUserId()).thenReturn(7L);
        when(conversations.save(any(AiConversation.class))).thenAnswer(i -> i.getArgument(0));
        when(messages.save(any(AiMessage.class))).thenAnswer(i -> i.getArgument(0));
        service = new ItineraryAiService(engine, new AiResponseValidator(mapper), conversations, messages, tripAccess,
                mock(ItineraryService.class), mock(com.tripplanner.trip.service.TripService.class), mapper);
    }

    private JsonNode json(String s) throws Exception {
        return mapper.readTree(s);
    }

    @Test
    void chatEnregistreLesDeuxMessagesEtLeContexteEtRenvoieLesSuggestions() throws Exception {
        when(engine.chat(any())).thenReturn(json("""
                {"reply":"Voici Marrakech","intent":"city_info","suggestions":["Que voir ?"],"itinerary":null,
                 "context":{"city":"Marrakech","last_intent":"city_info"}}"""));
        ChatResponse r = service.chat(new ChatRequest(null, null, "parle-moi de Marrakech"));
        assertEquals("Voici Marrakech", r.message().content());
        assertEquals(List.of("Que voir ?"), r.suggestions());
        verify(messages, times(2)).save(any(AiMessage.class));
        verify(conversations, atLeastOnce()).save(argThat(c -> c.getContextJson() != null && c.getContextJson().contains("Marrakech")));
    }

    @Test
    void moteurHorsLigneNeLaissePasDeMessageOrphelin() {
        when(engine.chat(any())).thenThrow(new AiServiceException(HttpAiEngineClient.OFFLINE_MESSAGE));
        AiServiceException e = assertThrows(AiServiceException.class, () -> service.chat(new ChatRequest(null, null, "bonjour")));
        assertEquals(HttpAiEngineClient.OFFLINE_MESSAGE, e.getMessage());
        verify(messages, never()).save(any());
        verify(conversations, never()).save(any());
    }

    @Test
    void villeInconnueDonneUnMessageClairSansRienEnregistrer() {
        when(engine.generate(any())).thenThrow(new AiEngineException("CITY_NOT_FOUND", "Ville absente"));
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class, () ->
                service.generate(new GenerateRequest(null, "Atlantis", 3, null, null, "MAD", 1, null, List.of(), null, null)));
        assertTrue(e.getMessage().contains("Atlantis"));
        verify(messages, never()).save(any());
    }

    @Test
    void genererCreeUnePropositionValideeAvecLeBonNombreDeJours() throws Exception {
        when(engine.generate(any())).thenReturn(json("""
                {"reply":"Voici un programme","itinerary":{"title":"Rome","destination":"Rome","estimatedBudget":900,"days":[
                  {"dayNumber":1,"title":"Jour 1","activities":[{"name":"Colisée","category":"CULTURE","startTime":"09:00","durationMinutes":90,"estimatedCost":16}]},
                  {"dayNumber":2,"title":"Jour 2","activities":[{"name":"Panthéon","category":"CULTURE","startTime":"10:00"}]}]}}"""));
        ChatResponse r = service.generate(new GenerateRequest(null, "Rome", 2, null, null, "EUR", 1, null, List.of(), null, null));
        assertEquals(2, r.message().proposal().days().size());
        assertEquals("PENDING", r.message().proposalStatus());
        // le moteur a reçu la destination, le nombre de jours et la langue
        verify(engine).generate(argThat(b -> "Rome".equals(b.get("destination")) && Integer.valueOf(2).equals(b.get("days")) && "fr".equals(b.get("language"))));
    }

    @Test
    void generationAvecMauvaisNombreDeJoursEstRefusee() throws Exception {
        when(engine.generate(any())).thenReturn(json("""
                {"reply":"ok","itinerary":{"title":"t","destination":"Rome","days":[{"dayNumber":1,"activities":[{"name":"a"}]}]}}"""));
        assertThrows(AiServiceException.class, () ->
                service.generate(new GenerateRequest(null, "Rome", 3, null, null, "EUR", 1, null, List.of(), null, null)));
    }

    @Test
    void unUtilisateurNeLitQueSesConversations() {
        AiConversation others = new AiConversation(99L, null, "privée");
        when(conversations.findById(5L)).thenReturn(Optional.of(others));
        assertThrows(ForbiddenException.class, () -> service.history(5L));
        assertThrows(ForbiddenException.class, () -> service.deleteConversation(5L));
        assertThrows(ForbiddenException.class, () -> service.chat(new ChatRequest(5L, null, "salut")));
        verify(engine, never()).chat(any());
    }

    @Test
    void suggestionsDeDestinationsViennentDesRecommandationsDuMoteur() throws Exception {
        when(engine.recommend(any())).thenReturn(json("""
                [{"city":"Marrakech","country":"Morocco","score":0.8,"estimatedBudget":1800,"reasons":["fort pour la culture","budget adapté"]}]"""));
        List<DestinationSuggestion> r = service.suggestDestinations(new SuggestRequest(new java.math.BigDecimal("3000"), "MAD", 4, 2, List.of("culture"), null, "juillet"));
        assertEquals("Marrakech", r.get(0).name());
        assertTrue(r.get(0).reason().contains("culture"));
        verify(engine).recommend(argThat((Map<String, Object> b) -> "juillet".equals(b.get("period")) && b.get("budget") != null));
    }

    @Test
    void confirmerSansVoyageLieRattacheLaDiscussionAuVoyageChoisi() throws Exception {
        AiConversation conv = new AiConversation(7L, null, "t");
        AiMessage msg = new AiMessage(1L, AiMessage.Role.ASSISTANT, "ok");
        msg.attachProposal("{\"title\":\"t\",\"destination\":\"Rome\",\"days\":[]}");
        when(messages.findById(10L)).thenReturn(Optional.of(msg));
        when(conversations.findById(1L)).thenReturn(Optional.of(conv));
        // le message n'a pas d'id généré dans ce test : on vérifie surtout le rattachement et le contrôle des droits
        try { service.confirm(10L, new ConfirmRequest(false, 42L)); } catch (RuntimeException ignored) { /* import simulé : voir verify */ }
        verify(tripAccess).requireEditor(42L);
        assertEquals(42L, conv.getTripId());
    }

    @Test
    void confirmerSansVoyageCreeAutomatiquementUnVoyage() {
        var tripService = mock(com.tripplanner.trip.service.TripService.class);
        var svc = new ItineraryAiService(engine, new AiResponseValidator(mapper), conversations, messages, tripAccess,
                mock(ItineraryService.class), tripService, mapper);
        var dto = mock(com.tripplanner.trip.dto.TripDto.class);
        when(dto.id()).thenReturn(99L);
        when(tripService.createTrip(any(), eq(7L))).thenReturn(dto);
        AiConversation conv = new AiConversation(7L, null, "t");
        AiMessage msg = new AiMessage(1L, AiMessage.Role.ASSISTANT, "ok");
        msg.attachProposal("{\"title\":\"Rome — 3 jours\",\"destination\":\"Rome\",\"estimatedBudget\":5400,\"days\":[]}");
        when(messages.findById(10L)).thenReturn(Optional.of(msg));
        when(conversations.findById(1L)).thenReturn(Optional.of(conv));
        try { svc.confirm(10L, new ConfirmRequest(false, null)); } catch (RuntimeException ignored) { /* import simulé */ }
        verify(tripService).createTrip(argThat(r -> "Rome".equals(r.destination()) && r.title().startsWith("Rome")), eq(7L));
        assertEquals(99L, conv.getTripId());
    }
}
