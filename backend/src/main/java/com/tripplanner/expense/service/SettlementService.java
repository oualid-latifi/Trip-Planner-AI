package com.tripplanner.expense.service;

import com.tripplanner.expense.dto.ExpenseDtos.Balance;
import com.tripplanner.expense.dto.ExpenseDtos.SettlementResponse;
import com.tripplanner.expense.dto.ExpenseDtos.Transfer;
import com.tripplanner.expense.repository.ExpenseRepository;
import com.tripplanner.expense.repository.ExpenseShareRepository;
import com.tripplanner.itinerary.service.TripAccessService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.*;

/**
 * Calcul des remboursements (cahier des charges §4.8).
 *
 * <p>Solde d'une personne = Total payé − Part personnelle des dépenses.
 * Positif : elle doit recevoir de l'argent ; négatif : elle doit payer ; nul : elle ne doit rien.
 * Les virements proposés minimisent le nombre de transactions par appariement glouton
 * du plus gros débiteur avec le plus gros créancier.
 */
@Service
public class SettlementService {

    private final ExpenseRepository expenseRepository;
    private final ExpenseShareRepository shareRepository;
    private final TripAccessService tripAccess;

    public SettlementService(ExpenseRepository expenseRepository,
                             ExpenseShareRepository shareRepository,
                             TripAccessService tripAccess) {
        this.expenseRepository = expenseRepository;
        this.shareRepository = shareRepository;
        this.tripAccess = tripAccess;
    }

    @Transactional(readOnly = true)
    public SettlementResponse getSettlements(Long tripId) {
        tripAccess.requireMember(tripId);
        TripAccessService.TripInfo trip = tripAccess.getTrip(tripId);

        Map<Long, BigDecimal> paid = toMap(expenseRepository.totalsPaidByUser(tripId));
        Map<Long, BigDecimal> shares = toMap(shareRepository.totalsShareByUser(tripId));

        Map<Long, String> names = new LinkedHashMap<>(tripAccess.participantNames(tripId));
        List<Long> missing = new ArrayList<>();
        paid.keySet().forEach(id -> { if (!names.containsKey(id)) missing.add(id); });
        shares.keySet().forEach(id -> { if (!names.containsKey(id) && !missing.contains(id)) missing.add(id); });
        names.putAll(tripAccess.userNames(missing));

        List<Balance> balances = computeBalances(paid, shares, names);
        List<Transfer> transfers = computeTransfers(balances);
        BigDecimal total = paid.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return new SettlementResponse(tripId, trip.currency(), total, balances, transfers);
    }

    /** Solde de chaque participant, trié du plus créditeur au plus débiteur. */
    public static List<Balance> computeBalances(Map<Long, BigDecimal> paid,
                                                Map<Long, BigDecimal> shares,
                                                Map<Long, String> names) {
        Set<Long> userIds = new LinkedHashSet<>(names.keySet());
        userIds.addAll(paid.keySet());
        userIds.addAll(shares.keySet());

        List<Balance> balances = new ArrayList<>();
        for (Long userId : userIds) {
            BigDecimal totalPaid = paid.getOrDefault(userId, BigDecimal.ZERO).setScale(2);
            BigDecimal share = shares.getOrDefault(userId, BigDecimal.ZERO).setScale(2);
            balances.add(new Balance(userId, names.get(userId), totalPaid, share, totalPaid.subtract(share)));
        }
        balances.sort(Comparator.comparing(Balance::balance).reversed()
                .thenComparing(b -> b.name() == null ? "" : b.name()));
        return balances;
    }

    /** Virements minimaux pour solder les comptes : le débiteur paie le créancier. */
    public static List<Transfer> computeTransfers(List<Balance> balances) {
        // Calcul en centimes pour éviter toute dérive d'arrondi
        record Account(Long userId, String name, long[] cents) { }

        Deque<Account> creditors = new ArrayDeque<>();
        Deque<Account> debtors = new ArrayDeque<>();
        balances.stream()
                .sorted(Comparator.comparing((Balance b) -> b.balance().abs()).reversed())
                .forEach(b -> {
                    long cents = b.balance().movePointRight(2).longValue();
                    if (cents > 0) creditors.add(new Account(b.userId(), b.name(), new long[]{cents}));
                    else if (cents < 0) debtors.add(new Account(b.userId(), b.name(), new long[]{-cents}));
                });

        List<Transfer> transfers = new ArrayList<>();
        while (!creditors.isEmpty() && !debtors.isEmpty()) {
            Account creditor = creditors.peekFirst();
            Account debtor = debtors.peekFirst();
            long amount = Math.min(creditor.cents()[0], debtor.cents()[0]);
            transfers.add(new Transfer(debtor.userId(), debtor.name(), creditor.userId(), creditor.name(),
                    BigDecimal.valueOf(amount, 2)));
            creditor.cents()[0] -= amount;
            debtor.cents()[0] -= amount;
            if (creditor.cents()[0] == 0) creditors.pollFirst();
            if (debtor.cents()[0] == 0) debtors.pollFirst();
        }
        return transfers;
    }

    private static Map<Long, BigDecimal> toMap(List<ExpenseRepository.UserTotal> totals) {
        Map<Long, BigDecimal> map = new HashMap<>();
        totals.forEach(t -> map.put(t.getUserId(), t.getTotal() != null ? t.getTotal() : BigDecimal.ZERO));
        return map;
    }
}
