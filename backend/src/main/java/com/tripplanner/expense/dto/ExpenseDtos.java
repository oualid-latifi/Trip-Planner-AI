package com.tripplanner.expense.dto;

import com.tripplanner.common.enums.Currency;
import com.tripplanner.common.enums.ExpenseCategory;
import com.tripplanner.expense.entity.Expense;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** DTO des modules Dépenses, Budget et Remboursements. */
public final class ExpenseDtos {

    private ExpenseDtos() { }

    // ------------------------------------------------------------------ Dépenses

    /**
     * Création / modification d'une dépense.
     * <ul>
     *   <li>EQUAL : partagée à parts égales entre {@code participantIds} (tous les participants si vide)</li>
     *   <li>CUSTOM : {@code shares} donne la part de chacun, dans la devise du voyage ; la somme doit
     *       être égale au montant converti</li>
     * </ul>
     * {@code currency} vaut la devise du voyage, {@code expenseDate} aujourd'hui
     * et {@code paidBy} l'utilisateur connecté lorsqu'ils sont absents.
     */
    public record ExpenseRequest(
            @NotBlank @Size(max = 200) String title,
            @NotNull @Positive @Digits(integer = 10, fraction = 2) BigDecimal amount,
            Currency currency,
            @NotNull ExpenseCategory category,
            LocalDate expenseDate,
            Long paidBy,
            @Size(max = 2000) String description,
            Expense.SplitType splitType,
            List<Long> participantIds,
            List<@Valid ShareRequest> shares) { }

    public record ShareRequest(@NotNull Long userId,
                               @NotNull @PositiveOrZero @Digits(integer = 10, fraction = 2) BigDecimal amount) { }

    public record ShareResponse(Long userId, String userName, BigDecimal amount) { }

    public record ExpenseResponse(
            Long id, Long tripId, String title,
            BigDecimal amount, Currency currency,
            BigDecimal amountInTripCurrency, Currency tripCurrency,
            ExpenseCategory category, LocalDate expenseDate,
            Long paidBy, String paidByName, String description,
            Expense.SplitType splitType, List<ShareResponse> shares,
            Long createdBy, Instant createdAt, Instant updatedAt) { }

    public record Participant(Long userId, String name) { }

    // ------------------------------------------------------------------ Budget

    public enum AlertLevel { OK, WARNING, EXCEEDED }

    public record CategoryStat(ExpenseCategory category, BigDecimal total, long count, double percent) { }

    public record DailyStat(LocalDate date, BigDecimal total) { }

    /** Budget restant = Budget initial − Total des dépenses. */
    public record BudgetResponse(
            Long tripId, Currency currency,
            BigDecimal initialBudget, BigDecimal totalSpent, BigDecimal remaining,
            double percentUsed, boolean exceeded, AlertLevel alertLevel, String alertMessage,
            BigDecimal estimatedActivitiesCost, long expenseCount,
            List<CategoryStat> byCategory, List<DailyStat> byDay) { }

    /** Synthèse d'un voyage pour l'onglet Dépenses. */
    public record TripBudgetSummary(
            Long tripId, String title, String destination, LocalDate startDate, Currency currency,
            BigDecimal initialBudget, BigDecimal totalSpent, BigDecimal remaining,
            double percentUsed, AlertLevel alertLevel, BigDecimal myBalance) { }

    public record ConversionResponse(BigDecimal amount, Currency from, Currency to,
                                     BigDecimal rate, BigDecimal converted) { }

    // ------------------------------------------------------------------ Remboursements

    /** Solde = Total payé − Part personnelle. Positif : doit recevoir ; négatif : doit payer. */
    public record Balance(Long userId, String name, BigDecimal totalPaid, BigDecimal share, BigDecimal balance) { }

    public record Transfer(Long fromUserId, String fromName, Long toUserId, String toName, BigDecimal amount) { }

    public record SettlementResponse(Long tripId, Currency currency, BigDecimal totalExpenses,
                                     List<Balance> balances, List<Transfer> transfers) { }
}
