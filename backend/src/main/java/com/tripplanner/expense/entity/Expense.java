package com.tripplanner.expense.entity;

import com.tripplanner.common.entity.BaseEntity;
import com.tripplanner.common.enums.Currency;
import com.tripplanner.common.enums.ExpenseCategory;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Dépense d'un voyage : titre, montant, catégorie, date, participant ayant payé,
 * voyage concerné et description facultative (cahier des charges §4.6).
 */
@Entity
@Table(name = "expenses")
public class Expense extends BaseEntity {

    /** EQUAL : partage à parts égales ; CUSTOM : montants saisis par participant. */
    public enum SplitType { EQUAL, CUSTOM }

    @Column(name = "trip_id", nullable = false)
    private Long tripId;

    @Column(nullable = false, length = 200)
    private String title;

    /** Montant saisi, dans la devise {@link #currency}. */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 3)
    private Currency currency;

    /** Montant converti dans la devise du voyage : base des totaux et des remboursements. */
    @Column(name = "amount_in_trip_currency", nullable = false, precision = 12, scale = 2)
    private BigDecimal amountInTripCurrency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExpenseCategory category;

    @Column(name = "expense_date", nullable = false)
    private LocalDate expenseDate;

    @Column(name = "paid_by", nullable = false)
    private Long paidBy;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(columnDefinition = "text")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "split_type", nullable = false, length = 10)
    private SplitType splitType = SplitType.EQUAL;

    @OneToMany(mappedBy = "expense", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ExpenseShare> shares = new ArrayList<>();

    protected Expense() { }

    public Expense(Long tripId) {
        this.tripId = tripId;
    }

    /**
     * Remplace la répartition en réutilisant les parts existantes du même participant
     * (Hibernate insère avant de supprimer : sinon la contrainte unique serait violée).
     */
    public void replaceShares(List<ExpenseShare> newShares) {
        Map<Long, ExpenseShare> existing = new HashMap<>();
        shares.forEach(share -> existing.put(share.getUserId(), share));
        shares.removeIf(share -> newShares.stream().noneMatch(n -> n.getUserId().equals(share.getUserId())));
        for (ExpenseShare share : newShares) {
            ExpenseShare current = existing.get(share.getUserId());
            if (current != null) {
                current.setShareAmount(share.getShareAmount());
            } else {
                share.setExpense(this);
                shares.add(share);
            }
        }
    }

    public Long getTripId() { return tripId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public Currency getCurrency() { return currency; }
    public void setCurrency(Currency currency) { this.currency = currency; }
    public BigDecimal getAmountInTripCurrency() { return amountInTripCurrency; }
    public void setAmountInTripCurrency(BigDecimal amountInTripCurrency) { this.amountInTripCurrency = amountInTripCurrency; }
    public ExpenseCategory getCategory() { return category; }
    public void setCategory(ExpenseCategory category) { this.category = category; }
    public LocalDate getExpenseDate() { return expenseDate; }
    public void setExpenseDate(LocalDate expenseDate) { this.expenseDate = expenseDate; }
    public Long getPaidBy() { return paidBy; }
    public void setPaidBy(Long paidBy) { this.paidBy = paidBy; }
    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public SplitType getSplitType() { return splitType; }
    public void setSplitType(SplitType splitType) { this.splitType = splitType; }
    public List<ExpenseShare> getShares() { return shares; }
}
