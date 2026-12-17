package com.tripplanner.itinerary.controller;

import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.export.service.PdfExportService;
import com.tripplanner.itinerary.dto.ItineraryDtos.*;
import com.tripplanner.itinerary.service.ActivityService;
import com.tripplanner.itinerary.service.ItineraryService;
import jakarta.validation.Valid;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * API du module Itinéraire : programme quotidien, journées, activités, carte et export PDF.
 */
@RestController
@RequestMapping("/api")
public class ActivityController {

    private final ActivityService activityService;
    private final ItineraryService itineraryService;
    private final PdfExportService pdfExportService;
    private final com.tripplanner.itinerary.service.PhotoStorageService photoStorage;

    public ActivityController(ActivityService activityService,
                              ItineraryService itineraryService,
                              PdfExportService pdfExportService,
                              com.tripplanner.itinerary.service.PhotoStorageService photoStorage) {
        this.photoStorage = photoStorage;
        this.activityService = activityService;
        this.itineraryService = itineraryService;
        this.pdfExportService = pdfExportService;
    }

    // ------------------------------------------------------------------ Programme et journées

    @GetMapping("/trips/{tripId}/itinerary")
    public ApiResponse<ItineraryResponse> getItinerary(@PathVariable Long tripId) {
        return ApiResponse.ok(itineraryService.getItinerary(tripId));
    }

    @PostMapping("/trips/{tripId}/itinerary/days")
    public ResponseEntity<ApiResponse<DayResponse>> createDay(@PathVariable Long tripId,
                                                              @Valid @RequestBody DayRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(itineraryService.createDay(tripId, request)));
    }

    @PutMapping("/itinerary/days/{dayId}")
    public ApiResponse<DayResponse> updateDay(@PathVariable Long dayId, @Valid @RequestBody DayRequest request) {
        return ApiResponse.ok(itineraryService.updateDay(dayId, request));
    }

    @DeleteMapping("/itinerary/days/{dayId}")
    public ResponseEntity<Void> deleteDay(@PathVariable Long dayId) {
        itineraryService.deleteDay(dayId);
        return ResponseEntity.noContent().build();
    }

    // ------------------------------------------------------------------ Activités

    @PostMapping("/trips/{tripId}/activities")
    public ResponseEntity<ApiResponse<ActivityResponse>> create(@PathVariable Long tripId,
                                                                @Valid @RequestBody ActivityRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(activityService.create(tripId, request)));
    }

    @GetMapping("/activities/{id}")
    public ApiResponse<ActivityResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(activityService.get(id));
    }

    @PutMapping("/activities/{id}")
    public ApiResponse<ActivityResponse> update(@PathVariable Long id, @Valid @RequestBody ActivityRequest request) {
        return ApiResponse.ok(activityService.update(id, request));
    }

    @DeleteMapping("/activities/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        activityService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/trips/{tripId}/activities/reorder")
    public ApiResponse<List<ActivityResponse>> reorder(@PathVariable Long tripId,
                                                       @Valid @RequestBody ReorderRequest request) {
        return ApiResponse.ok(activityService.reorder(tripId, request));
    }

    @PostMapping(value = "/activities/{id}/photo", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<ActivityResponse> uploadPhoto(@PathVariable Long id,
                                                     @RequestParam("file") org.springframework.web.multipart.MultipartFile file)
            throws java.io.IOException {
        activityService.get(id);                      // 404 / 403 avant d'écrire sur le disque
        String url = photoStorage.store(file.getBytes());
        try {
            return ApiResponse.ok(activityService.setPhoto(id, url, photoStorage));
        } catch (RuntimeException e) {
            photoStorage.delete(url);                 // pas de fichier orphelin si l'accès est refusé
            throw e;
        }
    }

    @PostMapping("/activities/{id}/accept")
    public ApiResponse<ActivityResponse> acceptSuggestion(@PathVariable Long id) {
        return ApiResponse.ok(activityService.acceptSuggestion(id));
    }

    @PostMapping("/activities/{id}/reject")
    public ResponseEntity<Void> rejectSuggestion(@PathVariable Long id) {
        activityService.rejectSuggestion(id);
        return ResponseEntity.noContent().build();
    }

    // ------------------------------------------------------------------ Carte et export

    @GetMapping("/trips/{tripId}/map")
    public ApiResponse<MapResponse> getMap(@PathVariable Long tripId) {
        return ApiResponse.ok(itineraryService.getMapData(tripId));
    }

    @GetMapping(value = "/trips/{tripId}/itinerary/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> exportPdf(@PathVariable Long tripId) {
        byte[] pdf = pdfExportService.exportItinerary(tripId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("programme-voyage-" + tripId + ".pdf").build().toString())
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }
}
