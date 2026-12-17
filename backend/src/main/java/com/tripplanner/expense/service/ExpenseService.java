package com.tripplanner.expense.service;

import com.tripplanner.common.enums.Currency;
import com.tripplanner.common.enums.ExpenseCategory;
import com.tripplanner.common.exception.ConflictException;
import com.tripplanner.common.exception.ForbiddenException;
import com.tripplanner.common.exception.ResourceNotFoundException;
import com.tripplanner.currency.service.CurrencyService;
import com.tripplanner.expense.dto.ExpenseDtos.*;
import com.tripplanner.expense.entity.Expense;
import com.tripplanner.expense.entity.ExpenseShare;
import com.tripplanner.expense.repository.ExpenseRepository;
import com.tripplanner.itinerary.service.TripAccessService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tripplanner.common.enums.NotificationType;
import com.tripplanner.websocket.TripEventPublisher;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

/**
 * Ajout, consultation, modification et suppression des dépenses, avec conversion
 * dans la devise du voyage et répartition entre participants.
 */
@Service
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final TripAccessService tripAccess;
    private final CurrencyService currencyService;
    private final TripEventPublisher events;

    public ExpenseService(ExpenseRepository expenseRepository,
                          TripAccessService tripAccess,
                          CurrencyService currencyService,
                          TripEventPublisher events) {
        this.events = events;
        this.expenseRepository = expenseRepository;
        this.tripAccess = tripAccess;
        this.currencyService = currencyService;
    }

    @Transactional(readOnly = true)
    public List<ExpenseResponse> list(Long tripId, ExpenseCategory category) {
        tripAccess.requireMember(tripId);
        Currency tripCurrency = tripAccess.getTrip(tripId).currency();
        List<Expense> expenses = category == null
                ? expenseRepository.findByTripIdOrderByExpenseDateDescIdDesc(tripId)
                : expenseRepository.findByTripIdAndCategoryOrderByExpenseDateDescIdDesc(tripId, category);
        Map<Long, String> names = namesFor(tripId, expenses);
        return expenses.stream().map(e -> toResponse(e, tripCurrency, names)).toList();
    }

    @Transactional(readOnly = true)
    public ExpenseResponse get(Long expenseId) {
        Expense expense = findExpense(expenseId);
        tripAccess.requireMember(expense.getTripId());
        return toResponse(expense);
    }

    /** Tout participant peut enregistrer une dépense. */
    @Transactional
    public ExpenseResponse create(Long tripId, ExpenseRequest request) {
        TripAccessService.Access access = tripAccess.requireMember(tripId);
        Expense expense = new Expense(tripId);
        expense.setCreatedBy(access.userId());
        apply(expense, request, access.userId(), null);
        ExpenseResponse response = toResponse(expenseRepository.save(expense));
        events.publish("EXPENSE_ADDED", tripId, "a ajouté la dépense « " + response.title() + " » ("
                + response.amount().toPlainString() + " " + response.currency() + ")",
                "EXPENSE", response.id(), NotificationType.EXPENSE_ADDED);
        publishIfBudgetExceeded(tripId, response);
        return response;
    }

    /** Alerte les participants lorsque cette dépense fait franchir le budget prévisionnel. */
    private void publishIfBudgetExceeded(Long tripId, ExpenseResponse added) {
        BigDecimal budget = tripAccess.getTrip(tripId).budget();
        if (budget == null || budget.signum() <= 0) return;
        BigDecimal after = expenseRepository.sumByTripId(tripId);
        BigDecimal before = after.subtract(added.amountInTripCurrency());
        if (before.compareTo(budget) <= 0 && after.compareTo(budget) > 0) {
            events.publish("BUDGET_EXCEEDED", tripId, "a fait dépasser le budget du voyage de "
                    + after.subtract(budget).setScale(2, java.math.RoundingMode.HALF_UP).toPlainString(),
                    "TRIP", tripId, NotificationType.BUDGET_EXCEEDED);
        }
    }

    /** Seuls l'auteur, le payeur ou le propriétaire du voyage peuvent modifier une dépense. */
    @Transactional
    public ExpenseResponse update(Long expenseId, ExpenseRequest request) {
        Expense expense = findExpense(expenseId);
        TripAccessService.Access access = tripAccess.requireMember(expense.getTripId());
        requireCanModify(expense, access);
        apply(expense, request, access.userId(), expenseId);
        ExpenseResponse response = toResponse(expenseRepository.saveAndFlush(expense));
        events.publish("EXPENSE_UPDATED", response.tripId(), "a modifié la dépense « " + response.title() + " »",
                "EXPENSE", response.id(), NotificationType.EXPENSE_ADDED);
        return response;
    }

    @Transactional
    public void delete(Long expenseId) {
        Expense expense = findExpense(expenseId);
        TripAccessService.Access access = tripAccess.requireMember(expense.getTripId());
        requireCanModify(expense, access);
        String title = expense.getTitle();
        expenseRepository.delete(expense);
        events.publish("EXPENSE_DELETED", access.userId() == null ? null : expense.getTripId(),
                "a supprimé la dépense « " + title + " »", "EXPENSE", expenseId, NotificationType.EXPENSE_ADDED);
    }

    @Transactional(readOnly = true)
    public List<Participant> participants(Long tripId) {
        tripAccess.requireMember(tripId);
        return tripAccess.participants(tripId).stream()
                .map(p -> new Participant(p.userId(), p.displayName()))
                .toList();
    }

    // ------------------------------------------------------------------ Répartition

    /**
     * Répartit {@code total} à parts égales ; les centimes restants vont aux premiers participants
     * pour que la somme des parts soit exactement égale au total.
     */
    static List<ExpenseShare> splitEqually(BigDecimal total, List<Long> userIds) {
        long totalCents = total.movePointRight(2).setScale(0, RoundingMode.HALF_UP).longValueExact();
        int n = userIds.size();
        long base = totalCents / n;
        long remainder = totalCents % n;
        List<ExpenseShare> shares = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            long cents = base + (i < remainder ? 1 : 0);
            shares.add(new ExpenseShare(userIds.get(i), BigDecimal.valueOf(cents, 2)));
        }
        return shares;
    }

    // ------------------------------------------------------------------ Interne

    private void apply(Expense expense, ExpenseRequest request, Long currentUserId, Long excludeId) {
        Long tripId = expense.getTripId();
        TripAccessService.TripInfo trip = tripAccess.getTrip(tripId);
        Set<Long> participantIds = new LinkedHashSet<>(
                tripAccess.participants(tripId).stream().map(TripAccessService.Participant::userId).toList());

        Long paidBy = request.paidBy() != null ? request.paidBy() : currentUserId;
        if (!participantIds.contains(paidBy)) {
            throw new IllegalArgumentException("Le payeur doit être un participant du voyage");
        }
        LocalDate date = request.expenseDate() != null ? request.expenseDate() : LocalDate.now();
        BigDecimal amount = request.amount().setScale(2, RoundingMode.HALF_UP);
        String title = request.title().trim();

        if (expenseRepository.existsDuplicate(tripId, title, amount, date, paidBy, excludeId != null ? excludeId : -1L)) {
            throw new ConflictException("Une dépense identique existe déjà (même titre, montant, date et payeur)");
        }

        Currency currency = request.currency() != null ? request.currency() : trip.currency();
        BigDecimal converted = currencyService.convert(amount, currency, trip.currency());
        Expense.SplitType splitType = request.splitType() != null ? request.splitType() : Expense.SplitType.EQUAL;

        List<ExpenseShare> shares = switch (splitType) {
            case EQUAL -> {
                List<Long> ids = request.participantIds() == null || request.participantIds().isEmpty()
                        ? new ArrayList<>(participantIds)
                        : request.participantIds().stream().distinct().toList();
                ids.forEach(id -> requireParticipant(participantIds, id));
                yield splitEqually(converted, ids);
            }
            case CUSTOM -> customShares(request, participantIds, converted);
        };

        expense.setTitle(title);
        expense.setAmount(amount);
        expense.setCurrency(currency);
        expense.setAmountInTripCurrency(converted);
        expense.setCategory(request.category());
        expense.setExpenseDate(date);
        expense.setPaidBy(paidBy);
        expense.setDescription(request.description());
        expense.setSplitType(splitType);
        expense.replaceShares(shares);
    }

    private List<ExpenseShare> customShares(ExpenseRequest request, Set<Long> participantIds, BigDecimal total) {
        if (request.shares() == null || request.shares().isEmpty()) {
            throw new IllegalArgumentException("La répartition personnalisée nécessite au moins une part");
        }
        Set<Long> seen = new HashSet<>();
        BigDecimal sum = BigDecimal.ZERO;
        List<ExpenseShare> shares = new ArrayList<>();
        for (ShareRequest share : request.shares()) {
            requireParticipant(participantIds, share.userId());
            if (!seen.add(share.userId())) {
                throw new IllegalArgumentException("Un participant apparaît plusieurs fois dans la répartition");
            }
            BigDecimal amount = share.amount().setScale(2, RoundingMode.HALF_UP);
            sum = sum.add(amount);
            shares.add(new ExpenseShare(share.userId(), amount));
        }
        if (sum.compareTo(total) != 0) {
            throw new IllegalArgumentException("La somme des parts (" + sum
                    + ") doit être égale au montant dans la devise du voyage (" + total + ")");
        }
        return shares;
    }

    private static void requireParticipant(Set<Long> participantIds, Long userId) {
        if (!participantIds.contains(userId)) {
            throw new IllegalArgumentException("L'utilisateur " + userId + " ne participe pas à ce voyage");
        }
    }

    private static void requireCanModify(Expense expense, TripAccessService.Access access) {
        boolean allowed = access.isOwner()
                || access.userId().equals(expense.getCreatedBy())
                || access.userId().equals(expense.getPaidBy());
        if (!allowed) {
            throw new ForbiddenException("Vous ne pouvez modifier que vos propres dépenses");
        }
    }

    private Expense findExpense(Long expenseId) {
        return expenseRepository.findWithSharesById(expenseId)
                .orElseThrow(() -> new ResourceNotFoundException("Dépense introuvable : " + expenseId));
    }

    private ExpenseResponse toResponse(Expense expense) {
        Currency tripCurrency = tripAccess.getTrip(expense.getTripId()).currency();
        return toResponse(expense, tripCurrency, namesFor(expense.getTripId(), List.of(expense)));
    }

    private Map<Long, String> namesFor(Long tripId, List<Expense> expenses) {
        Map<Long, String> names = new HashMap<>(tripAccess.participantNames(tripId));
        List<Long> missing = expenses.stream()
                .flatMap(e -> {
                    List<Long> ids = new ArrayList<>();
                    ids.add(e.getPaidBy());
                    e.getShares().forEach(s -> ids.add(s.getUserId()));
                    return ids.stream();
                })
                .filter(id -> !names.containsKey(id))
                .distinct().toList();
        names.putAll(tripAccess.userNames(missing));
        return names;
    }

    private static ExpenseResponse toResponse(Expense e, Currency tripCurrency, Map<Long, String> names) {
        List<ShareResponse> shares = e.getShares().stream()
                .map(s -> new ShareResponse(s.getUserId(), names.get(s.getUserId()), s.getShareAmount()))
                .toList();
        return new ExpenseResponse(e.getId(), e.getTripId(), e.getTitle(),
                e.getAmount(), e.getCurrency(), e.getAmountInTripCurrency(), tripCurrency,
                e.getCategory(), e.getExpenseDate(), e.getPaidBy(), names.get(e.getPaidBy()),
                e.getDescription(), e.getSplitType(), shares,
                e.getCreatedBy(), e.getCreatedAt(), e.getUpdatedAt());
    }
}
