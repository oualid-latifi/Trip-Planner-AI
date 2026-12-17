package com.tripplanner.expense.repository;

import com.tripplanner.common.enums.ExpenseCategory;
import com.tripplanner.expense.entity.Expense;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    /** Projection : total par catégorie. */
    interface CategoryTotal {
        ExpenseCategory getCategory();
        BigDecimal getTotal();
        Long getCount();
    }

    /** Projection : total par participant. */
    interface UserTotal {
        Long getUserId();
        BigDecimal getTotal();
    }

    /** Projection : total par jour. */
    interface DailyTotal {
        LocalDate getDate();
        BigDecimal getTotal();
    }

    @EntityGraph(attributePaths = "shares")
    List<Expense> findByTripIdOrderByExpenseDateDescIdDesc(Long tripId);

    @EntityGraph(attributePaths = "shares")
    List<Expense> findByTripIdAndCategoryOrderByExpenseDateDescIdDesc(Long tripId, ExpenseCategory category);

    @EntityGraph(attributePaths = "shares")
    Optional<Expense> findWithSharesById(Long id);

    /** Prévention des doublons : même titre, montant, date et payeur ({@code excludeId} = -1 en création). */
    @Query("select count(e) > 0 from Expense e where e.tripId = :tripId "
         + "and lower(e.title) = lower(:title) and e.amount = :amount "
         + "and e.expenseDate = :date and e.paidBy = :paidBy "
         + "and e.id <> :excludeId")
    boolean existsDuplicate(@Param("tripId") Long tripId,
                            @Param("title") String title,
                            @Param("amount") BigDecimal amount,
                            @Param("date") LocalDate date,
                            @Param("paidBy") Long paidBy,
                            @Param("excludeId") Long excludeId);

    @Query("select coalesce(sum(e.amountInTripCurrency), 0) from Expense e where e.tripId = :tripId")
    BigDecimal sumByTripId(@Param("tripId") Long tripId);

    long countByTripId(Long tripId);

    @Query("select e.category as category, sum(e.amountInTripCurrency) as total, count(e) as count "
         + "from Expense e where e.tripId = :tripId group by e.category order by sum(e.amountInTripCurrency) desc")
    List<CategoryTotal> totalsByCategory(@Param("tripId") Long tripId);

    @Query("select e.expenseDate as date, sum(e.amountInTripCurrency) as total "
         + "from Expense e where e.tripId = :tripId group by e.expenseDate order by e.expenseDate")
    List<DailyTotal> totalsByDay(@Param("tripId") Long tripId);

    @Query("select e.paidBy as userId, sum(e.amountInTripCurrency) as total "
         + "from Expense e where e.tripId = :tripId group by e.paidBy")
    List<UserTotal> totalsPaidByUser(@Param("tripId") Long tripId);
}
