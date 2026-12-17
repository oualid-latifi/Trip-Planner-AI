package com.tripplanner.expense.entity;

import com.tripplanner.common.entity.BaseEntity;
import jakarta.persistence.*;

import java.math.BigDecimal;

/**
 * Part d'une dépense attribuée à un participant, exprimée dans la devise du voyage.
 * Solde d'une personne = Total payé − Somme de ses parts.
 */
@Entity
@Table(name = "expense_shares",
       uniqueConstraints = @UniqueConstraint(name = "uk_expense_shares_expense_user",
                                             columnNames = {"expense_id", "user_id"}))
public class ExpenseShare extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "expense_id", nullable = false)
    private Expense expense;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "share_amount", nullable = false, precision = 12, scale = 2)
    private BigDecimal shareAmount;

    protected ExpenseShare() { }

    public ExpenseShare(Long userId, BigDecimal shareAmount) {
        this.userId = userId;
        this.shareAmount = shareAmount;
    }

    public Expense getExpense() { return expense; }
    void setExpense(Expense expense) { this.expense = expense; }
    public Long getUserId() { return userId; }
    public BigDecimal getShareAmount() { return shareAmount; }
    void setShareAmount(BigDecimal shareAmount) { this.shareAmount = shareAmount; }
}
