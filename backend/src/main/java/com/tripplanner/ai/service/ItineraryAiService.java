package com.tripplanner.ai.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.tripplanner.ai.dto.AiDtos.*;
import com.tripplanner.ai.engine.AiEngineClient;
import com.tripplanner.ai.engine.AiEngineException;
import com.tripplanner.ai.entity.AiConversation;
import com.tripplanner.ai.entity.AiMessage;
import com.tripplanner.ai.entity.AiMessage.ProposalStatus;
import com.tripplanner.ai.entity.AiMessage.Role;
import com.tripplanner.ai.repository.AiConversationRepository;
import com.tripplanner.ai.repository.AiMessageRepository;
import com.tripplanner.common.exception.AiServiceException;
import com.tripplanner.common.exception.ConflictException;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.itinerary.dto.ItineraryDtos.ActivityResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.DayResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryImport;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryResponse;
import com.tripplanner.itinerary.entity.Activity;
import com.tripplanner.itinerary.service.ItineraryService;
import com.tripplanner.itinerary.service.TripAccessService;
import com.tripplanner.itinerary.service.TripAccessService.TripInfo;
import com.tripplanner.common.enums.Currency;
import com.tripplanner.trip.dto.TripRequest;
import com.tripplanner.trip.service.TripService;
import org.springframework.stereotype.Service;

import java.util.*;

/**
 * Orchestration IA : droits -> contexte -> moteur IA interne -> validation -> historique.
 * Le moteur Python ne touche jamais à la base : l'enregistrement se fait ici, après confirmation de l'utilisateur.
 * Volontairement non transactionnel : aucun appel HTTP ne garde de connexion ouverte. Rien n'est écrit tant que
 * le moteur n'a pas répondu (une panne ne laisse donc aucun message orphelin dans l'historique).
 */
@Service
public class ItineraryAiService {

    static final String DEFAULT_LANGUAGE = "fr";

    private final AiEngineClient engine;
    private final AiResponseValidator validator;
    private final AiConversationRepository conversations;
    private final AiMessageRepository messages;
    private final TripAccessService tripAccess;
    private final ItineraryService itineraryService;
    private final TripService tripService;
    private final ObjectMapper mapper;

    public ItineraryAiService(AiEngineClient engine, AiResponseValidator validator,
                              AiConversationRepository conversations, AiMessageRepository messages,
                              TripAccessService tripAccess, ItineraryService itineraryService,
                              TripService tripService, ObjectMapper mapper) {
        this.engine = engine;
        this.validator = validator;
        this.conversations = conversations;
        this.messages = messages;
        this.tripAccess = tripAccess;
        this.itineraryService = itineraryService;
        this.tripService = tripService;
        this.mapper = mapper;
    }

    // ------------------------------------------------------------ cas d'usage

    public ChatResponse generate(GenerateRequest req) {
        TripInfo trip = null;
        if (req.tripId() != null) {
            tripAccess.requireEditor(req.tripId());
            trip = tripAccess.getTrip(req.tripId());
        }
        int days = req.days() != null ? req.days() : daysOf(trip);
        if (days <= 0) throw new IllegalArgumentException("Indiquez le nombre de jours du voyage");
        String destination = req.destination() != null && !req.destination().isBlank() ? req.destination()
                : trip != null ? trip.destination() : null;
        if (destination == null) throw new IllegalArgumentException("Indiquez la destination");

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("destination", destination);
        body.put("days", days);
        if (req.startDate() != null) body.put("startDate", req.startDate().toString());
        else if (trip != null && trip.startDate() != null) body.put("startDate", trip.startDate().toString());
        var budget = req.budget() != null ? req.budget() : trip != null ? trip.budget() : null;
        if (budget != null && budget.signum() > 0) body.put("budget", budget);
        body.put("currency", req.currency() != null ? req.currency() : trip != null ? trip.currency().name() : "MAD");
        body.put("travelers", req.travelers() != null ? req.travelers() : 1);
        List<String> interests = new ArrayList<>(req.preferences() == null ? List.of() : req.preferences());
        if (req.tripType() != null && !req.tripType().isBlank()) interests.add(req.tripType());
        body.put("interests", interests.stream().limit(10).toList());
        body.put("language", DEFAULT_LANGUAGE);

        JsonNode result = callEngine(() -> engine.generate(body), destination);
        String display = generationText(destination, days, budget, body.get("currency"), req);
        AiResult ai = validator.parse(toValidatorJson(result.path("reply").asText(""), result.path("itinerary"), true), days, true);
        return store(req.conversationId(), req.tripId(), display, ai, null, List.of());
    }

    public ChatResponse chat(ChatRequest req) {
        if (req.tripId() != null) tripAccess.requireMember(req.tripId());
        AiConversation conversation = req.conversationId() != null ? ownedConversation(req.conversationId()) : null;
        Long tripId = conversation != null && conversation.getTripId() != null ? conversation.getTripId() : req.tripId();

        Map<String, Object> context = loadContext(conversation);
        if (tripId != null) seedFromTrip(context, tripId, conversation);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("conversationId", conversation != null ? String.valueOf(conversation.getId()) : null);
        body.put("message", req.message());
        body.put("history", conversation != null ? history(conversation.getId(), 10) : List.of());
        body.put("context", context);

        JsonNode result = callEngine(() -> engine.chat(body), null);
        AiResult ai = validator.parse(toValidatorJson(result.path("reply").asText(""), result.path("itinerary"),
                result.path("replaceExisting").asBoolean(false)), null, false);
        List<String> suggestions = new ArrayList<>();
        result.path("suggestions").forEach(n -> suggestions.add(n.asText()));
        return store(req.conversationId(), tripId, req.message(), ai, result.path("context"), suggestions);
    }

    public ChatResponse revise(Long tripId, ReviseRequest req) {
        tripAccess.requireEditor(tripId);
        TripInfo trip = tripAccess.getTrip(tripId);
        AiConversation conversation = req.conversationId() != null ? ownedConversation(req.conversationId()) : null;
        Map<String, Object> current = currentItinerary(conversation, tripId);
        if (current == null) {
            throw new IllegalArgumentException("Aucun programme à modifier : générez d'abord un itinéraire");
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("instruction", req.instruction());
        body.put("itinerary", current);
        body.put("currency", trip.currency().name());
        body.put("travelers", 1);
        body.put("language", DEFAULT_LANGUAGE);
        try {
            JsonNode result = callEngine(() -> engine.modify(body), null);
            AiResult ai = validator.parse(toValidatorJson(result.path("reply").asText(""), result.path("itinerary"), true), null, true);
            return store(req.conversationId(), tripId, req.instruction(), ai, null, List.of());
        } catch (AiEngineException e) {
            if (!"INSTRUCTION_NOT_UNDERSTOOD".equals(e.getCode())) throw e;
            String help = "Je n'ai pas compris cette modification. Essayez : « rends le jour 2 plus tranquille », « remplace le musée », "
                    + "« rends-le moins cher » ou « ajoute un jour ».";
            return store(req.conversationId(), tripId, req.instruction(), new AiResult(help, null, false), null,
                    List.of("Rends-le moins cher", "Ajoute un jour"));
        }
    }

    /** Idées de destinations selon le budget : pas de conversation ni d'écriture en base. */
    public List<DestinationSuggestion> suggestDestinations(SuggestRequest req) {
        tripAccess.currentUserId();                    // authentification requise
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("budget", req.budget());
        body.put("currency", req.currency() != null ? req.currency() : "MAD");
        if (req.days() != null) body.put("days", req.days());
        body.put("travelers", req.travelers() != null ? req.travelers() : 1);
        body.put("interests", req.preferences() == null ? List.of() : req.preferences());
        if (req.period() != null && !req.period().isBlank()) body.put("period", req.period());
        body.put("limit", 6);
        body.put("language", DEFAULT_LANGUAGE);
        JsonNode result = callEngine(() -> engine.recommend(body), null);
        ObjectNode wrapper = mapper.createObjectNode();
        var list = wrapper.putArray("destinations");
        for (JsonNode r : result) {
            ObjectNode d = list.addObject();
            d.put("name", r.path("city").asText());
            d.put("country", r.path("country").asText());
            if (r.hasNonNull("estimatedBudget")) d.set("estimatedBudget", r.get("estimatedBudget"));
            List<String> reasons = new ArrayList<>();
            r.path("reasons").forEach(n -> reasons.add(n.asText()));
            d.put("reason", reasons.isEmpty() ? "Correspond à vos critères" : String.join(" ; ", reasons));
        }
        return validator.parseDestinations(wrapper.toString());
    }

    /** Enregistre la proposition après confirmation explicite de l'utilisateur. */
    public ItineraryResponse confirm(Long messageId, ConfirmRequest req) {
        AiMessage message = messages.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message introuvable"));
        AiConversation conversation = ownedConversation(message.getConversationId());
        if (message.getProposalJson() == null) throw new ConflictException("Ce message ne contient pas de proposition");
        if (message.getProposalStatus() != ProposalStatus.PENDING) {
            throw new ConflictException("Cette proposition a déjà été traitée");
        }
        if (conversation.getTripId() == null && req != null && req.tripId() != null) {
            tripAccess.requireEditor(req.tripId());                 // seul un éditeur du voyage peut y rattacher la discussion
            conversation.setTripId(req.tripId());
            conversations.save(conversation);
        }
        AiProposal proposal = readProposal(message.getProposalJson());
        if (conversation.getTripId() == null) {
            // Aucun voyage choisi : on crée automatiquement un voyage à partir de la proposition (il apparaît dans « Mes voyages »).
            conversation.setTripId(createTripFrom(proposal).id());
            conversations.save(conversation);
            req = new ConfirmRequest(false, null);                // voyage neuf : rien à remplacer
        }
        boolean replace = req != null && req.replace() != null ? req.replace() : false;
        // importItinerary revérifie les droits d'édition (le Backend reste l'unique accès à la base)
        ItineraryResponse result = itineraryService.importItinerary(conversation.getTripId(),
                new ItineraryImport(proposal.days()), replace, Activity.Status.CONFIRMED);
        message.setProposalStatus(ProposalStatus.CONFIRMED);
        messages.save(message);
        return result;
    }

    /** Voyage créé depuis une proposition : dates provisoires (dans 30 jours), à ajuster ensuite par l'utilisateur. */
    private com.tripplanner.trip.dto.TripDto createTripFrom(AiProposal p) {
        int days = Math.max(1, p.days() == null ? 1 : p.days().size());
        java.time.LocalDate start = java.time.LocalDate.now().plusDays(30);
        String destination = p.destination() != null && !p.destination().isBlank() ? p.destination() : "Destination";
        String title = p.title() != null && !p.title().isBlank() ? p.title() : destination;
        java.math.BigDecimal budget = p.estimatedBudget() != null && p.estimatedBudget().signum() >= 0 ? p.estimatedBudget() : null;
        TripRequest request = new TripRequest(title.length() > 255 ? title.substring(0, 255) : title,
                destination.length() > 255 ? destination.substring(0, 255) : destination,
                start, start.plusDays(days - 1L), 1, budget, Currency.MAD, "Voyage créé avec l'assistant IA");
        return tripService.createTrip(request, tripAccess.currentUserId());
    }

    public void dismiss(Long messageId) {
        AiMessage message = messages.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message introuvable"));
        ownedConversation(message.getConversationId());
        if (message.getProposalStatus() == ProposalStatus.PENDING) {
            message.setProposalStatus(ProposalStatus.DISMISSED);
            messages.save(message);
        }
    }

    // ------------------------------------------------------------ historique

    public List<ConversationDto> listConversations() {
        return conversations.findByUserIdOrderByUpdatedAtDesc(tripAccess.currentUserId()).stream()
                .map(c -> new ConversationDto(c.getId(), c.getTripId(), c.getTitle(), c.getUpdatedAt())).toList();
    }

    public List<MessageDto> history(Long conversationId) {
        ownedConversation(conversationId);
        return messages.findByConversationIdOrderByIdAsc(conversationId).stream().map(this::toDto).toList();
    }

    public void deleteConversation(Long conversationId) {
        conversations.delete(ownedConversation(conversationId));
    }

    // ------------------------------------------------------------ interne

    /** Appelle le moteur ; les erreurs réseau deviennent un message clair (502), jamais une exception technique brute. */
    private JsonNode callEngine(java.util.function.Supplier<JsonNode> call, String destination) {
        try {
            return call.get();
        } catch (AiEngineException e) {
            if ("CITY_NOT_FOUND".equals(e.getCode())) {
                throw new IllegalArgumentException("Je n'ai pas encore de données sur « " + destination
                        + " ». Choisissez une ville connue de l'assistant (ex. Marrakech, Casablanca, Paris, Rome…).");
            }
            throw e;
        }
    }

    /** Écrit la conversation et les deux messages une fois la réponse obtenue. */
    private ChatResponse store(Long conversationId, Long tripId, String displayText, AiResult ai, JsonNode newContext, List<String> suggestions) {
        Long userId = tripAccess.currentUserId();
        AiConversation conversation = conversationId != null
                ? ownedConversation(conversationId)
                : conversations.save(new AiConversation(userId, tripId, title(displayText)));
        if (conversation.getTripId() == null && tripId != null) conversation.setTripId(tripId);
        if (newContext != null && newContext.isObject()) conversation.setContextJson(newContext.toString());
        messages.save(new AiMessage(conversation.getId(), Role.USER, displayText));
        AiMessage reply = new AiMessage(conversation.getId(), Role.ASSISTANT, ai.reply());
        if (ai.proposal() != null) reply.attachProposal(writeProposal(ai.proposal()));
        reply = messages.save(reply);
        conversations.save(conversation);   // met à jour updatedAt (tri de l'historique)
        return new ChatResponse(conversation.getId(), toDto(reply), suggestions);
    }

    private Map<String, Object> loadContext(AiConversation conversation) {
        if (conversation == null || conversation.getContextJson() == null) return new LinkedHashMap<>();
        try {
            return mapper.readValue(conversation.getContextJson(), new TypeReference<LinkedHashMap<String, Object>>() { });
        } catch (JsonProcessingException e) {
            return new LinkedHashMap<>();                 // contexte corrompu : on repart d'un contexte vide plutôt que d'échouer
        }
    }

    /** Ville, durée, devise et budget du voyage, et son programme actuel (sauf si une proposition non enregistrée est en cours de discussion). */
    private void seedFromTrip(Map<String, Object> context, Long tripId, AiConversation conversation) {
        TripInfo trip = tripAccess.getTrip(tripId);
        context.putIfAbsent("city", trip.destination());
        int days = daysOf(trip);
        if (days > 0) context.putIfAbsent("days", days);
        context.putIfAbsent("currency", trip.currency().name());
        if (trip.budget() != null && trip.budget().signum() > 0) context.putIfAbsent("budget_amount", trip.budget());
        Map<String, Object> current = currentItinerary(conversation, tripId);
        if (current != null) context.put("itinerary", current);
    }

    /** Proposition en attente de la conversation, sinon programme enregistré du voyage, sinon null. */
    private Map<String, Object> currentItinerary(AiConversation conversation, Long tripId) {
        if (conversation != null) {
            List<AiMessage> last = messages.findTop12ByConversationIdOrderByIdDesc(conversation.getId());
            for (AiMessage m : last) {
                if (m.getProposalJson() != null && m.getProposalStatus() == ProposalStatus.PENDING) {
                    return mapper.convertValue(readProposal(m.getProposalJson()), new TypeReference<LinkedHashMap<String, Object>>() { });
                }
            }
        }
        if (tripId == null) return null;
        TripInfo trip = tripAccess.getTrip(tripId);
        ItineraryResponse saved = itineraryService.getItinerary(tripId);
        return EngineItineraryMapper.toEngine(saved, trip.destination());
    }

    private List<Map<String, String>> history(Long conversationId, int limit) {
        List<AiMessage> last = new ArrayList<>(messages.findTop12ByConversationIdOrderByIdDesc(conversationId));
        Collections.reverse(last);
        List<AiMessage> window = last.size() > limit ? last.subList(last.size() - limit, last.size()) : last;
        return window.stream().map(m -> Map.of("role", m.getRole() == Role.USER ? "user" : "assistant",
                "content", m.getContent() == null ? "" : (m.getContent().length() > 4000 ? m.getContent().substring(0, 4000) : m.getContent()))).toList();
    }

    String toValidatorJson(String reply, JsonNode itinerary, boolean replaceExisting) {
        ObjectNode root = mapper.createObjectNode();
        root.put("reply", reply);
        root.put("replaceExisting", replaceExisting);
        if (itinerary != null && itinerary.isObject()) root.set("itinerary", itinerary);
        else root.putNull("itinerary");
        return root.toString();
    }

    private AiConversation ownedConversation(Long id) {
        AiConversation c = conversations.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation introuvable"));
        if (!c.getUserId().equals(tripAccess.currentUserId())) {
            throw new ForbiddenException("Cette conversation ne vous appartient pas");
        }
        return c;
    }

    private MessageDto toDto(AiMessage m) {
        return MessageDto.of(m, m.getProposalJson() == null ? null : readProposal(m.getProposalJson()));
    }

    private String writeProposal(AiProposal p) {
        try {
            return mapper.writeValueAsString(p);
        } catch (JsonProcessingException e) {
            throw new AiServiceException("Impossible d'enregistrer la proposition");
        }
    }

    private AiProposal readProposal(String json) {
        try {
            return mapper.readValue(json, AiProposal.class);
        } catch (JsonProcessingException e) {
            throw new AiServiceException("Proposition illisible");
        }
    }

    private static String generationText(String destination, int days, java.math.BigDecimal budget, Object currency, GenerateRequest r) {
        StringBuilder sb = new StringBuilder("Génère un programme de ").append(days).append(days > 1 ? " jours" : " jour").append(" à ").append(destination);
        if (budget != null && budget.signum() > 0) sb.append(", budget ").append(budget.stripTrailingZeros().toPlainString()).append(' ').append("MAD".equals(String.valueOf(currency)) ? "DH" : currency);
        if (r.travelers() != null && r.travelers() > 1) sb.append(", ").append(r.travelers()).append(" voyageurs");
        if (r.preferences() != null && !r.preferences().isEmpty()) sb.append(", préférences : ").append(String.join(", ", r.preferences()));
        return sb.toString();
    }

    private static int daysOf(TripInfo trip) {
        if (trip == null || trip.startDate() == null || trip.endDate() == null) return 0;
        return (int) java.time.temporal.ChronoUnit.DAYS.between(trip.startDate(), trip.endDate()) + 1;
    }

    private static String title(String text) {
        String t = text.strip().replace('\n', ' ');
        return t.length() > 60 ? t.substring(0, 60) + "…" : t;
    }
}
