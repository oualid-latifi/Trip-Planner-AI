package com.tripplanner.currency.service;

import com.tripplanner.common.enums.Currency;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;

/**
 * Conversion de devises (fonctionnalité supplémentaire §4.11).
 *
 * <p>Taux indicatifs exprimés en MAD pour 1 unité de devise, configurables par variables
 * d'environnement (CURRENCY_RATE_EUR, ...). Ils ne constituent pas un cours officiel.
 */
@Service
public class CurrencyService {

    private static final int RATE_SCALE = 6;

    private final Map<Currency, BigDecimal> ratesToMad;

    public CurrencyService(@Value("${app.currency.rate.EUR:${CURRENCY_RATE_EUR:10.80}}") BigDecimal eur,
                           @Value("${app.currency.rate.USD:${CURRENCY_RATE_USD:9.95}}") BigDecimal usd,
                           @Value("${app.currency.rate.GBP:${CURRENCY_RATE_GBP:12.60}}") BigDecimal gbp) {
        Map<Currency, BigDecimal> rates = new EnumMap<>(Currency.class);
        rates.put(Currency.MAD, BigDecimal.ONE);
        rates.put(Currency.EUR, eur);
        rates.put(Currency.USD, usd);
        rates.put(Currency.GBP, gbp);
        for (Currency currency : Currency.values()) {
            BigDecimal rate = rates.get(currency);
            if (rate == null || rate.signum() <= 0) {
                throw new IllegalStateException("Taux de change manquant ou invalide pour " + currency);
            }
        }
        this.ratesToMad = Collections.unmodifiableMap(rates);
    }

    /** Convertit un montant, arrondi au centime. */
    public BigDecimal convert(BigDecimal amount, Currency from, Currency to) {
        if (amount == null) return null;
        if (from == to) return amount.setScale(2, RoundingMode.HALF_UP);
        return amount.multiply(ratesToMad.get(from))
                .divide(ratesToMad.get(to), 2, RoundingMode.HALF_UP);
    }

    /** Taux : 1 {@code from} = X {@code to}. */
    public BigDecimal rate(Currency from, Currency to) {
        if (from == to) return BigDecimal.ONE;
        return ratesToMad.get(from).divide(ratesToMad.get(to), RATE_SCALE, RoundingMode.HALF_UP);
    }

    public Map<Currency, BigDecimal> ratesToMad() {
        return ratesToMad;
    }
}
