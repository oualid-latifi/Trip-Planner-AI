package com.tripplanner.ai.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripplanner.ai.dto.AiDtos.*;
import com.tripplanner.ai.entity.AiConversation;
import com.tripplanner.ai.entity.AiMessage;
import com.tripplanner.ai.entity.AiMessage.ProposalStatus;
import com.tripplanner.ai.entity.AiMessage.Role;
import com.tripplanner.ai.repository.AiConversationRepository;
import com.tripplanner.ai.repository.AiMessageRepository;
import com.tripplanner.ai.service.GeminiClient.Turn;
import com.tripplanner.common.exception.AiServiceException;
import com.tripplanner.common.exception.ConflictException;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryImport;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryResponse;
import com.tripplanner.itinerary.entity.Activity;
import com.tripplanner.itinerary.service.ItineraryService;
import com.tripplanner.itinerary.service.TripAccessService;
import com.tripplanner.itinerary.service.TripAccessService.TripInfo;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Orchestration IA (§5.5) : droits → contexte → Gemini → validation → historique.
 * Gemini ne touche jamais la base : l'enregistrement se fait ici, après confirmation.
 * Volontairement non transactionnel : aucun appel HTTP ne garde de connexion ouverte.
 */
@Service
public class ItineraryAiService {

    private final GeminiClient gemini;
    private final AiPromptService prompts;
    private final AiResponseValidator validator;
    private final AiConversationRepository conversations;
    private final AiMessageRepository messages;
    private final TripAccessService tripAccess;
    private final ItineraryService itineraryService;
    private final ObjectMapper mapper;

    public ItineraryAiService(GeminiClient gemini, AiPromptService prompts, AiResponseValidator validator,
                              AiConversationRepository conversations, AiMessageRepository messages,
                              TripAccessService tripAccess, ItineraryService itineraryService,
                              ObjectMapper mapper) {
        this.gemini = gemini;
        this.prompts = prompts;
        this.validator = validator;
        this.conversations = conversations;
        this.messages = messages;
        this.tripAccess = tripAccess;
        this.itineraryService = itineraryService;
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
        if (req.destination() == null && trip == null) throw new IllegalArgumentException("Indiquez la destination");
        GenerateRequest filled = new GenerateRequest(req.tripId(), req.destination(), days, req.startDate(),
                req.budget() != null ? req.budget() : trip != null ? trip.budget() : null, req.currency(),
                req.travelers(), req.tripType(), req.preferences(), req.notes(), req.conversationId());
        String message = prompts.generationMessage(filled, trip);
        return exchange(req.conversationId(), req.tripId(), message, message, days, true);
    }

    public ChatResponse chat(ChatRequest req) {
        if (req.tripId() != null) tripAccess.requireMember(req.tripId());
        return exchange(req.conversationId(), req.tripId(), req.message(), req.message(), null, false);
    }

    public ChatResponse revise(Long tripId, ReviseRequest req) {
        tripAccess.requireEditor(tripId);
        return exchange(req.conversationId(), tripId, req.instruction(),
                prompts.revisionMessage(req.instruction()), null, true);
    }

    /** Idées de destinations selon le budget : pas de conversation ni d'écriture en base. */
    public List<DestinationSuggestion> suggestDestinations(SuggestRequest req) {
        tripAccess.currentUserId();                    // authentification requise
        List<Turn> turns = List.of(new Turn("user", prompts.destinationsMessage(req)));
        try {
            return validator.parseDestinations(gemini.generateJson(prompts.destinationsSystemPrompt(), turns));
        } catch (AiServiceException first) {
            if (!first.getMessage().contains("IA")) throw first;       // erreur réseau/quota : pas de nouvelle tentative
            return validator.parseDestinations(gemini.generateJson(prompts.destinationsSystemPrompt(), turns));
        }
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
        if (conversation.getTripId() == null) {
            throw new IllegalArgumentException("Associez la conversation à un voyage avant d'enregistrer");
        }
        AiProposal proposal = readProposal(message.getProposalJson());
        boolean replace = req != null && req.replace() != null ? req.replace() : false;
        // importItinerary revérifie les droits d'édition (le Backend reste l'unique accès à la base)
        ItineraryResponse result = itineraryService.importItinerary(conversation.getTripId(),
                new ItineraryImport(proposal.days()), replace, Activity.Status.CONFIRMED);
        message.setProposalStatus(ProposalStatus.CONFIRMED);
        messages.save(message);
        return result;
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

    private ChatResponse exchange(Long conversationId, Long tripId, String displayText, String promptText,
                                  Integer expectedDays, boolean requireItinerary) {
        Long userId = tripAccess.currentUserId();
        AiConversation conversation = conversationId != null
                ? ownedConversation(conversationId)
                : conversations.save(new AiConversation(userId, tripId, title(displayText)));
        if (conversation.getTripId() == null && tripId != null) {
            conversation.setTripId(tripId);
            conversations.save(conversation);
        }
        Long effectiveTripId = conversation.getTripId();

        List<Turn> turns = new ArrayList<>(history(conversation.getId(), 10));
        if (effectiveTripId != null) {
            TripInfo trip = tripAccess.getTrip(effectiveTripId);
            ItineraryResponse current = itineraryService.getItinerary(effectiveTripId);
            turns.add(0, new Turn("user", prompts.tripContext(trip, current)));
            if (turns.size() > 1) turns.add(1, new Turn("model", "{\"reply\":\"Contexte reçu.\",\"itinerary\":null}"));
        }
        turns.add(new Turn("user", promptText));
        messages.save(new AiMessage(conversation.getId(), Role.USER, displayText));

        AiResult result = callWithRetry(turns, expectedDays, requireItinerary);

        AiMessage reply = new AiMessage(conversation.getId(), Role.ASSISTANT, result.reply());
        if (result.proposal() != null) reply.attachProposal(writeProposal(result.proposal()));
        reply = messages.save(reply);
        conversations.save(conversation);   // met à jour updatedAt (tri de l'historique)
        return new ChatResponse(conversation.getId(), toDto(reply));
    }

    /** Une seconde tentative est faite si la réponse est invalide (JSON incomplet, mauvais nombre de jours). */
    private AiResult callWithRetry(List<Turn> turns, Integer expectedDays, boolean requireItinerary) {
        try {
            return validator.parse(gemini.generateJson(prompts.systemPrompt(), turns), expectedDays, requireItinerary);
        } catch (AiServiceException first) {
            if (!first.getMessage().contains("IA") && !first.getMessage().contains("itinéraire")) throw first;
            List<Turn> retry = new ArrayList<>(turns);
            retry.add(new Turn("user", "Ta réponse précédente était invalide (" + first.getMessage()
                    + "). Renvoie uniquement le JSON demandé, conforme aux règles."));
            return validator.parse(gemini.generateJson(prompts.systemPrompt(), retry), expectedDays, requireItinerary);
        }
    }

    private List<Turn> history(Long conversationId, int limit) {
        List<AiMessage> last = new ArrayList<>(messages.findTop12ByConversationIdOrderByIdDesc(conversationId));
        Collections.reverse(last);
        List<AiMessage> window = last.size() > limit ? last.subList(last.size() - limit, last.size()) : last;
        return window.stream()
                .map(m -> new Turn(m.getRole() == Role.USER ? "user" : "model", m.getContent())).toList();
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

    private static int daysOf(TripInfo trip) {
        if (trip == null || trip.startDate() == null || trip.endDate() == null) return 0;
        return (int) java.time.temporal.ChronoUnit.DAYS.between(trip.startDate(), trip.endDate()) + 1;
    }

    private static String title(String text) {
        String t = text.strip().replace('\n', ' ');
        return t.length() > 60 ? t.substring(0, 60) + "…" : t;
    }
}
