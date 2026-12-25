package com.tripplanner.ai.dto;

import com.tripplanner.ai.entity.AiMessage;
import com.tripplanner.itinerary.dto.ItineraryDtos.DayImport;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class AiDtos {
    private AiDtos() { }

    // ------------------------------------------------------------ Requêtes

    /** Formulaire de génération (cahier des charges §4.3-A). */
    public record GenerateRequest(
            Long tripId,
            @Size(max = 200) String destination,
            @Min(1) @Max(30) Integer days,
            LocalDate startDate,
            @PositiveOrZero BigDecimal budget,
            @Size(min = 3, max = 3) String currency,
            @Min(1) @Max(50) Integer travelers,
            @Size(max = 100) String tripType,
            @Size(max = 10) List<@Size(max = 50) String> preferences,
            @Size(max = 1000) String notes,
            Long conversationId) { }

    public record ChatRequest(Long conversationId, Long tripId,
                              @NotBlank @Size(max = 2000) String message) { }

    public record ReviseRequest(@NotBlank @Size(max = 2000) String instruction, Long conversationId) { }

    /** replace = true remplace le programme existant, sinon ajout aux journées. */
    /** tripId : voyage choisi au moment de confirmer, si la discussion n'était liée à aucun voyage. */
    public record ConfirmRequest(Boolean replace, Long tripId) { }

    /** Suggestions de destinations selon le budget (§4.11). */
    public record SuggestRequest(
            @NotNull @Positive BigDecimal budget,
            @Size(min = 3, max = 3) String currency,
            @Min(1) @Max(30) Integer days,
            @Min(1) @Max(50) Integer travelers,
            @Size(max = 10) List<@Size(max = 50) String> preferences,
            @Size(max = 100) String departureCity,
            @Size(max = 50) String period) { }

    public record DestinationSuggestion(String name, String country, BigDecimal estimatedBudget, String reason) { }

    // ------------------------------------------------------------ Proposition IA

    public record AiProposal(String title, String destination, BigDecimal estimatedBudget,
                             List<DayImport> days) { }

    /** Réponse du moteur IA, validée et normalisée. */
    public record AiResult(String reply, AiProposal proposal, boolean replaceExisting) { }

    // ------------------------------------------------------------ Réponses

    public record MessageDto(Long id, String role, String content, AiProposal proposal,
                             String proposalStatus, Instant createdAt) {
        public static MessageDto of(AiMessage m, AiProposal proposal) {
            return new MessageDto(m.getId(), m.getRole().name(), m.getContent(), proposal,
                    m.getProposalStatus() == null ? null : m.getProposalStatus().name(), m.getCreatedAt());
        }
    }

    /** suggestions = réponses rapides proposées par le moteur pour le dernier message (vide pour l'historique). */
    public record ChatResponse(Long conversationId, MessageDto message, List<String> suggestions) { }

    public record ConversationDto(Long id, Long tripId, String title, Instant updatedAt) { }
}
