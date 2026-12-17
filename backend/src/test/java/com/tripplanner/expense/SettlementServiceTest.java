package com.tripplanner.expense;

import com.tripplanner.expense.dto.ExpenseDtos.Balance;
import com.tripplanner.expense.dto.ExpenseDtos.Transfer;
import com.tripplanner.expense.service.SettlementService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SettlementServiceTest {

    private static final long AHMED = 1L, YOUSSEF = 2L, OUALID = 3L;

    private static Map<Long, String> names() {
        Map<Long, String> names = new LinkedHashMap<>();
        names.put(AHMED, "Ahmed");
        names.put(YOUSSEF, "Youssef");
        names.put(OUALID, "Oualid");
        return names;
    }

    /** Exemple du cahier des charges §4.8. */
    @Test
    void exempleCahierDesCharges() {
        Map<Long, BigDecimal> paid = Map.of(AHMED, bd("500"), YOUSSEF, bd("100"), OUALID, bd("300"));
        Map<Long, BigDecimal> shares = Map.of(AHMED, bd("300"), YOUSSEF, bd("300"), OUALID, bd("300"));

        List<Balance> balances = SettlementService.computeBalances(paid, shares, names());

        assertEquals(bd("200.00"), balanceOf(balances, AHMED));
        assertEquals(bd("-200.00"), balanceOf(balances, YOUSSEF));
        assertEquals(bd("0.00"), balanceOf(balances, OUALID));

        List<Transfer> transfers = SettlementService.computeTransfers(balances);
        assertEquals(1, transfers.size());
        Transfer t = transfers.get(0);
        assertEquals(YOUSSEF, t.fromUserId());
        assertEquals(AHMED, t.toUserId());
        assertEquals(bd("200.00"), t.amount());
    }

    @Test
    void participantSansDepenseAUnSoldeNul() {
        List<Balance> balances = SettlementService.computeBalances(Map.of(), Map.of(), names());
        assertEquals(3, balances.size());
        balances.forEach(b -> assertEquals(0, b.balance().signum()));
        assertTrue(SettlementService.computeTransfers(balances).isEmpty());
    }

    @Test
    void plusieursDebiteursEtCreanciersSoldentTousLesComptes() {
        Map<Long, BigDecimal> paid = Map.of(AHMED, bd("900"), YOUSSEF, bd("0"), OUALID, bd("0"));
        Map<Long, BigDecimal> shares = Map.of(AHMED, bd("300"), YOUSSEF, bd("300"), OUALID, bd("300"));

        List<Transfer> transfers = SettlementService.computeTransfers(
                SettlementService.computeBalances(paid, shares, names()));

        assertEquals(2, transfers.size());
        BigDecimal received = transfers.stream()
                .filter(t -> t.toUserId() == AHMED)
                .map(Transfer::amount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        assertEquals(bd("600.00"), received);
    }

    private static BigDecimal balanceOf(List<Balance> balances, long userId) {
        return balances.stream().filter(b -> b.userId() == userId).findFirst().orElseThrow().balance();
    }

    private static BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
