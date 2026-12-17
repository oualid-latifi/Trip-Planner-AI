package com.tripplanner.expense.service;

import com.tripplanner.common.enums.Currency;
import com.tripplanner.currency.service.CurrencyService;
import com.tripplanner.expense.dto.ExpenseDtos.*;
import com.tripplanner.expense.repository.ExpenseRepository;
import com.tripplanner.expense.repository.ExpenseShareRepository;
import com.tripplanner.itinerary.repository.ActivityRepository;
import com.tripplanner.itinerary.service.TripAccessService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * Suivi du budget (cahier des charges §4.6) :
 * total dépensé, budget restant, statistiques par catégorie et alertes de dépassement.
 */
@Service
public class BudgetService {

    /** Seuil d'alerte préventive (en % du budget consommé). */
    static final double WARNING_THRESHOLD = 80.0;

    private final ExpenseRepository expenseRepository;
    private final ExpenseShareRepository shareRepository;
    private final ActivityRepository activityRepository;
    private final TripAccessService tripAccess;
    private final CurrencyService currencyService;

    public BudgetService(ExpenseRepository expenseRepository,
                         ExpenseShareRepository shareRepository,
                         ActivityRepository activityRepository,
                         TripAccessService tripAccess,
                         CurrencyService currencyService) {
        this.expenseRepository = expenseRepository;
        this.shareRepository = shareRepository;
        this.activityRepository = activityRepository;
        this.tripAccess = tripAccess;
        this.currencyService = currencyService;
    }

    @Transactional(readOnly = true)
    public BudgetResponse getBudget(Long tripId) {
        tripAccess.requireMember(tripId);
        TripAccessService.TripInfo trip = tripAccess.getTrip(tripId);

        BigDecimal initial = trip.budget().setScale(2, RoundingMode.HALF_UP);
        BigDecimal spent = expenseRepository.sumByTripId(tripId).setScale(2, RoundingMode.HALF_UP);
        BigDecimal remaining = initial.subtract(spent);
        double percentUsed = percent(spent, initial);
        AlertLevel level = alertLevel(spent, initial);

        List<CategoryStat> byCategory = expenseRepository.totalsByCategory(tripId).stream()
                .map(c -> new CategoryStat(c.getCategory(), c.getTotal(), c.getCount(), percent(c.getTotal(), spent)))
                .toList();
        List<DailyStat> byDay = expenseRepository.totalsByDay(tripId).stream()
                .map(d -> new DailyStat(d.getDate(), d.getTotal()))
                .toList();

        return new BudgetResponse(tripId, trip.currency(), initial, spent, remaining,
                percentUsed, level == AlertLevel.EXCEEDED, level, alertMessage(level, remaining, trip.currency()),
                activityRepository.sumConfirmedEstimatedCost(tripId),
                expenseRepository.countByTripId(tripId), byCategory, byDay);
    }

    /** Synthèse de tous les voyages de l'utilisateur connecté (onglet Dépenses). */
    @Transactional(readOnly = true)
    public List<TripBudgetSummary> getOverview() {
        Long userId = tripAccess.currentUserId();
        return tripAccess.currentUserTripIds().stream()
                .map(tripAccess::getTrip)
                .map(trip -> {
                    BigDecimal initial = trip.budget().setScale(2, RoundingMode.HALF_UP);
                    BigDecimal spent = expenseRepository.sumByTripId(trip.id()).setScale(2, RoundingMode.HALF_UP);
                    BigDecimal paid = sumFor(expenseRepository.totalsPaidByUser(trip.id()), userId);
                    BigDecimal share = sumFor(shareRepository.totalsShareByUser(trip.id()), userId);
                    return new TripBudgetSummary(trip.id(), trip.title(), trip.destination(), trip.startDate(),
                            trip.currency(), initial, spent, initial.subtract(spent),
                            percent(spent, initial), alertLevel(spent, initial), paid.subtract(share));
                })
                .sorted((a, b) -> {
                    if (a.startDate() == null) return 1;
                    if (b.startDate() == null) return -1;
                    return b.startDate().compareTo(a.startDate());
                })
                .toList();
    }

    public ConversionResponse convert(BigDecimal amount, Currency from, Currency to) {
        return new ConversionResponse(amount, from, to,
                currencyService.rate(from, to), currencyService.convert(amount, from, to));
    }

    // ------------------------------------------------------------------ Calculs

    static AlertLevel alertLevel(BigDecimal spent, BigDecimal budget) {
        if (budget.signum() <= 0) return AlertLevel.OK;
        if (spent.compareTo(budget) > 0) return AlertLevel.EXCEEDED;
        return percent(spent, budget) >= WARNING_THRESHOLD ? AlertLevel.WARNING : AlertLevel.OK;
    }

    static double percent(BigDecimal part, BigDecimal total) {
        if (total == null || total.signum() == 0 || part == null) return 0.0;
        return part.multiply(BigDecimal.valueOf(100))
                .divide(total, 1, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private static String alertMessage(AlertLevel level, BigDecimal remaining, Currency currency) {
        return switch (level) {
            case EXCEEDED -> "Budget dépassé de " + remaining.negate().toPlainString() + " " + currency;
            case WARNING -> "Attention : il ne reste que " + remaining.toPlainString() + " " + currency;
            case OK -> null;
        };
    }

    private static BigDecimal sumFor(List<ExpenseRepository.UserTotal> totals, Long userId) {
        return totals.stream()
                .filter(t -> userId.equals(t.getUserId()))
                .map(ExpenseRepository.UserTotal::getTotal)
                .findFirst()
                .orElse(BigDecimal.ZERO);
    }
}
