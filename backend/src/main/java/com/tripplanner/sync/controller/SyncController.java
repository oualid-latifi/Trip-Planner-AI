package com.tripplanner.sync.controller;

import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.sync.dto.SyncDtos.PushRequest;
import com.tripplanner.sync.dto.SyncDtos.Snapshot;
import com.tripplanner.sync.dto.SyncDtos.SyncResult;
import com.tripplanner.sync.service.SyncService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sync")
public class SyncController {

    private final SyncService service;

    public SyncController(SyncService service) {
        this.service = service;
    }

    /** Instantané des voyages accessibles (itinéraire, dépenses, budget) pour le stockage local. */
    @GetMapping("/pull")
    public ApiResponse<Snapshot> pull() {
        return ApiResponse.ok(service.pull());
    }

    /** Applique les modifications faites hors ligne ; un résultat par modification. */
    @PostMapping("/push")
    public ApiResponse<List<SyncResult>> push(@Valid @RequestBody PushRequest request) {
        return ApiResponse.ok(service.push(request));
    }
}
