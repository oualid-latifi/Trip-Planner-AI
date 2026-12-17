package com.tripplanner.expense.controller;

import com.tripplanner.common.enums.Currency;
import com.tripplanner.common.response.ApiResponse;
import com.tripplanner.currency.service.CurrencyService;
import com.tripplanner.expense.dto.ExpenseDtos.BudgetResponse;
import com.tripplanner.expense.dto.ExpenseDtos.ConversionResponse;
import com.tripplanner.expense.dto.ExpenseDtos.TripBudgetSummary;
import com.tripplanner.expense.service.BudgetService;
import jakarta.validation.constraints.PositiveOrZero;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@Validated
public class BudgetController {

    private final BudgetService budgetService;
    private final CurrencyService currencyService;

    public BudgetController(BudgetService budgetService, CurrencyService currencyService) {
        this.budgetService = budgetService;
        this.currencyService = currencyService;
    }

    @GetMapping("/trips/{tripId}/budget")
    public ApiResponse<BudgetResponse> getBudget(@PathVariable Long tripId) {
        return ApiResponse.ok(budgetService.getBudget(tripId));
    }

    /** Synthèse budgétaire de tous les voyages de l'utilisateur connecté. */
    @GetMapping("/budget/overview")
    public ApiResponse<List<TripBudgetSummary>> overview() {
        return ApiResponse.ok(budgetService.getOverview());
    }

    @GetMapping("/currency/rates")
    public ApiResponse<Map<Currency, BigDecimal>> rates() {
        return ApiResponse.ok(currencyService.ratesToMad());
    }

    @GetMapping("/currency/convert")
    public ApiResponse<ConversionResponse> convert(@RequestParam @PositiveOrZero BigDecimal amount,
                                                   @RequestParam Currency from,
                                                   @RequestParam Currency to) {
        return ApiResponse.ok(budgetService.convert(amount, from, to));
    }
}
