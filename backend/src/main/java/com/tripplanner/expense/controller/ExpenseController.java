package com.tripplanner.expense.controller;

import com.tripplanner.common.enums.ExpenseCategory;
import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.expense.dto.ExpenseDtos.ExpenseRequest;
import com.tripplanner.expense.dto.ExpenseDtos.ExpenseResponse;
import com.tripplanner.expense.dto.ExpenseDtos.Participant;
import com.tripplanner.expense.service.ExpenseService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ExpenseController {

    private final ExpenseService expenseService;

    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    @PostMapping("/trips/{tripId}/expenses")
    public ResponseEntity<ApiResponse<ExpenseResponse>> create(@PathVariable Long tripId,
                                                               @Valid @RequestBody ExpenseRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(expenseService.create(tripId, request)));
    }

    @GetMapping("/trips/{tripId}/expenses")
    public ApiResponse<List<ExpenseResponse>> list(@PathVariable Long tripId,
                                                   @RequestParam(required = false) ExpenseCategory category) {
        return ApiResponse.ok(expenseService.list(tripId, category));
    }

    /** Participants pouvant payer ou partager une dépense. */
    @GetMapping("/trips/{tripId}/expenses/participants")
    public ApiResponse<List<Participant>> participants(@PathVariable Long tripId) {
        return ApiResponse.ok(expenseService.participants(tripId));
    }

    @GetMapping("/expenses/{id}")
    public ApiResponse<ExpenseResponse> get(@PathVariable Long id) {
        return ApiResponse.ok(expenseService.get(id));
    }

    @PutMapping("/expenses/{id}")
    public ApiResponse<ExpenseResponse> update(@PathVariable Long id, @Valid @RequestBody ExpenseRequest request) {
        return ApiResponse.ok(expenseService.update(id, request));
    }

    @DeleteMapping("/expenses/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        expenseService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
