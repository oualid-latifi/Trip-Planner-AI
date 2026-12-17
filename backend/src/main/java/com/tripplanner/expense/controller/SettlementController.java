package com.tripplanner.expense.controller;

import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.expense.dto.ExpenseDtos.SettlementResponse;
import com.tripplanner.expense.service.SettlementService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class SettlementController {

    private final SettlementService settlementService;

    public SettlementController(SettlementService settlementService) {
        this.settlementService = settlementService;
    }

    /** Soldes de chaque participant et virements à effectuer pour équilibrer les comptes. */
    @GetMapping("/trips/{tripId}/settlements")
    public ApiResponse<SettlementResponse> getSettlements(@PathVariable Long tripId) {
        return ApiResponse.ok(settlementService.getSettlements(tripId));
    }
}
