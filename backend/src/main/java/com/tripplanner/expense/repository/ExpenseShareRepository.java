package com.tripplanner.expense.repository;

import com.tripplanner.expense.entity.ExpenseShare;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ExpenseShareRepository extends JpaRepository<ExpenseShare, Long> {

    List<ExpenseShare> findByExpenseId(Long expenseId);

    /** Part personnelle cumulée de chaque participant sur un voyage. */
    @Query("select s.userId as userId, sum(s.shareAmount) as total "
         + "from ExpenseShare s where s.expense.tripId = :tripId group by s.userId")
    List<ExpenseRepository.UserTotal> totalsShareByUser(@Param("tripId") Long tripId);
}
