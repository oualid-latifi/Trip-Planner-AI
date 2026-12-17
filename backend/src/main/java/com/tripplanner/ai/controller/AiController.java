package com.tripplanner.ai.controller;

import com.tripplanner.ai.dto.AiDtos.*;
import com.tripplanner.ai.service.ItineraryAiService;
import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.itinerary.dto.ItineraryDtos.ItineraryResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final ItineraryAiService service;

    public AiController(ItineraryAiService service) {
        this.service = service;
    }

    /** Génère une proposition (non enregistrée tant que l'utilisateur n'a pas confirmé). */
    @PostMapping("/itineraries/generate")
    public ApiResponse<ChatResponse> generate(@Valid @RequestBody GenerateRequest req) {
        return ApiResponse.ok(service.generate(req));
    }

    /** Suggestions de destinations adaptées à un budget. */
    @PostMapping("/destinations/suggest")
    public ApiResponse<List<DestinationSuggestion>> suggest(@Valid @RequestBody SuggestRequest req) {
        return ApiResponse.ok(service.suggestDestinations(req));
    }

    @PostMapping("/chat")
    public ApiResponse<ChatResponse> chat(@Valid @RequestBody ChatRequest req) {
        return ApiResponse.ok(service.chat(req));
    }

    /** {id} = identifiant du voyage dont on révise l'itinéraire. */
    @PostMapping("/itineraries/{id}/revise")
    public ApiResponse<ChatResponse> revise(@PathVariable Long id, @Valid @RequestBody ReviseRequest req) {
        return ApiResponse.ok(service.revise(id, req));
    }

    @PostMapping("/messages/{id}/confirm")
    public ApiResponse<ItineraryResponse> confirm(@PathVariable Long id, @RequestBody(required = false) ConfirmRequest req) {
        return ApiResponse.ok(service.confirm(id, req));
    }

    @PostMapping("/messages/{id}/dismiss")
    public ApiResponse<Void> dismiss(@PathVariable Long id) {
        service.dismiss(id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/conversations")
    public ApiResponse<List<ConversationDto>> conversations() {
        return ApiResponse.ok(service.listConversations());
    }

    @GetMapping("/conversations/{id}/messages")
    public ApiResponse<List<MessageDto>> history(@PathVariable Long id) {
        return ApiResponse.ok(service.history(id));
    }

    @DeleteMapping("/conversations/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.deleteConversation(id);
        return ApiResponse.ok(null);
    }
}
